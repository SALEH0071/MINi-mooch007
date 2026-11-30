import { createHmac, timingSafeEqual } from "crypto";
import { db } from "@/lib/db";
import { creditPaymentIfPaid } from "@/lib/minimooch/server";

/**
 * POST /api/webhooks/stripe — Stripe sends checkout.session.completed here.
 * Configure the endpoint secret (STRIPE_WEBHOOK_SECRET) and the URL in the
 * Stripe Dashboard → Developers → Webhooks:  https://YOUR-DOMAIN/api/webhooks/stripe
 *
 * Signature check follows Stripe's v1 scheme:
 *   signed payload = `${t}.${payload}`  HMAC-SHA256 with the webhook secret.
 */
export async function POST(req: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  const sigHeader = req.headers.get("stripe-signature") ?? "";
  const raw = await req.text();

  if (!secret) {
    return Response.json(
      { error: "Webhook secret not configured." },
      { status: 503 },
    );
  }

  // Parse the signature header: t=timestamp,v1=signature[,v1=...]
  const parts = Object.fromEntries(
    sigHeader.split(",").map((kv) => kv.split("=") as [string, string]),
  );
  const timestamp = parts["t"];
  const given = parts["v1"];
  if (!timestamp || !given) {
    return Response.json({ error: "Bad signature header." }, { status: 400 });
  }
  const expected = createHmac("sha256", secret)
    .update(`${timestamp}.${raw}`)
    .digest("hex");
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return Response.json({ error: "Invalid signature." }, { status: 400 });
  }

  let event: {
    type?: string;
    data?: { object?: { id?: string; client_reference_id?: string; metadata?: { paymentId?: string } } };
  };
  try {
    event = JSON.parse(raw);
  } catch {
    return Response.json({ error: "Invalid payload." }, { status: 400 });
  }

  if (event.type === "checkout.session.completed") {
    const session = event.data?.object ?? {};
    const paymentId =
      session.metadata?.paymentId ?? session.client_reference_id ?? "";
    const sessionId = session.id ?? "";
    if (paymentId && sessionId) {
      const payment = await db.payment.findUnique({ where: { id: paymentId } });
      if (payment && payment.status !== "paid") {
        await db.payment.update({
          where: { id: payment.id },
          data: { status: "paid", providerRef: sessionId },
        });
        await creditPaymentIfPaid(payment.id);
      }
    }
  }

  return Response.json({ received: true });
}
