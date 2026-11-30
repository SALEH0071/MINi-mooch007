import { db } from "@/lib/db";
import {
  bad,
  json,
  publicUser,
  signToken,
  ensureSeed,
  verifyPassword,
  passwordLoginBlocked,
  recordLoginFailure,
  clearLoginFailures,
  sessionCookie,
  creditWelcomeBonusOnce,
} from "@/lib/minimooch/server";

/**
 * Password sign-in, hardened with the latest techniques:
 *  • brute-force guard — 5 wrong passwords in 10 minutes locks the email
 *    (suggest switching to the one-time email code instead)
 *  • timing-safe password comparison (see verifyPassword in server.ts)
 *  • an HttpOnly session cookie is set next to the normal token
 */
export async function POST(req: Request) {
  try {
    await ensureSeed();
    const body = await req.json();
    const email = String(body.email ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");
    if (!email) return bad("Please enter your email.");

    if (passwordLoginBlocked(email))
      return bad(
        "Too many wrong attempts. Wait 10 minutes — or sign in with an email code instead.",
        429,
      );

    let user = await db.user.findUnique({ where: { email } });
    if (!user || !verifyPassword(password, user.password)) {
      recordLoginFailure(email);
      return bad("Wrong email or password.", 401);
    }
    clearLoginFailures(email);

    // Self-healing: older accounts that never confirmed their email are
    // confirmed here (welcome bonus lands exactly once). Login never blocks.
    if (!user.emailVerified) {
      await creditWelcomeBonusOnce(user.id);
      user = (await db.user.findUnique({ where: { id: user.id } })) ?? user;
    }

    const token = signToken(user.id);
    await db.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });
    return json(
      { token, user: publicUser(user) },
      200,
      { "Set-Cookie": sessionCookie(token) },
    );
  } catch (e) {
    console.error("[auth/login] real error:", e);
    return bad(
      "Server error — the database is likely not ready. Run npm run setup once, then npm run dev again. Details are printed in the terminal (dev.log).",
      500,
    );
  }
}
