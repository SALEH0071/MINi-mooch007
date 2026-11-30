import { db } from "@/lib/db";
import {
  PACKS,
  bad,
  getAuthUser,
  json,
  paymentsConfigured,
  paypalOrderUrl,
  purchaseRateLimited,
  recordPurchaseAttempt,
  stripeCheckoutUrl,
} from "@/lib/minimooch/server";

/**
 * Buy a Moochie pack (20 → $5, 50 → $10, 120 → $20) with REAL money.
 * Creates a pending Payment row, then opens the provider's hosted payment
 * page (Stripe Checkout or PayPal approve URL). Moochies are credited only
 * after the payment is confirmed server-side (confirm route / webhook).
 *
 * Hardened: the client only ever sends { packId, method } — the amount,
 * coins and currency are computed from the server's PACKS table, so a
 * tampered request can never buy Moochies at a made-up price. Checkout
 * creation is also rate-limited (12/hour/user) against API abuse.
 */
export async function POST(req: Request) {
  const me = await getAuthUser(req);
  if (!me) return bad("Not logged in.", 401);
  if (!me.emailVerified) return bad("Confirm your email before purchasing.", 403);
  if (purchaseRateLimited(me.id))
    return bad(
      "Too many checkout attempts — please try again in a little while.",
      429
    );
  recordPurchaseAttempt(me.id);

  const body = await req.json().catch(() => ({}));
  const packId = String(body.packId ?? "");
  const method = String(body.method ?? "stripe") === "paypal" ? "paypal" : "stripe";
  // Server-side lookup — the ONLY source of truth for price & coins.
  const pack = PACKS.find((p) => p.id === packId);
  if (!pack) return bad("Unknown Moochie pack.");

  const configured = paymentsConfigured();
  if (method === "stripe" && !configured.stripe)
    return bad("Card payments are not configured yet — try PayPal.", 503);
  if (method === "paypal" && !configured.paypal)
    return bad("PayPal payments are not configured yet — try card.", 503);

  const payment = await db.payment.create({
    data: {
      userId: me.id,
      packId: pack.id,
      coins: pack.coins,
      amount: Math.round(pack.price * 100),
      method,
      status: "pending",
    },
  });

  try {
    const url =
      method === "stripe"
        ? await stripeCheckoutUrl(pack, payment.id)
        : (await paypalOrderUrl(pack, payment.id)).url;
    return json({ url, paymentId: payment.id, method });
  } catch (e) {
    await db.payment.update({
      where: { id: payment.id },
      data: { status: "cancelled" },
    });
    return bad(
      e instanceof Error ? e.message : "Payment could not be started.",
      502,
    );
  }
}
