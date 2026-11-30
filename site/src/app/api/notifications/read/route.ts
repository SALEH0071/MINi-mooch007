import { db } from "@/lib/db";
import { bad, getAuthUser, json } from "@/lib/minimooch/server";

/** Mark notifications as read (all, or a list of ids) */
export async function POST(req: Request) {
  const me = await getAuthUser(req);
  if (!me) return bad("Not logged in.", 401);

  const body = await req.json().catch(() => ({}));
  const ids: string[] | undefined = body.ids;
  if (ids && Array.isArray(ids) && ids.length > 0) {
    await db.notification.updateMany({
      where: { userId: me.id, id: { in: ids } },
      data: { read: true },
    });
  } else {
    await db.notification.updateMany({
      where: { userId: me.id, read: false },
      data: { read: true },
    });
  }
  return json({ ok: true });
}
