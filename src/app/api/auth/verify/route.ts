import { db } from "@/lib/db";
import {
  WELCOME_BONUS,
  appUrl,
  bad,
  json,
  notify,
  publicUser,
  sessionCookie,
  signToken,
} from "@/lib/minimooch/server";

/**
 * POST /api/auth/verify {token}
 * The link inside the confirmation email points at /verify?token=... and the
 * page calls this endpoint. On success: email is marked confirmed, the
 * +20 welcome bonus is credited once, and a session token is issued.
 */
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const token = String(body.token ?? "").trim();
    if (!token) return bad("Missing verification token.");

    const user = await db.user.findUnique({ where: { verifyToken: token } });
    if (!user)
      return bad(
        "This confirmation link is invalid or was already used. Please log in — if needed we can email you a new link.",
        400,
      );

    const confirmed = await db.$transaction(async (tx) => {
      const u = await tx.user.update({
        where: { id: user.id },
        data: { emailVerified: true, verifyToken: null, balance: { increment: WELCOME_BONUS } },
      });
      await tx.transaction.create({
        data: {
          userId: u.id,
          amount: WELCOME_BONUS,
          type: "welcome",
          note: "Welcome bonus — thanks for joining MiniMooch!",
        },
      });
      return u;
    });

    await notify(
      confirmed.id,
      "Welcome to MiniMooch!",
      `Your email is confirmed and ${WELCOME_BONUS} Moochies were added to your wallet. Happy swapping!`,
      "welcome"
    );

    const sessionToken = signToken(confirmed.id);
    return json(
      { token: sessionToken, user: publicUser(confirmed) },
      200,
      { "Set-Cookie": sessionCookie(sessionToken) },
    );
  } catch {
    return bad("Something went wrong. Please try again.", 500);
  }
}

/**
 * GET /api/auth/verify?token=... — convenience so the confirmation link can
 * also work when pasted directly (the /verify page uses POST).
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const token = url.searchParams.get("token") ?? "";
  if (!token) return bad("Missing verification token.");
  const user = await db.user.findUnique({ where: { verifyToken: token } });
  if (!user)
    return bad(
      "This confirmation link is invalid or was already used. Please log in — if needed we can email you a new link.",
      400,
    );

  const confirmed = await db.$transaction(async (tx) => {
    const u = await tx.user.update({
      where: { id: user.id },
      data: { emailVerified: true, verifyToken: null, balance: { increment: WELCOME_BONUS } },
    });
    await tx.transaction.create({
      data: {
        userId: u.id,
        amount: WELCOME_BONUS,
        type: "welcome",
        note: "Welcome bonus — thanks for joining MiniMooch!",
      },
    });
    return u;
  });

  await notify(
    confirmed.id,
    "Welcome to MiniMooch!",
    `Your email is confirmed and ${WELCOME_BONUS} Moochies were added to your wallet. Happy swapping!`,
    "welcome"
  );

  // Hand the token to the /verify page so it starts the session client-side
  return Response.redirect(`${appUrl()}/verify?token=${encodeURIComponent(token)}`, 302);
}
