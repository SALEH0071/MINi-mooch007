import { db } from "@/lib/db";
import {
  bad,
  consumeLoginCode,
  creditWelcomeBonusOnce,
  ensureSeed,
  json,
  publicUser,
  sessionCookie,
  signToken,
} from "@/lib/minimooch/server";

/**
 * POST /api/auth/verify-code { email, code }
 * Step 2 of passwordless login: check the emailed 6-digit code and open the
 * session (token + HttpOnly cookie). Codes are hashed, single-use, expiring
 * and attempt-capped — see consumeLoginCode in server.ts.
 */
export async function POST(req: Request) {
  try {
    await ensureSeed();
    const body = await req.json();
    const email = String(body.email ?? "").trim().toLowerCase();
    const code = String(body.code ?? "").trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      return bad("Please enter a valid email.");
    if (!/^\d{6}$/.test(code))
      return bad("Enter the 6-digit code from your email.");

    const user = await db.user.findUnique({ where: { email } });
    if (!user) return bad("No account uses this email.", 404);

    // Self-healing: confirm older unconfirmed accounts on successful code login.
    if (!user.emailVerified) {
      const result = await consumeLoginCode(user.id, code);
      if (!result.ok) return bad(result.error, 401);
      await creditWelcomeBonusOnce(user.id);
      const fresh = (await db.user.findUnique({ where: { id: user.id } })) ?? user;
      const token = signToken(user.id);
      await db.user.update({
        where: { id: user.id },
        data: { lastLoginAt: new Date() },
      });
      return json(
        { token, user: publicUser(fresh) },
        200,
        { "Set-Cookie": sessionCookie(token) },
      );
    }

    const result = await consumeLoginCode(user.id, code);
    if (!result.ok) return bad(result.error, 401);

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
    console.error("[auth/verify-code] real error:", e);
    return bad(
      "Server error — the database is likely not ready. Run npm run setup once, then npm run dev again. Details are printed in the terminal (dev.log).",
      500,
    );
  }
}
