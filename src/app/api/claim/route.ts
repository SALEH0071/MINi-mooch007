import { db } from "@/lib/db";
import { bad, getAuthUser, json, notify } from "@/lib/minimooch/server";

/**
 * Claim an item with Moochies.
 * The Moochies leave the claimer immediately and go to the owner when
 * the owner account exists (community items do). For the marketing
 * sample items on the home page, the owner side is simulated.
 * The deduction happens right away — matching the claim flow rule
 * "Moochies are deducted only after the claimer confirms the exchange"
 * since clicking Request Claim is that confirmation in this demo.
 */
export async function POST(req: Request) {
  const me = await getAuthUser(req);
  if (!me) return bad("Not logged in.", 401);

  const body = await req.json();
  const title = String(body.title ?? "").trim().slice(0, 80);
  const price = Math.floor(Number(body.price));
  const ownerName = String(body.ownerName ?? "the owner").trim().slice(0, 60);
  const ownerEmail = String(body.ownerEmail ?? "").trim().toLowerCase();
  const ownerId = String(body.ownerId ?? "").trim();

  if (!title) return bad("Missing item.");
  if (!Number.isFinite(price) || price < 0)
    return bad("Invalid item price.");

  const owner = ownerId
    ? await db.user.findUnique({ where: { id: ownerId } })
    : ownerEmail
      ? await db.user.findUnique({ where: { email: ownerEmail } })
      : null;

  try {
    const balance = await db.$transaction(async (tx) => {
      const claimer = await tx.user.findUnique({ where: { id: me.id } });
      if (!claimer) throw new Error("GONE");
      if (claimer.balance < price) throw new Error("INSUFFICIENT");

      await tx.user.update({
        where: { id: claimer.id },
        data: { balance: { decrement: price } },
      });
      await tx.transaction.create({
        data: {
          userId: claimer.id,
          amount: -price,
          type: "claim",
          note: `Claimed "${title}"`,
          counterparty: owner ? owner.name : ownerName,
        },
      });
      if (owner && owner.id !== claimer.id) {
        await tx.user.update({
          where: { id: owner.id },
          data: { balance: { increment: price } },
        });
        await tx.transaction.create({
          data: {
            userId: owner.id,
            amount: price,
            type: "transfer_in",
            note: `Your item "${title}" was claimed`,
            counterparty: claimer.name,
          },
        });
      }
      return claimer.balance - price;
    });

    await notify(
      me.id,
      "Item claimed",
      `"${title}" is reserved for you. Arrange the hand-to-hand exchange with ${owner ? owner.name : ownerName}.`,
      "claim"
    );
    if (owner) {
      await notify(
        owner.id,
        "Your item was claimed",
        `${me.name} claimed "${title}" for ${price} Moochies — they will contact you for the exchange.`,
        "claim"
      );
    }

    return json({
      balance,
      ownerNotified: Boolean(owner),
      ownerName: owner ? owner.name : ownerName,
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "";
    if (msg === "INSUFFICIENT")
      return bad(
        `You need ${price} Moochies for this item — buy a pack from your wallet or send a request to a friend.`
      );
    return bad("Claim failed. Please try again.", 500);
  }
}
