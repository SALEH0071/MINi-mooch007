import { db } from "@/lib/db";
import {
  bad,
  hashPassword,
  json,
  mailSend,
  publicUser,
  sessionCookie,
  signToken,
  creditWelcomeBonusOnce,
  ensureSeed,
  smtpReady,
  welcomeEmailHtml,
} from "@/lib/minimooch/server";

/**
 * POST /api/auth/register { name, email, password, city }
 * Creates the account, credits the +20 welcome Moochies and opens the
 * session immediately — the user is logged in the moment they sign up.
 * When a real SMTP server is configured a friendly welcome email is sent
 * too, but it never blocks the account.
 */
export async function POST(req: Request) {
  try {
    await ensureSeed();
    const body = await req.json();
    const name = String(body.name ?? "").trim();
    const email = String(body.email ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");
    const city = String(body.city ?? "").trim();

    if (name.length < 2) return bad("Please enter your name.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      return bad("Please enter a valid email.");
    if (password.length < 6)
      return bad("Password must be at least 6 characters.");

    const existing = await db.user.findUnique({ where: { email } });
    if (existing) {
      // Already registered: log them in right away (bonus lands only once).
      await creditWelcomeBonusOnce(existing.id);
      const fresh = await db.user.findUnique({ where: { email } });
      const token = signToken(existing.id);
      return json(
        { token, user: publicUser(fresh ?? existing), isNew: false },
        200,
        { "Set-Cookie": sessionCookie(token) },
      );
    }

    const user = await db.user.create({
      data: {
        name,
        email,
        password: hashPassword(password),
        city,
      },
    });

    // Welcome gift lands instantly and the account is confirmed at once.
    await creditWelcomeBonusOnce(user.id);

    // Optional courtesy email — only when a real SMTP server is configured.
    if (smtpReady()) {
      try {
        await mailSend(
          email,
          "Welcome to MiniMooch — your account is ready",
          welcomeEmailHtml(name),
        );
      } catch {
        // email delivery must never block sign-up
      }
    }

    const fresh = await db.user.findUnique({ where: { id: user.id } });
    const token = signToken(user.id);
    return json(
      { token, user: publicUser(fresh ?? user), isNew: true },
      200,
      { "Set-Cookie": sessionCookie(token) },
    );
  } catch (e) {
    console.error("[auth/register] real error:", e);
    return bad(
      "Server error — the database is likely not ready. Run npm run setup once, then npm run dev again. Details are printed in the terminal (dev.log).",
      500,
    );
  }
}
