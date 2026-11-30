<?php
/**
 * POST /api/confirm.php  {paymentId, sessionId? (stripe), orderId? (paypal)}
 *
 * Called when the wallet returns from the hosted payment page. The server
 * verifies the money REALLY moved with the provider (never trusts the client)
 * and credits the Moochies exactly once.
 */
require __DIR__ . '/config.php';

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    fail('POST only.', 405);
}

$me = auth_user();
$body = read_body();
$paymentId = (int) ($body['paymentId'] ?? 0);

$stmt = db()->prepare('SELECT * FROM payments WHERE id = ? AND user_id = ?');
$stmt->execute([$paymentId, (int) $me['id']]);
$payment = $stmt->fetch();
if (!$payment) {
    fail('Payment not found.', 404);
}
if ($payment['status'] === 'cancelled') {
    fail('This payment was cancelled.', 400);
}

if ((int) $payment['credited'] === 0 && $payment['status'] !== 'paid') {
    if ($payment['method'] === 'stripe') {
        $sessionId = trim((string) ($body['sessionId'] ?? ($payment['provider_ref'] ?? '')));
        if ($sessionId === '') fail('Missing Stripe session id.');
        if (!stripe_session_paid($sessionId)) {
            fail('Stripe has not confirmed this payment yet.', 402);
        }
        $stmt = db()->prepare('UPDATE payments SET status = "paid", provider_ref = ? WHERE id = ?');
        $stmt->execute([$sessionId, $paymentId]);
    } else {
        $orderId = trim((string) ($body['orderId'] ?? ($payment['provider_ref'] ?? '')));
        if ($orderId === '') fail('Missing PayPal order id.');
        if (!paypal_capture($orderId)) {
            fail('PayPal has not confirmed this payment yet.', 402);
        }
        $stmt = db()->prepare('UPDATE payments SET status = "paid", provider_ref = ? WHERE id = ?');
        $stmt->execute([$orderId, $paymentId]);
    }
}

// The webhook may have raced us — either way the coins are credited once.
$result = credit_payment_if_paid($paymentId);

$stmt = db()->prepare('SELECT balance FROM users WHERE id = ?');
$stmt->execute([(int) $me['id']]);

ok([
    'balance' => (int) $stmt->fetchColumn(),
    'coins' => (int) $payment['coins'],
    'method' => $payment['method'],
    'alreadyCredited' => !$result['credited'],
]);
