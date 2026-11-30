<?php
/**
 * POST /api/webhook-stripe.php — Stripe sends checkout.session.completed here.
 *
 * Setup (Stripe Dashboard → Developers → Webhooks → Add endpoint):
 *   URL:    https://YOUR-DOMAIN/api/webhook-stripe.php
 *   Event:  checkout.session.completed
 *   Secret: copy the whsec_... into STRIPE_WEBHOOK_SECRET in config.php
 *
 * Signature check follows Stripe's v1 scheme:
 *   signed payload = `${t}.${rawBody}`  HMAC-SHA256 with the webhook secret.
 */
require __DIR__ . '/config.php';

$raw = file_get_contents('php://input');
$sigHeader = $_SERVER['HTTP_STRIPE_SIGNATURE'] ?? '';

if (STRIPE_WEBHOOK_SECRET === '') {
    http_response_code(503);
    echo json_encode(['error' => 'Webhook secret not configured.']);
    exit;
}

// Parse the signature header: t=timestamp,v1=signature[,v1=...]
$parts = [];
foreach (explode(',', $sigHeader) as $kv) {
    $bits = explode('=', $kv, 2);
    if (count($bits) === 2) $parts[trim($bits[0])] = trim($bits[1]);
}
$timestamp = $parts['t'] ?? '';
$given = $parts['v1'] ?? '';
if ($timestamp === '' || $given === '') {
    http_response_code(400);
    echo json_encode(['error' => 'Bad signature header.']);
    exit;
}

$expected = hash_hmac('sha256', $timestamp . '.' . $raw, STRIPE_WEBHOOK_SECRET);
if (!hash_equals($expected, $given)) {
    http_response_code(400);
    echo json_encode(['error' => 'Invalid signature.']);
    exit;
}

$event = json_decode($raw, true);
if (!is_array($event)) {
    http_response_code(400);
    echo json_encode(['error' => 'Invalid payload.']);
    exit;
}

if (($event['type'] ?? '') === 'checkout.session.completed') {
    $session = $event['data']['object'] ?? [];
    $paymentId = (int) ($session['metadata']['paymentId'] ?? $session['client_reference_id'] ?? 0);
    $sessionId = (string) ($session['id'] ?? '');
    if ($paymentId > 0 && $sessionId !== '') {
        $stmt = db()->prepare('SELECT status FROM payments WHERE id = ?');
        $stmt->execute([$paymentId]);
        $p = $stmt->fetch();
        if ($p && $p['status'] !== 'paid') {
            $stmt = db()->prepare('UPDATE payments SET status = "paid", provider_ref = ? WHERE id = ?');
            $stmt->execute([$sessionId, $paymentId]);
            credit_payment_if_paid($paymentId);
        }
    }
}

echo json_encode(['received' => true]);
