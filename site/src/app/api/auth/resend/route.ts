import { db } from "@/lib/db";
import { bad, json, sendVerificationEmail, smtpReady } from "@/lib/minimooch/server";

/**
 * POST /api/auth/resend {email}
 * Legacy endpoint — kept for older confirmation links. Sign-up no longer
 * requires email confirmation (accounts are active instantly), so this only
 * re-sends the courtesy email when a real SMTP server is configured.
 * Always answers the same way so the endpoint cannot be used to probe which
 * emails have accounts.
 */
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const email = String(body.email ?? "").trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      return bad("Please enter a valid email.");

    const user = await db.user.findUnique({ where: { email } });
    if (user && !user.emailVerified && smtpReady()) {
      await sendVerificationEmail(user);
    }
    return json({ sent: true });
  } catch {
    return bad("Something went wrong. Please try again.", 500);
  }
}
