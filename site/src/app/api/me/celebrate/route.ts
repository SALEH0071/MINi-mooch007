import { db } from "@/lib/db";
import { bad, getAuthUser, json } from "@/lib/minimooch/server";

/**
 * POST /api/me/celebrate { kind: "welcome" | "badges" }
 * Marks the "You won 20 Moochies" celebration (welcomeSeen) and/or the
 * badge-unlock popups (BadgeAward.seen) as shown, so they never pop again.
 */
export async function POST(req: Request) {
  const me = await getAuthUser(req);
  if (!me) return bad("Not logged in.", 401);

  const body = await req.json().catch(() => ({}));
  const kind = String(body.kind ?? "");

  if (kind === "welcome") {
    await db.user.update({
      where: { id: me.id },
      data: { welcomeSeen: true },
    });
  } else if (kind === "badges") {
    await db.badgeAward.updateMany({
      where: { userId: me.id, seen: false },
      data: { seen: true },
    });
  }
  return json({ ok: true });
}
