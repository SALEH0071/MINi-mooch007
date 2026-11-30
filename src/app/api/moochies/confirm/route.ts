import { db } from "@/lib/db";
import {
  bad,
  creditPaymentIfPaid,
  getAuthUser,
  json,
  paypalCapture,
  stripeSessionPaid,
} from "@/lib/minimooch/server";

/**
 * POST /api/moochies/confirm {paymentId, sessionId? (stripe), orderId? (paypal)}
 *
 * Called when the wallet returns from the hosted payment page. The server
 * verifies the money REALLY moved with the provider (never trusts the client)
 * and credits the Moochies exactly once.
 */
export async function POST(req: Request) {
  const me = await getAuthUser(req);
  if (!me) return bad("Not logged in.", 401);

  const body = await req.json();
  const paymentId = String(body.paymentId ?? "");
  const payment = await db.payment.findUnique({ where: { id: paymentId } });
  if (!payment) return bad("Payment not found.", 404);
  if (payment.userId !== me.id) return bad("Payment not found.", 404);

  if (payment.status === "cancelled")
    return bad("This payment was cancelled.", 400);

  if (!payment.credited && payment.status !== "paid") {
    if (payment.method === "stripe") {
      const sessionId =
        String(body.sessionId ?? "") || payment.providerRef || "";
      if (!sessionId) return bad("Missing Stripe session id.");
      const paid = await stripeSessionPaid(sessionId);
      if (!paid) return bad("Stripe has not confirmed this payment yet.", 402);
      await db.payment.update({
        where: { id: payment.id },
        data: { status: "paid", providerRef: sessionId },
      });
    } else {
      const orderId = String(body.orderId ?? "") || payment.providerRef || "";
      if (!orderId) return bad("Missing PayPal order id.");
      const captured = await paypalCapture(orderId);
      if (!captured)
        return bad("PayPal has not confirmed this payment yet.", 402);
      await db.payment.update({
        where: { id: payment.id },
        data: { status: "paid", providerRef: orderId },
      });
    }
  }

  // The webhook may have raced us — either way the coins are credited once.
  const result = await creditPaymentIfPaid(payment.id);
  return json({
    balance: result.balance ?? me.balance,
    coins: payment.coins,
    method: payment.method,
    alreadyCredited: !result.credited,
  });
}
