import { db } from "@/lib/db";
import { bad, ensureSeed, issueLoginCode, json } from "@/lib/minimooch/server";

/**
 * POST /api/auth/send-code { email }
 * Step 1 of passwordless login: email a one-time 6-digit code.
 * Security lives in issueLoginCode (hashed, expiring, single-use, rate-limited).
 */
export async function POST(req: Request) {
  try {
    await ensureSeed();
    const body = await req.json();
    const email = String(body.email ?? "").trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      return bad("Please enter a valid email.");

    const user = await db.user.findUnique({ where: { email } });
    if (!user)
      return bad(
        "No MiniMooch account uses this email yet — create an account first.",
        404,
      );

    const result = await issueLoginCode(user);
    if (!result.ok) return bad(result.error, 429);

    return json({
      sent: true,
      // Demo mode (no SMTP configured): let the UI offer the code directly
      ...(result.devCode ? { devCode: result.devCode } : {}),
    });
  } catch (e) {
    console.error("[auth/send-code] real error:", e);
    return bad(
      "Server error — the database is likely not ready. Run npm run setup once, then npm run dev again. Details are printed in the terminal (dev.log).",
      500,
    );
  }
}
