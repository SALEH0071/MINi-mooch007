import {
  createHash,
  createHmac,
  randomBytes,
  randomInt,
  timingSafeEqual,
} from "crypto";
import { db } from "@/lib/db";
import nodemailer from "nodemailer";

/** ── MiniMooch economy constants (from the owner's latest spec) ────────── */
export const WELCOME_BONUS = 20;
export const LISTING_BONUS = 2;
export const PACKS = [
  { id: "pack20", coins: 20, price: 5, label: "20 Moochies", note: "Starter" },
  { id: "pack50", coins: 50, price: 10, label: "50 Moochies", note: "Most popular" },
  { id: "pack120", coins: 120, price: 20, label: "120 Moochies", note: "Best value" },
] as const;

const SECRET = "minimooch-demo-secret-2026";
const SALT = "minimooch-salt";

/** ── Password + token helpers ──────────────────────────────────────────── */
export function hashPassword(pw: string): string {
  return createHash("sha256").update(SALT + pw).digest("hex");
}

/** Timing-safe password check (constant-time compare — no string shortcut) */
export function verifyPassword(pw: string, hash: string): boolean {
  const a = Buffer.from(hashPassword(pw));
  const b = Buffer.from(hash);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function signToken(userId: string): string {
  const sig = createHmac("sha256", SECRET)
    .update(userId)
    .digest("hex")
    .slice(0, 24);
  return `${userId}.${sig}`;
}

export function verifyToken(token: string): string | null {
  const idx = token.lastIndexOf(".");
  if (idx <= 0) return null;
  const userId = token.slice(0, idx);
  const sig = token.slice(idx + 1);
  const expected = createHmac("sha256", SECRET)
    .update(userId)
    .digest("hex")
    .slice(0, 24);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b) ? userId : null;
}

/** ── Browser-cookie sessions (latest-tech hardening) ──────────────────────
 *  On every sign-in the API also sets an HttpOnly cookie. JS can never read
 *  it, so XSS cannot steal the session. SameSite=Lax blocks CSRF posts from
 *  other sites; Secure is added automatically when APP_URL is https.        */
export const SESSION_COOKIE = "mm_session";

export function sessionCookie(token: string): string {
  const secure = (process.env.APP_URL ?? "").startsWith("https") ? "; Secure" : "";
  return `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${60 * 60 * 24 * 30}${secure}`;
}

export function readSessionCookie(req: Request): string | null {
  const cookie = req.headers.get("cookie") ?? "";
  const m = new RegExp(`(?:^|;\\s*)${SESSION_COOKIE}=([^;]+)`).exec(cookie);
  return m ? decodeURIComponent(m[1]) : null;
}

export async function getAuthUser(req: Request) {
  const header = req.headers.get("authorization") ?? "";
  let token = header.startsWith("Bearer ") ? header.slice(7) : header;
  if (!token) token = readSessionCookie(req) ?? "";
  if (!token) return null;
  const userId = verifyToken(token);
  if (!userId) return null;
  return db.user.findUnique({ where: { id: userId } });
}

/** ── Brute-force guard for password sign-in (per email, in-memory) ────────
 *  5 wrong passwords in 10 minutes → the email is blocked for 10 minutes.  */
const loginFailures = new Map<string, number[]>();
const FAILURE_WINDOW_MS = 10 * 60_000;
const MAX_FAILURES = 5;

export function passwordLoginBlocked(key: string): boolean {
  const now = Date.now();
  const arr = (loginFailures.get(key) ?? []).filter((t) => now - t < FAILURE_WINDOW_MS);
  loginFailures.set(key, arr);
  return arr.length >= MAX_FAILURES;
}

export function recordLoginFailure(key: string) {
  const arr = loginFailures.get(key) ?? [];
  arr.push(Date.now());
  loginFailures.set(key, arr);
}

export function clearLoginFailures(key: string) {
  loginFailures.delete(key);
}

/** ── Anti-abuse guard for payment creation (per user, in-memory) ─────────
 *  Max 12 checkout sessions per user per hour — blocks automated abuse of
 *  the provider APIs without touching genuine buyers. */
const purchaseAttempts = new Map<string, number[]>();
const PURCHASE_WINDOW_MS = 60 * 60_000;
const MAX_PURCHASES_PER_HOUR = 12;

export function purchaseRateLimited(key: string): boolean {
  const now = Date.now();
  const arr = (purchaseAttempts.get(key) ?? []).filter(
    (t) => now - t < PURCHASE_WINDOW_MS
  );
  purchaseAttempts.set(key, arr);
  return arr.length >= MAX_PURCHASES_PER_HOUR;
}

export function recordPurchaseAttempt(key: string) {
  const arr = purchaseAttempts.get(key) ?? [];
  arr.push(Date.now());
  purchaseAttempts.set(key, arr);
}

/** The PayPal business account that receives Moochie payments.
 *  Set PAYPAL_RECEIVER_EMAIL in .env — shown to the buyer before checkout. */
export const PAYPAL_RECEIVER =
  process.env.PAYPAL_RECEIVER_EMAIL ?? "dz.digital.tech@gmail.com";

/** ── Shared helpers ────────────────────────────────────────────────────── */
export async function notify(
  userId: string,
  title: string,
  body: string,
  kind: string
) {
  await db.notification.create({ data: { userId, title, body, kind } });
}

export function json(data: unknown, status = 200, headers?: Record<string, string>) {
  return Response.json(data, { status, headers });
}

export function bad(message: string, status = 400) {
  return Response.json({ error: message }, { status });
}

/** Public user shape sent to the client */
export function publicUser(u: {
  id: string;
  name: string;
  email: string;
  city: string;
  bio?: string | null;
  avatar?: string | null;
  cover?: string | null;
  balance: number;
  provider: string;
  emailVerified?: boolean;
  createdAt: Date;
}) {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    city: u.city,
    bio: u.bio ?? "",
    avatar: u.avatar ?? null,
    cover: u.cover ?? null,
    balance: u.balance,
    provider: u.provider,
    emailVerified: u.emailVerified ?? true,
    createdAt: u.createdAt,
  };
}

/** ── Welcome bonus, credited exactly once ────────────────────────────────
 *  Single source of truth for the +20 Moochies gift. It also confirms the
 *  account (email verification is optional — accounts work right away).   */
export async function creditWelcomeBonusOnce(userId: string): Promise<boolean> {
  const has = await db.transaction.count({
    where: { userId, type: "welcome" },
  });
  if (has > 0) {
    // Bonus already given — make sure the account is confirmed, nothing else.
    await db.user.updateMany({
      where: { id: userId, emailVerified: false },
      data: { emailVerified: true },
    });
    return false;
  }
  const user = await db.user.update({
    where: { id: userId },
    data: {
      balance: { increment: WELCOME_BONUS },
      emailVerified: true,
    },
  });
  await db.transaction.create({
    data: {
      userId,
      amount: WELCOME_BONUS,
      type: "welcome",
      note: "Welcome bonus — thanks for joining MiniMooch!",
    },
  });
  await notify(
    userId,
    "Welcome to MiniMooch!",
    `Your email is confirmed and ${WELCOME_BONUS} Moochies were added to your wallet. Happy swapping!`,
    "welcome"
  );
  void user;
  return true;
}

/** Friendly "your account is ready" email (non-blocking, sent when SMTP configured) */
export function welcomeEmailHtml(name: string) {
  return `
  <div style="font-family:Arial,Helvetica,sans-serif;max-width:520px;margin:0 auto;background:#f6f7fb;padding:28px">
    <div style="background:#0f2e52;border-radius:16px;padding:28px;color:#fff;text-align:center">
      <h1 style="margin:0;font-size:22px">Welcome to MiniMooch, ${name}! 🎉</h1>
      <p style="color:#9fc3e8;font-size:14px;margin-top:8px">Your account is ready and 20 welcome Moochies are already in your wallet.</p>
    </div>
    <div style="background:#fff;border-radius:16px;padding:28px;margin-top:12px">
      <p style="font-size:15px;color:#123">Salam ${name}!</p>
      <p style="font-size:14px;color:#456;line-height:1.6">
        Your MiniMooch account is active — no extra confirmation needed.
        Start swapping, gifting and chatting with parents around you.
      </p>
      <p style="font-size:12px;color:#888">Be fair. Be kind. Be moochy. — MiniMooch</p>
    </div>
  </div>`;
}

/** ── Email delivery (real SMTP via nodemailer) ───────────────────────────
 *  Configure SMTP_* in .env — see the setup guide. When SMTP is not
 *  configured we fall back to logging the mail so local dev still works.  */
const SMTP = {
  host: process.env.SMTP_HOST ?? "",
  port: Number(process.env.SMTP_PORT ?? 587),
  user: process.env.SMTP_USER ?? "",
  pass: process.env.SMTP_PASS ?? "",
  from: process.env.SMTP_FROM ?? "MiniMooch <support@minimooch.com>",
};

export function appUrl(): string {
  return (process.env.APP_URL ?? "http://localhost:3000").replace(/\/+$/, "");
}

/** The owner's personal inbox (Support page messages go here, like the PHP
 *  backend's SUPPORT_INBOX). Set SMTP_ADMIN_EMAIL in .env — leave empty to
 *  only store the messages in the database. */
const ADMIN_INBOX = process.env.SMTP_ADMIN_EMAIL ?? "";

/** True when a real SMTP server is configured in .env. */
export const smtpReady = () => !!SMTP.host;

/** Email the owner's personal inbox. Silent no-op when not configured. */
export async function mailAdmin(subject: string, html: string) {
  if (!SMTP.host || !ADMIN_INBOX) return false;
  try {
    await mailSend(ADMIN_INBOX, subject, html);
    return true;
  } catch {
    return false;
  }
}

export async function mailSend(to: string, subject: string, html: string) {
  if (!SMTP.host) {
    console.log(`[mdev-mail — SMTP not configured] to=${to} subject="${subject}"`);
    return;
  }
  const transporter = nodemailer.createTransport({
    host: SMTP.host,
    port: SMTP.port,
    secure: SMTP.port === 465,
    auth: SMTP.user ? { user: SMTP.user, pass: SMTP.pass } : undefined,
    tls: { rejectUnauthorized: false },
  });
  await transporter.sendMail({
    from: SMTP.from,
    to,
    subject,
    html,
  });
}

export function verifyEmailHtml(name: string, url: string) {
  return `
  <div style="font-family:Arial,Helvetica,sans-serif;max-width:520px;margin:0 auto;background:#f6f7fb;padding:28px">
    <div style="background:#0f2e52;border-radius:16px;padding:28px;color:#fff;text-align:center">
      <h1 style="margin:0;font-size:22px">Confirm your MiniMooch account</h1>
      <p style="color:#9fc3e8;font-size:14px;margin-top:8px">One click and your wallet with 20 welcome Moochies opens.</p>
    </div>
    <div style="background:#fff;border-radius:16px;padding:28px;margin-top:12px">
      <p style="font-size:15px;color:#123">Salam ${name}!</p>
      <p style="font-size:14px;color:#456;line-height:1.6">
        Please confirm your email address to activate your MiniMooch account.
        The confirmation link is valid for <b>24 hours</b>.
      </p>
      <p style="text-align:center;margin:24px 0">
        <a href="${url}" style="background:#2f6fb2;color:#fff;text-decoration:none;padding:12px 28px;border-radius:12px;font-weight:bold;display:inline-block">
          Confirm my account
        </a>
      </p>
      <p style="font-size:12px;color:#888;word-break:break-all">If the button does not work, copy this link:<br/>${url}</p>
      <p style="font-size:12px;color:#888">Be fair. Be kind. Be moochy. — MiniMooch</p>
    </div>
  </div>`;
}

/** Create (or refresh) the one-time verification token and email it */
export async function sendVerificationEmail(user: {
  id: string;
  name: string;
  email: string;
}) {
  const token = randomBytes(24).toString("hex");
  await db.user.update({
    where: { id: user.id },
    data: { verifyToken: token, emailVerified: false },
  });
  const url = `${appUrl()}/verify?token=${token}`;
  if (!SMTP.host) {
    // Local dev without SMTP — print the confirmation link so it can be opened
    console.log(
      `\n━━━ MiniMooch DEV email ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n  to:      ${user.email}\n  purpose: email confirmation (+20 welcome Moochies)\n  link:    ${url}\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n`,
    );
  }
  await mailSend(
    user.email,
    "Confirm your MiniMooch account — 20 welcome Moochies await",
    verifyEmailHtml(user.name, url)
  );
  return token;
}

/** ── One-time sign-in codes (passwordless email login) ────────────────────
 *  Latest-tech hardening:
 *   • 6 digits from crypto.randomInt — cryptographically unpredictable
 *   • only a SHA-256 hash is stored — a DB leak never reveals codes
 *   • codes expire after 10 minutes and are single-use
 *   • max 5 wrong attempts per code, then it is dead
 *   • resend cooldown 45s + max 5 codes per hour per account
 *   • comparison uses timingSafeEqual (no timing side-channel)
 *   • sending a new code instantly invalidates all older ones              */
const OTP_TTL_MS = 10 * 60_000;
const OTP_MAX_ATTEMPTS = 5;
const OTP_RESEND_COOLDOWN_MS = 45_000;
const OTP_HOURLY_MAX = 5;

function otpHash(userId: string, code: string): string {
  return createHash("sha256").update(`${userId}:${code}:${SECRET}`).digest("hex");
}

export type OtpIssueResult =
  | { ok: true; devCode?: string }
  | { ok: false; error: string };

export async function issueLoginCode(user: {
  id: string;
  name: string;
  email: string;
}): Promise<OtpIssueResult> {
  const now = Date.now();
  const last = await db.loginCode.findFirst({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
  });
  if (last && now - last.createdAt.getTime() < OTP_RESEND_COOLDOWN_MS) {
    return { ok: false, error: "Please wait a few seconds before asking for another code." };
  }
  const hourly = await db.loginCode.count({
    where: { userId: user.id, createdAt: { gte: new Date(now - 3_600_000) } },
  });
  if (hourly >= OTP_HOURLY_MAX) {
    return { ok: false, error: "Too many codes requested — try again in an hour." };
  }

  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  // New request kills every older pending code (one live code at a time)
  await db.loginCode.updateMany({
    where: { userId: user.id, usedAt: null },
    data: { usedAt: new Date() },
  });
  await db.loginCode.create({
    data: {
      userId: user.id,
      codeHash: otpHash(user.id, code),
      expiresAt: new Date(now + OTP_TTL_MS),
    },
  });

  if (!SMTP.host) {
    console.log(
      `\n━━━ MiniMooch DEV email ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n  to:      ${user.email}\n  purpose: sign-in code (valid 10 min)\n  code:    ${code}\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n`,
    );
  }
  await mailSend(
    user.email,
    `Your MiniMooch sign-in code: ${code}`,
    loginCodeEmailHtml(user.name, code)
  );
  // Demo mode (no SMTP): the UI can show the code so local testing still flows
  return { ok: true, ...(smtpReady() ? {} : { devCode: code }) };
}

export type OtpConsumeResult = { ok: true } | { ok: false; error: string };

export async function consumeLoginCode(
  userId: string,
  code: string
): Promise<OtpConsumeResult> {
  const rec = await db.loginCode.findFirst({
    where: { userId, usedAt: null, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: "desc" },
  });
  if (!rec) return { ok: false, error: "This code expired — request a fresh one." };
  if (rec.attempts >= OTP_MAX_ATTEMPTS)
    return { ok: false, error: "Too many wrong attempts — request a new code." };

  const a = Buffer.from(otpHash(userId, code));
  const b = Buffer.from(rec.codeHash);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    await db.loginCode.update({
      where: { id: rec.id },
      data: { attempts: { increment: 1 } },
    });
    return { ok: false, error: "Wrong code — check the latest email and try again." };
  }
  await db.loginCode.update({ where: { id: rec.id }, data: { usedAt: new Date() } });
  return { ok: true };
}

function loginCodeEmailHtml(name: string, code: string) {
  return `
  <div style="font-family:Arial,Helvetica,sans-serif;max-width:520px;margin:0 auto;background:#f6f7fb;padding:28px">
    <div style="background:#0f2e52;border-radius:16px;padding:28px;color:#fff;text-align:center">
      <h1 style="margin:0;font-size:22px">Sign in to MiniMooch</h1>
      <p style="color:#9fc3e8;font-size:14px;margin-top:8px">Use the one-time code below — it works once, for 10 minutes.</p>
    </div>
    <div style="background:#fff;border-radius:16px;padding:28px;margin-top:12px;text-align:center">
      <p style="font-size:15px;color:#123">Salam ${name}!</p>
      <p style="font-size:14px;color:#456;line-height:1.6">
        Enter this code on the MiniMooch sign-in screen to open your wallet.
      </p>
      <div style="margin:22px auto;padding:16px 10px;max-width:280px;background:#fbe7eb;border-radius:14px">
        <span style="font-size:36px;font-weight:bold;letter-spacing:12px;color:#223f7b">${code}</span>
      </div>
      <p style="font-size:12px;color:#888;line-height:1.6">
        Never share this code — the MiniMooch team will never ask for it.<br/>
        If you did not try to sign in, ignore this email; your password still works.
      </p>
      <p style="font-size:12px;color:#888">Be fair. Be kind. Be moochy. — MiniMooch</p>
    </div>
  </div>`;
}

/** ── Real payments: Stripe Checkout + PayPal Orders v2 (REST, no SDK) ───── */
export const STRIPE_API =
  process.env.STRIPE_API_BASE ?? "https://api.stripe.com";
export const PAYPAL_API = process.env.PAYPAL_API_BASE ?? "https://api-m.sandbox.paypal.com";

export function paymentsConfigured(): { stripe: boolean; paypal: boolean } {
  return {
    stripe: Boolean(process.env.STRIPE_SECRET_KEY),
    paypal: Boolean(
      process.env.PAYPAL_CLIENT_ID && process.env.PAYPAL_CLIENT_SECRET
    ),
  };
}

function packCents(price: number) {
  return Math.round(price * 100);
}

/** Create a Stripe Checkout Session and return the hosted payment URL */
export async function stripeCheckoutUrl(
  pack: { id: string; coins: number; price: number; label: string },
  paymentId: string
): Promise<string> {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("Stripe is not configured (STRIPE_SECRET_KEY missing).");
  const body = new URLSearchParams({
    mode: "payment",
    success_url: `${appUrl()}/pay/return?payment=${paymentId}&method=stripe&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${appUrl()}/pay/return?payment=${paymentId}&method=stripe&cancelled=1`,
    client_reference_id: paymentId,
    "line_items[0][quantity]": "1",
    "line_items[0][price_data][currency]": "usd",
    "line_items[0][price_data][unit_amount]": String(packCents(pack.price)),
    "line_items[0][price_data][product_data][name]": `MiniMooch — ${pack.label}`,
    "line_items[0][price_data][product_data][description]": `${pack.coins} Moochies wallet top-up`,
    "metadata[paymentId]": paymentId,
  });
  const res = await fetch(`${STRIPE_API}/v1/checkout/sessions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body,
  });
  const data = (await res.json()) as { url?: string; error?: { message?: string } };
  if (!res.ok || !data.url)
    throw new Error(data.error?.message ?? "Stripe session could not be created.");
  return data.url;
}

/** Verify a Stripe Checkout Session was really paid (server-side check) */
export async function stripeSessionPaid(sessionId: string): Promise<boolean> {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("Stripe is not configured.");
  const res = await fetch(`${STRIPE_API}/v1/checkout/sessions/${encodeURIComponent(sessionId)}`, {
    headers: { Authorization: `Bearer ${key}` },
  });
  const data = (await res.json()) as { payment_status?: string; status?: string };
  return data.payment_status === "paid" && data.status === "complete";
}

async function paypalToken(): Promise<string> {
  const id = process.env.PAYPAL_CLIENT_ID;
  const secret = process.env.PAYPAL_CLIENT_SECRET;
  if (!id || !secret) throw new Error("PayPal is not configured (client id/secret missing).");
  const res = await fetch(`${PAYPAL_API}/v1/oauth2/token`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString("base64")}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
  });
  const data = (await res.json()) as { access_token?: string };
  if (!res.ok || !data.access_token) throw new Error("PayPal authentication failed.");
  return data.access_token;
}

/** Create a PayPal order (v2) and return the approval URL the wallet opens */
export async function paypalOrderUrl(
  pack: { id: string; coins: number; price: number; label: string },
  paymentId: string
): Promise<{ url: string; orderId: string }> {
  const token = await paypalToken();
  const res = await fetch(`${PAYPAL_API}/v2/checkout/orders`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      intent: "CAPTURE",
      purchase_units: [
        {
          custom_id: paymentId,
          description: `MiniMooch — ${pack.label} (${pack.coins} Moochies)`,
          amount: { currency_code: "USD", value: pack.price.toFixed(2) },
        },
      ],
      application_context: {
        brand_name: "MiniMooch",
        user_action: "PAY_NOW",
        return_url: `${appUrl()}/pay/return?payment=${paymentId}&method=paypal&order_id={token}`,
        cancel_url: `${appUrl()}/pay/return?payment=${paymentId}&method=paypal&cancelled=1`,
      },
    }),
  });
  const data = (await res.json()) as {
    id?: string;
    links?: { rel: string; href: string }[];
    message?: string;
  };
  const approve = data.links?.find((l) => l.rel === "approve")?.href;
  if (!res.ok || !data.id || !approve)
    throw new Error(data.message ?? "PayPal order could not be created.");
  return { url: approve, orderId: data.id };
}

/** Capture a PayPal order server-side and report whether money moved */
export async function paypalCapture(orderId: string): Promise<boolean> {
  const token = await paypalToken();
  const res = await fetch(`${PAYPAL_API}/v2/checkout/orders/${encodeURIComponent(orderId)}/capture`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
  });
  const data = (await res.json()) as { status?: string };
  return res.ok && data.status === "COMPLETED";
}

/** Credit Moochies for a payment exactly once (used by confirm + webhook) */
export async function creditPaymentIfPaid(paymentId: string): Promise<{
  credited: boolean;
  balance: number | null;
}> {
  const payment = await db.payment.findUnique({ where: { id: paymentId } });
  if (!payment || payment.status !== "paid" || payment.credited) {
    const fresh = payment
      ? await db.user.findUnique({ where: { id: payment.userId } })
      : null;
    return { credited: false, balance: fresh?.balance ?? null };
  }
  const updated = await db.$transaction(async (tx) => {
    const user = await tx.user.update({
      where: { id: payment.userId },
      data: { balance: { increment: payment.coins } },
    });
    await tx.transaction.create({
      data: {
        userId: user.id,
        amount: payment.coins,
        type: "purchase",
        note: `${payment.coins} Moochies ($${payment.amount / 100}) paid with ${
          payment.method === "paypal" ? "PayPal" : "Stripe"
        }`,
        counterparty: payment.method === "paypal" ? "PayPal" : "Stripe",
      },
    });
    await tx.payment.update({ where: { id: payment.id }, data: { credited: true } });
    return user;
  });
  await notify(
    payment.userId,
    "Your balance was updated",
    `Payment of $${payment.amount / 100} with ${
      payment.method === "paypal" ? "PayPal" : "Stripe"
    } succeeded — ${payment.coins} Moochies were added to your wallet.`,
    "purchase"
  );
  return { credited: true, balance: updated.balance };
}

/** ── Community seed (real accounts so transfers & claims are live) ───────
 *  MiniMooch is a US community — demo parents live in American cities.   */
const SEED_MEMBERS = [
  { name: "Jessica R.", email: "jessica@minimooch.dev", city: "Austin, TX", balance: 14 },
  { name: "Daniel B.", email: "daniel@minimooch.dev", city: "Denver, CO", balance: 31 },
  { name: "Emily K.", email: "emily@minimooch.dev", city: "Seattle, WA", balance: 9 },
  { name: "Michael T.", email: "michael@minimooch.dev", city: "Miami, FL", balance: 22 },
  { name: "Sarah L.", email: "sarah@minimooch.dev", city: "Portland, OR", balance: 17 },
  { name: "Ashley W.", email: "ashley@minimooch.dev", city: "San Diego, CA", balance: 6 },
];

export async function ensureSeed() {
  for (const m of SEED_MEMBERS) {
    const existing = await db.user.findUnique({ where: { email: m.email } });
    if (existing && !existing.emailVerified) {
      // legacy rows from before email confirmation existed
      await db.user.update({
        where: { id: existing.id },
        data: { emailVerified: true },
      });
    }
    if (!existing) {
      await db.user.create({
        data: {
          name: m.name,
          email: m.email,
          password: hashPassword("demo1234"),
          city: m.city,
          balance: m.balance,
          emailVerified: true, // seeded demo parents skip email confirmation
        },
      });
    }
  }

  // Seed community listings with real photos so the home page feels alive
  const count = await db.listing.count();
  if (count === 0) {
    const SEED_LISTINGS: {
      email: string;
      title: string;
      category: string;
      condition: string;
      price: number;
      photo: string;
    }[] = [
      { email: "jessica@minimooch.dev", title: "Classic Plush Teddy (40 cm)", category: "Toys", condition: "Gently used", price: 2, photo: "/items/teddy.jpg" },
      { email: "daniel@minimooch.dev", title: "Cotton Onesies Pack of 3 (0–6 m)", category: "Clothes", condition: "Gently used", price: 2, photo: "/items/onesie.jpg" },
      { email: "emily@minimooch.dev", title: "Anti-colic Bottle Set (4 pcs)", category: "Baby Essentials", condition: "Gently used", price: 4, photo: "/items/bottles.jpg" },
      { email: "michael@minimooch.dev", title: "Lightweight City Stroller", category: "Gear", condition: "Gently used", price: 15, photo: "/items/stroller.jpg" },
      { email: "sarah@minimooch.dev", title: "Silicone Bibs Pack of 3", category: "Baby Essentials", condition: "New", price: 2, photo: "/items/bibs.jpg" },
      { email: "ashley@minimooch.dev", title: "Wooden Rattle Set (2 pcs)", category: "Toys", condition: "Gently used", price: 2, photo: "/items/rattle.jpg" },
      { email: "jessica@minimooch.dev", title: "Soft Sensory Ball (28 cm)", category: "Toys", condition: "Gently used", price: 3, photo: "/items/ball.jpg" },
      { email: "daniel@minimooch.dev", title: "Classic Rainbow Stacker", category: "Toys", condition: "Gently used", price: 3, photo: "/items/stacker.jpg" },
      { email: "emily@minimooch.dev", title: "Wooden Train Set (32 pcs)", category: "Toys", condition: "Gently used", price: 4, photo: "/items/train.jpg" },
      { email: "michael@minimooch.dev", title: "Storybooks Bundle (12 books)", category: "Books", condition: "Worn", price: 2, photo: "/items/books.jpg" },
      { email: "sarah@minimooch.dev", title: "Winter Jacket (3–4 y)", category: "Clothes", condition: "New", price: 3, photo: "/items/jacket.jpg" },
      { email: "ashley@minimooch.dev", title: "Ergonomic Baby Carrier", category: "Gear", condition: "Gently used", price: 8, photo: "/items/carrier.jpg" },
    ];
    for (const s of SEED_LISTINGS) {
      const owner = await db.user.findUnique({ where: { email: s.email } });
      if (!owner) continue;
      await db.listing.create({
        data: {
          userId: owner.id,
          title: s.title,
          category: s.category,
          condition: s.condition,
          location: owner.city,
          price: s.price,
          photo: s.photo,
        },
      });
    }
  }
}

/** ── Badge system (the owner's full Badge System Plan) ────────────────────
 *  Every badge has a machine key. The engine runs on every /api/me load:
 *  it computes what the user currently deserves, saves brand-new awards and
 *  pushes a bell notification for each one, then the profile displays them. */
export type BadgeDef = {
  key: string;
  name: string;
  emoji: string;
  desc: string;
};

export const BADGE_DEFS: BadgeDef[] = [
  // Core (engagement)
  { key: "first-moochie", name: "First Moochie", emoji: "🌱", desc: "Exchange your very first item" },
  { key: "super-swapper", name: "Super Swapper", emoji: "🌀", desc: "10+ successful swaps" },
  { key: "mega-moocher", name: "Mega Moocher", emoji: "🐮", desc: "50+ successful swaps" },
  // Eco & impact
  { key: "eco-hero", name: "Eco Hero", emoji: "🌍", desc: "20+ eco-friendly swaps" },
  { key: "zero-waste", name: "Zero Waste Champ", emoji: "♻️", desc: "5+ swaps that saved kids items" },
  { key: "reuse-rockstar", name: "Reuse Rockstar", emoji: "🌟", desc: "30+ items exchanged" },
  // Community & trust
  { key: "community-star", name: "Community Star", emoji: "✨", desc: "5+ parents gifted you Moochies" },
  { key: "trusted-moocher", name: "Trusted Moocher", emoji: "🛡️", desc: "3+ completed swaps" },
  { key: "helper", name: "Helper", emoji: "💙", desc: "Donate an item for 0 Moochies" },
  { key: "friendly-swapper", name: "Friendly Swapper", emoji: "🤝", desc: "5+ swaps, always dispute-free" },
  // Special activity
  { key: "early-bird", name: "Early Bird", emoji: "🐤", desc: "List an item in your first week" },
  { key: "category-collector", name: "Category Collector", emoji: "📚", desc: "List items in 3+ categories" },
  { key: "top-lister", name: "Top Lister", emoji: "📦", desc: "Create 20+ listings" },
  { key: "speedy-swapper", name: "Speedy Swapper", emoji: "⚡", desc: "Send 10+ messages to parents" },
  // Seasonal & fun
  { key: "holiday-helper", name: "Holiday Helper", emoji: "🎁", desc: "List or claim a gift in December" },
  { key: "back-to-school", name: "Back-to-School Hero", emoji: "🎒", desc: "List school supplies in Aug/Sep" },
  { key: "spring-cleaner", name: "Spring Cleaner", emoji: "🌸", desc: "List 3+ items in spring (Mar–May)" },
];

const DAY_MS = 86_400_000;

function computeEarnedBadges(input: {
  createdAt: Date;
  listings: { category: string; price: number; createdAt: Date }[];
  claimsMade: number;
  transfersIn: number;
  messagesSent: number;
}): Set<string> {
  const earned = new Set<string>();
  const swaps = input.claimsMade + input.transfersIn;
  const monthOf = (d: Date) => d.getMonth(); // 0 = January … 11 = December

  if (input.claimsMade >= 1) earned.add("first-moochie");
  if (swaps >= 10) earned.add("super-swapper");
  if (swaps >= 50) earned.add("mega-moocher");
  if (swaps >= 20) earned.add("eco-hero");
  if (swaps >= 5) earned.add("zero-waste");
  if (swaps >= 30) earned.add("reuse-rockstar");
  if (input.transfersIn >= 5) earned.add("community-star");
  if (swaps >= 3) earned.add("trusted-moocher");
  if (input.listings.some((l) => l.price === 0)) earned.add("helper");
  if (swaps >= 5) earned.add("friendly-swapper");
  if (
    input.listings.some(
      (l) => l.createdAt.getTime() - input.createdAt.getTime() <= 7 * DAY_MS
    )
  )
    earned.add("early-bird");
  if (new Set(input.listings.map((l) => l.category)).size >= 3)
    earned.add("category-collector");
  if (input.listings.length >= 20) earned.add("top-lister");
  if (input.messagesSent >= 10) earned.add("speedy-swapper");
  if (input.listings.some((l) => monthOf(l.createdAt) === 11))
    earned.add("holiday-helper");
  if (
    input.listings.some(
      (l) => l.category === "Books" && [7, 8].includes(monthOf(l.createdAt))
    )
  )
    earned.add("back-to-school");
  if (input.listings.filter((l) => [2, 3, 4].includes(monthOf(l.createdAt))).length >= 3)
    earned.add("spring-cleaner");
  return earned;
}

/** Evaluate the badge plan for a user, persist new awards and notify. */
export async function syncBadges(userId: string) {
  const user = await db.user.findUnique({
    where: { id: userId },
    include: { listings: { select: { category: true, price: true, createdAt: true } } },
  });
  if (!user) return;

  const [claimsMade, transfersIn, messagesSent] = await Promise.all([
    db.transaction.count({ where: { userId, type: "claim" } }),
    db.transaction.count({ where: { userId, type: "transfer_in" } }),
    db.message.count({ where: { fromId: userId } }),
  ]);

  const earned = computeEarnedBadges({
    createdAt: user.createdAt,
    listings: user.listings,
    claimsMade,
    transfersIn,
    messagesSent,
  });

  const existing = await db.badgeAward.findMany({
    where: { userId },
    select: { badgeKey: true },
  });
  const have = new Set(existing.map((a) => a.badgeKey));
  const fresh = Array.from(earned).filter((k) => !have.has(k));

  for (const key of fresh) {
    const def = BADGE_DEFS.find((d) => d.key === key);
    if (!def) continue;
    await db.badgeAward.create({ data: { userId, badgeKey: key } });
    await notify(
      userId,
      `${def.emoji} Badge unlocked: ${def.name}`,
      `${def.desc} — the badge now shines on your profile.`,
      "badge"
    );
  }
}

/** ── Gamification overview (/api/me payload) ────────────────────────────── */
export async function buildOverview(userId: string) {
  // Badge engine runs lazily here — no action routes need changes
  await syncBadges(userId);

  const user = await db.user.findUnique({
    where: { id: userId },
    include: {
      listings: { orderBy: { createdAt: "desc" } },
      transactions: { orderBy: { createdAt: "desc" }, take: 30 },
      notifications: { orderBy: { createdAt: "desc" }, take: 30 },
    },
  });
  if (!user) return null;

  const [txns, claimsMade, transfersIn, welcomeTxns] = await Promise.all([
    db.transaction.count({ where: { userId } }),
    db.transaction.count({ where: { userId, type: "claim" } }),
    db.transaction.count({ where: { userId, type: "transfer_in" } }),
    db.transaction.count({ where: { userId, type: "welcome" } }),
  ]);

  const awards = await db.badgeAward.findMany({
    where: { userId },
    orderBy: { createdAt: "asc" },
  });

  const levels = [
    { name: "New Moocher", min: 0 },
    { name: "Rising Parent", min: 3 },
    { name: "Super Swapper", min: 10 },
    { name: "Mega Moocher", min: 25 },
  ];
  let levelIdx = 0;
  for (let i = 0; i < levels.length; i++) if (txns >= levels[i].min) levelIdx = i;
  const next = levels[Math.min(levelIdx + 1, levels.length - 1)];
  const prevMin = levels[levelIdx].min;
  const progress =
    next.min === prevMin
      ? 100
      : Math.min(100, Math.round(((txns - prevMin) / (next.min - prevMin)) * 100));

  const unreadMessages = await db.message.count({
    where: { toId: userId, read: false },
  });

  return {
    user: { ...publicUser(user), welcomeSeen: user.welcomeSeen },
    listings: user.listings,
    transactions: user.transactions,
    notifications: user.notifications,
    unread: user.notifications.filter((n) => !n.read).length,
    unreadMessages,
    stats: {
      txns,
      listingsCount: user.listings.length,
      claimsMade,
      transfersIn,
      hasWelcomeBonus: welcomeTxns > 0,
    },
    badges: awards.map((a) => ({ key: a.badgeKey, earnedAt: a.createdAt })),
    unseenBadgeKeys: awards.filter((a) => !a.seen).map((a) => a.badgeKey),
    level: {
      name: levels[levelIdx].name,
      next: next.name,
      toNext: Math.max(0, next.min - txns),
      progress,
    },
  };
}
