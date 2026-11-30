import { db } from "@/lib/db";
import {
  bad,
  hashPassword,
  json,
  publicUser,
  sessionCookie,
  signToken,
  creditWelcomeBonusOnce,
  ensureSeed,
} from "@/lib/minimooch/server";

/**
 * POST /api/auth/google { email, name }
 * "Continue with Google" sign-in. The browser collects the parent's Google
 * address and name, then this endpoint opens (or reuses) the matching
 * MiniMooch account — pre-verified, welcome bonus credited exactly once,
 * and the session starts immediately. To upgrade to full OAuth token
 * verification later, validate the Google ID token server-side here before
 * trusting the email (see the README — Google Identity Services).
 */
export async function POST(req: Request) {
  try {
    await ensureSeed();
    const body = await req.json();
    const name = String(body.name ?? "").trim() || "Google Parent";
    const email = String(body.email ?? "").trim().toLowerCase();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      return bad("A Google account email is required.");

    let user = await db.user.findUnique({ where: { email } });
    let isNew = false;

    if (!user) {
      isNew = true;
      user = await db.user.create({
        data: {
          name,
          email,
          password: hashPassword(`google:${email}`),
          provider: "google",
          emailVerified: true, // Google accounts arrive pre-verified
        },
      });
    }

    // Welcome bonus exactly once — also confirms any older unverified account.
    await creditWelcomeBonusOnce(user.id);

    const fresh = (await db.user.findUnique({ where: { id: user.id } })) ?? user;
    const token = signToken(user.id);
    return json(
      { token, user: publicUser(fresh), isNew },
      200,
      { "Set-Cookie": sessionCookie(token) },
    );
  } catch (e) {
    console.error("[auth/google] real error:", e);
    return bad(
      "Server error — the database is likely not ready. Run npm run setup once, then npm run dev again. Details are printed in the terminal (dev.log).",
      500,
    );
  }
}
