import { db } from "@/lib/db";
import { LISTING_BONUS, bad, ensureSeed, getAuthUser, json, notify } from "@/lib/minimooch/server";

/**
 * Public community feed — powers search, category pages and the carousels.
 *
 * Query params:
 *   q        free-text search across title + location (case-insensitive)
 *   category exact category match (Toys, Clothes, Gear, …)
 *   sort     "trending" (default) — Hacker-News style gravity score:
 *              score = (views + 1) / (ageHours + 2)^1.8
 *            fresh items rocket to the top and decay as they age,
 *            so what parents are looking at RIGHT NOW always wins.
 *            "newest" — pure latest-first ordering.
 *   take     max items (24 default, 48 cap)
 *
 * Every response row carries computed badges so the client stays dumb:
 *   hot  → top-3 of the trending ranking (renders the 🔥 HOT badge)
 *   isNew → younger than 24h (renders the NEW badge)
 */
export async function GET(req: Request) {
  await ensureSeed();
  const url = new URL(req.url);
  const take = Math.min(Number(url.searchParams.get("take") ?? 24), 48);
  const q = url.searchParams.get("q")?.trim().slice(0, 60) ?? "";
  const category = url.searchParams.get("category")?.trim() ?? "";
  const sort = url.searchParams.get("sort") === "newest" ? "newest" : "trending";

  const listings = await db.listing.findMany({
    where: {
      status: "available",
      ...(category ? { category } : {}),
      ...(q
        ? {
            OR: [
              { title: { contains: q } },
              { location: { contains: q } },
            ],
          }
        : {}),
    },
    orderBy: { createdAt: "desc" },
    take,
    include: { user: { select: { id: true, name: true, city: true } } },
  });

  const now = Date.now();
  const rows = listings.map((l) => {
    const ageHours = Math.max((now - l.createdAt.getTime()) / 3_600_000, 0);
    return {
      id: l.id,
      title: l.title,
      category: l.category,
      condition: l.condition,
      location: l.location,
      price: l.price,
      photo: l.photo,
      createdAt: l.createdAt,
      ownerId: l.user.id,
      ownerName: l.user.name,
      ownerCity: l.user.city,
      views: l.views,
      ageHours: Math.round(ageHours * 10) / 10,
      /** gravity score — only meaningful with sort=trending */
      score: (l.views + 1) / Math.pow(ageHours + 2, 1.8),
      isNew: ageHours < 24,
      hot: false, // set below after ranking
    };
  });

  if (sort === "trending") {
    rows.sort((a, b) => b.score - a.score);
    // the top 3 of the ranking burn — literally
    rows.slice(0, 3).forEach((r) => (r.hot = true));
  }

  return json({ listings: rows });
}

/** Create a listing — owner earns the +2 listing bonus and an in-app notification.
 *  The posted item automatically appears on its category page (filter is exact-match). */
export async function POST(req: Request) {
  const me = await getAuthUser(req);
  if (!me) return bad("Not logged in.", 401);

  const body = await req.json();
  const title = String(body.title ?? "").trim().slice(0, 80);
  const category = String(body.category ?? "").trim();
  const condition = String(body.condition ?? "Gently used");
  const location = String(body.location ?? me.city).trim();
  const price = Math.floor(Number(body.price));
  const photo =
    typeof body.photo === "string" &&
    (body.photo.startsWith("data:image/") || body.photo.startsWith("/items/"))
      ? body.photo.slice(0, 1_600_000) // ≈1.2 MB data URL cap
      : null;

  if (title.length < 3) return bad("Give your item a short title.");
  if (!category) return bad("Pick a category.");
  if (!Number.isFinite(price) || price < 0 || price > 30)
    return bad("Set a Moochie value between 0 and 30.");

  const { listing, balance } = await db.$transaction(async (tx) => {
    const listing = await tx.listing.create({
      data: {
        userId: me.id,
        title,
        category,
        condition,
        location,
        price,
        photo,
      },
    });
    const user = await tx.user.update({
      where: { id: me.id },
      data: { balance: { increment: LISTING_BONUS } },
    });
    await tx.transaction.create({
      data: {
        userId: me.id,
        amount: LISTING_BONUS,
        type: "listing_bonus",
        note: `Listing bonus for "${title}"`,
        counterparty: "MiniMooch",
      },
    });
    return { listing, balance: user.balance };
  });

  await notify(
    me.id,
    "Your item is live",
    `"${title}" is now visible to parents in ${location || "your area"} — you earned +${LISTING_BONUS} Moochies.`,
    "listing"
  );

  return json({ listing, balance, bonus: LISTING_BONUS });
}
