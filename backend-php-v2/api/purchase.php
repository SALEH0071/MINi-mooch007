<?php
/**
 * POST /api/purchase.php   {packId: pack20|pack50|pack120, method: stripe|paypal}
 *
 * v2 REAL payments: creates a pending payment row and returns the provider's
 * hosted payment URL (Stripe Checkout card form / PayPal approval page).
 * Moochies are credited ONLY after the money is confirmed server-side —
 * by api/confirm.php (returning from the payment) or api/webhook-stripe.php.
 */
require __DIR__ . '/config.php';

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    fail('POST only.', 405);
}

$me = auth_user();
if ((int) $me['email_verified'] === 0) {
    fail('Confirm your email before purchasing.', 403);
}

$body = read_body();
$packId = (string) ($body['packId'] ?? '');
$method = strtolower((string) ($body['method'] ?? 'stripe')) === 'paypal' ? 'paypal' : 'stripe';
$pack   = MOOCHIE_PACKS[$packId] ?? null;
if (!$pack) {
    fail('Unknown Moochie pack.');
}

if ($method === 'stripe' && STRIPE_SECRET_KEY === '') {
    fail('Card payments are not configured yet — try PayPal.', 503);
}
if ($method === 'paypal' && (PAYPAL_CLIENT_ID === '' || PAYPAL_CLIENT_SECRET === '')) {
    fail('PayPal payments are not configured yet — try card.', 503);
}

// 1) record the pending payment
$stmt = db()->prepare(
    'INSERT INTO payments (user_id, pack_id, coins, amount, method, status) VALUES (?, ?, ?, ?, ?, "pending")'
);
$stmt->execute([(int) $me['id'], $packId, (int) $pack['coins'], (int) $pack['price'] * 100, $method]);
$paymentId = (int) db()->lastInsertId();

// 2) open the provider's secure hosted payment page
try {
    if ($method === 'stripe') {
        $url = stripe_checkout_url($pack, $paymentId);
    } else {
        $url = paypal_order_url($pack, $paymentId)['url'];
    }
} catch (Throwable $e) {
    $stmt = db()->prepare('UPDATE payments SET status = "cancelled" WHERE id = ?');
    $stmt->execute([$paymentId]);
    fail($e->getMessage(), 502);
}

ok(['url' => $url, 'paymentId' => $paymentId, 'method' => $method]);
