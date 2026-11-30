import { db } from "@/lib/db";
import { bad, json } from "@/lib/minimooch/server";

/**
 * View counter — the fuel of the Trending algorithm.
 * Called fire-and-forget by the client when an item card scrolls into view
 * (IntersectionObserver, once per card per page load — no inflation from
 * double renders). No auth needed: counting views, not identities.
 */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { id?: string } | null;
  const id = String(body?.id ?? "").trim();
  if (!id) return bad("Missing listing id.");

  try {
    await db.listing.update({
      where: { id },
      data: { views: { increment: 1 } },
    });
  } catch {
    // unknown id (or DB hiccup) — view tracking must never break the UI
    return json({ ok: false }, 404);
  }
  return json({ ok: true });
}
