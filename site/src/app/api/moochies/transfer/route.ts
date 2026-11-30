import { db } from "@/lib/db";
import { bad, getAuthUser, json, notify } from "@/lib/minimooch/server";

/**
 * Send Moochies from one account to another.
 * The balance check + both updates run inside a Prisma interactive
 * transaction so a transfer can never create or destroy Moochies.
 */
export async function POST(req: Request) {
  const me = await getAuthUser(req);
  if (!me) return bad("Not logged in.", 401);

  const body = await req.json();
  const amount = Math.floor(Number(body.amount));
  const toEmail = String(body.toEmail ?? "").trim().toLowerCase();
  const note = String(body.note ?? "").trim().slice(0, 140);
  const theme = String(body.theme ?? "thanks").slice(0, 24);

  if (!Number.isFinite(amount) || amount < 1)
    return bad("Enter an amount of at least 1 Moochie.");
  if (!toEmail) return bad("Choose who receives the Moochies.");
  if (toEmail === me.email.toLowerCase())
    return bad("You cannot send Moochies to yourself.");

  const receiver = await db.user.findUnique({ where: { email: toEmail } });
  if (!receiver)
    return bad("No MiniMooch account found with that email yet.");

  try {
    const result = await db.$transaction(async (tx) => {
      const sender = await tx.user.findUnique({ where: { id: me.id } });
      if (!sender) throw new Error("SENDER_GONE");
      if (sender.balance < amount) throw new Error("INSUFFICIENT");

      await tx.user.update({
        where: { id: sender.id },
        data: { balance: { decrement: amount } },
      });
      await tx.user.update({
        where: { id: receiver.id },
        data: { balance: { increment: amount } },
      });

      await tx.transaction.create({
        data: {
          userId: sender.id,
          amount: -amount,
          type: "transfer_out",
          note: note || null,
          counterparty: receiver.name,
        },
      });
      await tx.transaction.create({
        data: {
          userId: receiver.id,
          amount,
          type: "transfer_in",
          note: note || null,
          counterparty: sender.name,
        },
      });
      return sender.balance - amount;
    });

    await notify(
      me.id,
      "Moochies sent",
      `You sent ${amount} Moochies to ${receiver.name}${note ? ` — "${note}"` : ""}.`,
      "transfer"
    );
    await notify(
      receiver.id,
      "You received Moochies!",
      `${me.name} sent you ${amount} Moochies${note ? ` — "${note}"` : ""}.`,
      "transfer"
    );

    return json({ balance: result, receiver: receiver.name, amount });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "";
    if (msg === "INSUFFICIENT")
      return bad(
        "Not enough Moochies in your wallet — you can buy a pack from your wallet page."
      );
    return bad("Transfer failed. Please try again.", 500);
  }
}
