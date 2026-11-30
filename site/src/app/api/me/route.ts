import { bad, buildOverview, getAuthUser, json } from "@/lib/minimooch/server";

export async function GET(req: Request) {
  const user = await getAuthUser(req);
  if (!user) return bad("Not logged in.", 401);
  const overview = await buildOverview(user.id);
  return json(overview);
}
