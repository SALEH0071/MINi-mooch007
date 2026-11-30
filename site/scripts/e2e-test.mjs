/**
 * End-to-end test of MiniMooch v2 against the dev server on :3000
 * (run dev-stubs.mjs first). Covers: register → confirmation email →
 * verify → login → Stripe purchase → confirm → webhook → PayPal purchase.
 */
const BASE = "http://localhost:3000";
const WHSEC = "whsec_local_mock";
const crypto = await import("crypto");

let pass = 0;
let fail = 0;
function ok(name, cond, extra = "") {
  if (cond) {
    pass++;
    console.log(`  ✓ ${name}`);
  } else {
    fail++;
    console.log(`  ✗ ${name} ${extra}`);
  }
}

async function api(path, { method = "GET", body, token } = {}) {
  const res = await fetch(BASE + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

async function waitMail(email, minCount, tries = 30) {
  for (let i = 0; i < tries; i++) {
    try {
      const mail = JSON.parse(fs.readFileSync("/tmp/mm-mail.json", "utf8"));
      const box = mail[email] ?? [];
      if (box.length >= minCount) return box;
    } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  return [];
}

function extractToken(raw) {
  // token appears in the HTML as /verify?token=<64 hex>, wrapped in
  // quoted-printable (soft breaks +3D for '='), so unfold and decode first
  const joined = raw
    .replace(/=\r?\n/g, "")
    .replace(/=3D/gi, "=")
    .replace(/\r?\n/g, "");
  const m = joined.match(/verify\?token=([0-9a-f]{32,})/);
  return m ? m[1] : null;
}

import fs from "fs";

console.log("── 1. Register two fresh accounts");
const t = Date.now();
const A = { name: "Amira T.", email: `amira${t}@gmail.com`, password: "secret1", city: "Austin, TX" };
const B = { name: "Bilal K.", email: `bilal${t}@gmail.com`, password: "secret2", city: "Miami, FL" };

const rA = await api("/api/auth/register", { method: "POST", body: A });
ok("register A returns verifyRequired", rA.status === 200 && rA.data.verifyRequired === true, JSON.stringify(rA));
const rB = await api("/api/auth/register", { method: "POST", body: B });
ok("register B returns verifyRequired", rB.status === 200 && rB.data.verifyRequired === true);

console.log("── 2. Confirmation emails really arrived via SMTP");
const mailA = await waitMail(A.email, 1);
ok("email A received", mailA.length >= 1);
const tokA = mailA.length ? extractToken(mailA[0].raw) : null;
ok("verify token extracted from email A", Boolean(tokA), tokA ?? "no token");

console.log("── 3. Login is blocked before confirmation");
const early = await api("/api/auth/login", { method: "POST", body: { email: A.email, password: A.password } });
ok("unconfirmed login → 403", early.status === 403, JSON.stringify(early));

console.log("── 4. Open the emailed link → account confirmed");
const vA = await api("/api/auth/verify", { method: "POST", body: { token: tokA } });
ok("verify A ok", vA.status === 200 && vA.data.user?.emailVerified === true, JSON.stringify(vA));
ok("welcome bonus credited on verify", vA.data.user?.balance === 20, `balance=${vA.data.user?.balance}`);
const tokSessionA = vA.data.token;
ok("session issued after verify", Boolean(tokSessionA));

const dup = await api("/api/auth/verify", { method: "POST", body: { token: tokA } });
ok("token is one-time only", dup.status === 400);

console.log("── 5. Login after confirmation");
const loginA = await api("/api/auth/login", { method: "POST", body: { email: A.email, password: A.password } });
ok("confirmed login ok", loginA.status === 200 && Boolean(loginA.data.token));

console.log("── 6. Real Stripe purchase (hosted checkout)");
const buy1 = await api("/api/moochies/purchase", { method: "POST", token: tokSessionA, body: { packId: "pack50", method: "stripe" } });
ok("purchase returns hosted URL", buy1.status === 200 && Boolean(buy1.data.url), JSON.stringify(buy1));
const sessionId = buy1.data.url?.match(/session_id=(cs_test_\w+)/)?.[1] ?? "";
ok("checkout session id present", sessionId.startsWith("cs_test_"));
ok("URL points at the payment page", (buy1.data.url ?? "").includes("stripe-hosted-pay"));

const conf1 = await api("/api/moochies/confirm", { method: "POST", token: tokSessionA, body: { paymentId: buy1.data.paymentId, sessionId } });
ok("confirm credits coins once", conf1.status === 200 && conf1.data.balance === 70, JSON.stringify(conf1));
const conf2 = await api("/api/moochies/confirm", { method: "POST", token: tokSessionA, body: { paymentId: buy1.data.paymentId, sessionId } });
ok("double confirm does not double-credit", conf2.status === 200 && conf2.data.balance === 70, JSON.stringify(conf2));

console.log("── 7. Stripe webhook (signed) credits exactly once");
const payload = JSON.stringify({
  type: "checkout.session.completed",
  data: { object: { id: sessionId, client_reference_id: buy1.data.paymentId, metadata: { paymentId: buy1.data.paymentId } } },
});
const ts = Math.floor(Date.now() / 1000);
const sig = crypto.createHmac("sha256", WHSEC).update(`${ts}.${payload}`).digest("hex");
const wh = await fetch(BASE + "/api/webhooks/stripe", {
  method: "POST",
  headers: { "Content-Type": "application/json", "stripe-signature": `t=${ts},v1=${sig}` },
  body: payload,
});
ok("webhook accepted", wh.status === 200, `${wh.status}`);
const me1 = await api("/api/me", { token: tokSessionA });
ok("balance still 70 after webhook", me1.data.user?.balance === 70, `balance=${me1.data.user?.balance}`);

const badSig = await fetch(BASE + "/api/webhooks/stripe", {
  method: "POST",
  headers: { "Content-Type": "application/json", "stripe-signature": `t=${ts},v1=deadbeef` },
  body: payload,
});
ok("webhook rejects forged signature", badSig.status === 400);

console.log("── 8. Real PayPal purchase");
const buy2 = await api("/api/moochies/purchase", { method: "POST", token: tokSessionA, body: { packId: "pack20", method: "paypal" } });
ok("paypal approval URL returned", buy2.status === 200 && (buy2.data.url ?? "").includes("pp-paypal-approve"), JSON.stringify(buy2));
const orderId = buy2.data.url?.match(/order_id=(\w+)/)?.[1] ?? "";
const conf3 = await api("/api/moochies/confirm", { method: "POST", token: tokSessionA, body: { paymentId: buy2.data.paymentId, orderId } });
ok("paypal confirm credits coins", conf3.status === 200 && conf3.data.balance === 90, JSON.stringify(conf3));

console.log("── 9. Resend confirmation + second account verifies");
const re = await api("/api/auth/resend", { method: "POST", body: { email: B.email } });
ok("resend accepted", re.status === 200 && re.data.sent === true);
const mailB = await waitMail(B.email, 2);
ok("B received 2 emails (initial + resend)", mailB.length >= 2, `count=${mailB.length}`);
const tokB = extractToken(mailB[mailB.length - 1].raw);
const vB = await api("/api/auth/verify", { method: "POST", body: { token: tokB } });
ok("verify B ok with balance 20", vB.status === 200 && vB.data.user?.balance === 20, JSON.stringify(vB));

console.log("── 10. Duplicate registration rules");
const dupVerified = await api("/api/auth/register", { method: "POST", body: B });
ok("already-confirmed email → 409", dupVerified.status === 409, JSON.stringify(dupVerified));
const C = { name: "Celine D.", email: `celine${t}@gmail.com`, password: "secret3", city: "Denver, CO" };
await api("/api/auth/register", { method: "POST", body: C });
const dupUnconf = await api("/api/auth/register", { method: "POST", body: C });
ok("unconfirmed duplicate → resend link", dupUnconf.status === 200 && dupUnconf.data.verifyRequired === true, JSON.stringify(dupUnconf));

console.log("── 11. Seeded demo parents still work");
const seed = await api("/api/auth/login", { method: "POST", body: { email: "jessica@minimooch.dev", password: "demo1234" } });
ok("seeded parent login ok (pre-verified)", seed.status === 200 && Boolean(seed.data.token));

console.log(`\n═══ RESULT: ${pass} passed, ${fail} failed ═══`);
process.exit(fail ? 1 : 0);
