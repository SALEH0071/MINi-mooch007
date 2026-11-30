import { db } from "@/lib/db";
import { bad, ensureSeed, getAuthUser, json } from "@/lib/minimooch/server";

/** Community directory used by the "Send Moochies" picker */
export async function GET(req: Request) {
  await ensureSeed();
  const me = await getAuthUser(req);
  if (!me) return bad("Not logged in.", 401);

  const users = await db.user.findMany({
    where: { id: { not: me.id } },
    select: { id: true, name: true, email: true, city: true },
    orderBy: { name: "asc" },
    take: 50,
  });
  return json({ users });
}
