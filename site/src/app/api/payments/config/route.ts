import {
  json,
  PAYPAL_RECEIVER,
  paymentsConfigured,
} from "@/lib/minimooch/server";

/**
 * GET /api/payments/config
 * Public, non-sensitive checkout info for the Buy Moochies dialog:
 * which providers are ready and which PayPal account receives the money.
 * No keys, no secrets — everything secret stays on the server.
 */
export async function GET() {
  const cfg = paymentsConfigured();
  return json({
    stripe: cfg.stripe,
    paypal: cfg.paypal,
    paypalEmail: PAYPAL_RECEIVER,
  });
}
