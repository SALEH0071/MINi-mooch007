<?php
/**
 * MiniMooch API — shared configuration.
 * Edit the values below for your server (AWS EC2 + RDS MySQL).
 */

// ── Database (AWS RDS or local MySQL) ───────────────────────────────────────
define('DB_HOST', '127.0.0.1');      // RDS endpoint, e.g. minimooch.xxxxx.eu-west-1.rds.amazonaws.com
define('DB_PORT', '3306');
define('DB_NAME', 'minimooch');
define('DB_USER', 'minimooch');      // dedicated MySQL user for the app
define('DB_PASS', 'CHANGE_ME_STRONG_PASSWORD');

// ── Economy rules (match the product spec) ─────────────────────────────────
const WELCOME_BONUS = 20;   // given to every new account
const LISTING_BONUS = 2;    // given every time a listing goes live
const MAX_LISTING_PRICE = 30;

// Moochie packs: coins => price in USD (paid via Stripe / PayPal)
const MOOCHIE_PACKS = [
    'pack20'  => ['coins' => 20,  'price' => 5,  'tag' => 'Starter'],
    'pack50'  => ['coins' => 50,  'price' => 10, 'tag' => 'Most popular'],
    'pack120' => ['coins' => 120, 'price' => 20, 'tag' => 'Best value'],
];

// ── Support: every message is mailed to the founder's personal inbox ───────
define('SUPPORT_INBOX', 'you@yourpersonalemail.com'); // ← PUT YOUR EMAIL HERE
define('SUPPORT_FROM',  'support@minimooch.com');

// ── App URL: used in confirmation & payment links ──────────────────────────
define('APP_URL', 'https://minimooch.com'); // no trailing slash

// ── SMTP — real email delivery (confirmation links, notifications) ─────────
define('SMTP_HOST', 'smtp.gmail.com'); // e.g. smtp.gmail.com / smtp.mailgun.org
define('SMTP_PORT', 587);              // 587 = STARTTLS, 465 = implicit TLS
define('SMTP_USER', 'you@gmail.com');  // leave empty for a local relay without AUTH
define('SMTP_PASS', 'CHANGE_ME_APP_PASSWORD');
define('SMTP_FROM_NAME', 'MiniMooch');

// ── Payments — Stripe Checkout + PayPal Orders v2 ──────────────────────────
define('STRIPE_SECRET_KEY', '');        // sk_live_... or sk_test_...
define('STRIPE_WEBHOOK_SECRET', '');    // whsec_... from the webhook settings
define('STRIPE_API', 'https://api.stripe.com');
define('PAYPAL_CLIENT_ID', '');         // from developer.paypal.com
define('PAYPAL_CLIENT_SECRET', '');
define('PAYPAL_API', 'https://api-m.sandbox.paypal.com'); // live: https://api-m.paypal.com

// ── Sessions / tokens ──────────────────────────────────────────────────────
define('TOKEN_SECRET', 'CHANGE_ME_RANDOM_SECRET_64_CHARS_MINIMUM_12345678');

// ── CORS: allow the front-end origin(s) ────────────────────────────────────
$ALLOWED_ORIGINS = [
    'http://localhost:3000',
    'https://minimooch.com',           // your production domain on AWS
    'https://www.minimooch.com',
];
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if (in_array($origin, $ALLOWED_ORIGINS, true)) {
    header("Access-Control-Allow-Origin: $origin");
    header('Access-Control-Allow-Credentials: true');
    header('Vary: Origin');
}
header('Access-Control-Allow-Headers: Content-Type, Authorization');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Content-Type: application/json; charset=utf-8');

if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') {
    http_response_code(204);
    exit;
}

/** Shared PDO connection */
function db(): PDO
{
    static $pdo = null;
    if ($pdo === null) {
        $dsn = 'mysql:host=' . DB_HOST . ';port=' . DB_PORT . ';dbname=' . DB_NAME . ';charset=utf8mb4';
        $pdo = new PDO($dsn, DB_USER, DB_PASS, [
            PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES   => false,
        ]);
    }
    return $pdo;
}

/** Read the JSON request body */
function read_body(): array
{
    $raw = file_get_contents('php://input');
    $data = json_decode($raw ?: '[]', true);
    return is_array($data) ? $data : [];
}

/** Success response */
function ok(array $data = []): never
{
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}

/** Error response */
function fail(string $message, int $status = 400): never
{
    http_response_code($status);
    echo json_encode(['error' => $message], JSON_UNESCAPED_UNICODE);
    exit;
}

/** Create a session token for a user id */
function sign_token(int $userId): string
{
    $sig = substr(hash_hmac('sha256', (string) $userId, TOKEN_SECRET), 0, 32);
    return $userId . '.' . $sig;
}

/** Validate the Authorization: Bearer header and return the user row */
function auth_user(): array
{
    $header = $_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '';
    if (!preg_match('/Bearer\s+(\S+)/i', $header, $m)) {
        fail('Not logged in.', 401);
    }
    $parts = explode('.', $m[1], 2);
    if (count($parts) !== 2) {
        fail('Session expired — please log in again.', 401);
    }
    [$userId, $sig] = $parts;
    $expected = substr(hash_hmac('sha256', $userId, TOKEN_SECRET), 0, 32);
    if (!hash_equals($expected, $sig)) {
        fail('Session expired — please log in again.', 401);
    }
    $stmt = db()->prepare('SELECT id, name, email, password, provider, city, balance, created_at FROM users WHERE id = ?');
    $stmt->execute([(int) $userId]);
    $user = $stmt->fetch();
    if (!$user) {
        fail('Account not found.', 401);
    }
    return $user;
}

/** Insert a notification for a user */
function notify(int $userId, string $title, string $body, string $kind): void
{
    $stmt = db()->prepare('INSERT INTO notifications (user_id, title, body, kind) VALUES (?, ?, ?, ?)');
    $stmt->execute([$userId, $title, $body, $kind]);
}

/** Insert a wallet transaction row */
function log_transaction(int $userId, int $amount, string $type, ?string $note = null, ?string $counterparty = null): void
{
    $stmt = db()->prepare('INSERT INTO transactions (user_id, amount, type, note, counterparty) VALUES (?, ?, ?, ?, ?)');
    $stmt->execute([$userId, $amount, $type, $note, $counterparty]);
}

/** Public user payload */
function public_user(array $u): array
{
    return [
        'id'        => (int) $u['id'],
        'name'      => $u['name'],
        'email'     => $u['email'],
        'city'      => $u['city'],
        'balance'   => (int) $u['balance'],
        'provider'  => $u['provider'],
        'emailVerified' => (bool) ($u['email_verified'] ?? 1),
        'createdAt' => $u['created_at'],
    ];
}

/** ── Real SMTP email delivery (AUTH LOGIN + STARTTLS/TLS) ───────────────
 *  Replaces PHP's mail() so confirmation links actually reach Gmail etc. */
function mail_send(string $to, string $subject, string $html): bool
{
    if (!SMTP_HOST) {
        error_log("[mail:dev-only] to=$to subject=\"$subject\"");
        return true;
    }
    $host = ($SMTP_HOST = SMTP_HOST);
    $port = (int) SMTP_PORT;
    $transport = $port === 465 ? 'ssl://' . $host : $host;
    $socket = @stream_socket_client("tcp://$transport:$port", $errno, $errstr, 15);
    if (!$socket) {
        error_log("SMTP connect failed: $errstr");
        return false;
    }
    stream_set_timeout($socket, 15);

    $read = function () use ($socket): string {
        $data = '';
        while (($line = fgets($socket, 515)) !== false) {
            $data .= $line;
            if (isset($line[3]) && $line[3] === ' ') break; // "250 " = last line
        }
        return $data;
    };
    $cmd = function (string $c, string $expect = '250') use ($socket, $read): string {
        fwrite($socket, $c . "\r\n");
        $r = $read();
        if (strpos($r, $expect) !== 0) {
            error_log("SMTP unexpected reply to '$c': $r");
        }
        return $r;
    };

    $read(); // 220 banner
    $ehloHost = $_SERVER['HTTP_HOST'] ?? parse_url(APP_URL, PHP_URL_HOST) ?: 'localhost';
    $ehlo = $cmd("EHLO $ehloHost", '250');
    if ($port !== 465 && strpos($ehlo, 'STARTTLS') !== false) {
        $cmd('STARTTLS', '220');
        stream_socket_enable_crypto($socket, true, STREAM_CRYPTO_METHOD_TLS_CLIENT);
        $cmd("EHLO $ehloHost", '250');
    }
    if (SMTP_USER !== '') {
        $cmd('AUTH LOGIN', '334');
        $cmd(base64_encode(SMTP_USER), '334');
        $cmd(base64_encode(SMTP_PASS), '235');
    }
    $cmd('MAIL FROM:<' . SUPPORT_FROM . '>', '250');
    $cmd('RCPT TO:<' . $to . '>', '250');
    $cmd('DATA', '354');

    $headers = 'From: ' . SMTP_FROM_NAME . ' <' . SUPPORT_FROM . ">\r\n"
             . "To: <" . $to . ">\r\n"
             . 'Subject: =?UTF-8?B?' . base64_encode($subject) . "?=\r\n"
             . 'Date: ' . date('r') . "\r\n"
             . "MIME-Version: 1.0\r\n"
             . "Content-Type: text/html; charset=UTF-8\r\n"
             . "Content-Transfer-Encoding: base64\r\n\r\n";
    $body = chunk_split(base64_encode($html), 76, "\r\n");
    // dot-stuffing so a lone "." line cannot end DATA early
    $body = preg_replace('/^\./m', '..', $body);
    fwrite($socket, $headers . $body);
    $cmd('.', '250');
    $cmd('QUIT', '221');
    fclose($socket);
    return true;
}

/** ── Payments helpers (REST via cURL, no SDK) ──────────────────────────── */
function payments_configured(): bool
{
    return STRIPE_SECRET_KEY !== '' || (PAYPAL_CLIENT_ID !== '' && PAYPAL_CLIENT_SECRET !== '');
}

function stripe_checkout_url(array $pack, int $paymentId): string
{
    if (STRIPE_SECRET_KEY === '') throw new Exception('Stripe is not configured (STRIPE_SECRET_KEY empty).');
    $fields = [
        'mode' => 'payment',
        'success_url' => APP_URL . '/pay/return?payment=' . $paymentId . '&method=stripe&session_id={CHECKOUT_SESSION_ID}',
        'cancel_url'  => APP_URL . '/pay/return?payment=' . $paymentId . '&method=stripe&cancelled=1',
        'client_reference_id' => (string) $paymentId,
        'line_items[0][quantity]' => '1',
        'line_items[0][price_data][currency]' => 'usd',
        'line_items[0][price_data][unit_amount]' => (string) ($pack['price'] * 100),
        'line_items[0][price_data][product_data][name]' => 'MiniMooch — ' . $pack['coins'] . ' Moochies',
        'metadata[paymentId]' => (string) $paymentId,
    ];
    $ch = curl_init(STRIPE_API . '/v1/checkout/sessions');
    curl_setopt_array($ch, [
        CURLOPT_POST => true,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_USERPWD => STRIPE_SECRET_KEY . ':',
        CURLOPT_POSTFIELDS => http_build_query($fields),
        CURLOPT_TIMEOUT => 20,
    ]);
    $res = json_decode((string) curl_exec($ch), true);
    $code = curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
    curl_close($ch);
    if ($code >= 300 || empty($res['url'])) {
        throw new Exception($res['error']['message'] ?? 'Stripe session could not be created.');
    }
    return $res['url'];
}

function stripe_session_paid(string $sessionId): bool
{
    $ch = curl_init(STRIPE_API . '/v1/checkout/sessions/' . urlencode($sessionId));
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_USERPWD => STRIPE_SECRET_KEY . ':',
        CURLOPT_TIMEOUT => 20,
    ]);
    $res = json_decode((string) curl_exec($ch), true);
    curl_close($ch);
    return ($res['payment_status'] ?? '') === 'paid' && ($res['status'] ?? '') === 'complete';
}

function paypal_token(): string
{
    if (PAYPAL_CLIENT_ID === '' || PAYPAL_CLIENT_SECRET === '') {
        throw new Exception('PayPal is not configured (client id/secret empty).');
    }
    $ch = curl_init(PAYPAL_API . '/v1/oauth2/token');
    curl_setopt_array($ch, [
        CURLOPT_POST => true,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_USERPWD => PAYPAL_CLIENT_ID . ':' . PAYPAL_CLIENT_SECRET,
        CURLOPT_POSTFIELDS => 'grant_type=client_credentials',
        CURLOPT_TIMEOUT => 20,
    ]);
    $res = json_decode((string) curl_exec($ch), true);
    curl_close($ch);
    if (empty($res['access_token'])) throw new Exception('PayPal authentication failed.');
    return $res['access_token'];
}

function paypal_order_url(array $pack, int $paymentId): array
{
    $token = paypal_token();
    $payload = [
        'intent' => 'CAPTURE',
        'purchase_units' => [[
            'custom_id' => (string) $paymentId,
            'description' => 'MiniMooch — ' . $pack['coins'] . ' Moochies',
            'amount' => ['currency_code' => 'USD', 'value' => number_format((float) $pack['price'], 2, '.', '')],
        ]],
        'application_context' => [
            'brand_name' => 'MiniMooch',
            'user_action' => 'PAY_NOW',
            'return_url' => APP_URL . '/pay/return?payment=' . $paymentId . '&method=paypal&order_id={token}',
            'cancel_url' => APP_URL . '/pay/return?payment=' . $paymentId . '&method=paypal&cancelled=1',
        ],
    ];
    $ch = curl_init(PAYPAL_API . '/v2/checkout/orders');
    curl_setopt_array($ch, [
        CURLOPT_POST => true,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_HTTPHEADER => ['Authorization: Bearer ' . $token, 'Content-Type: application/json'],
        CURLOPT_POSTFIELDS => json_encode($payload),
        CURLOPT_TIMEOUT => 20,
    ]);
    $res = json_decode((string) curl_exec($ch), true);
    $code = curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
    curl_close($ch);
    $approve = null;
    foreach (($res['links'] ?? []) as $l) {
        if (($l['rel'] ?? '') === 'approve') $approve = $l['href'];
    }
    if ($code >= 300 || empty($res['id']) || !$approve) {
        throw new Exception($res['message'] ?? 'PayPal order could not be created.');
    }
    return ['url' => $approve, 'orderId' => $res['id']];
}

function paypal_capture(string $orderId): bool
{
    $token = paypal_token();
    $ch = curl_init(PAYPAL_API . '/v2/checkout/orders/' . urlencode($orderId) . '/capture');
    curl_setopt_array($ch, [
        CURLOPT_POST => true,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_HTTPHEADER => ['Authorization: Bearer ' . $token, 'Content-Type: application/json'],
        CURLOPT_POSTFIELDS => '{}',
        CURLOPT_TIMEOUT => 20,
    ]);
    $res = json_decode((string) curl_exec($ch), true);
    curl_close($ch);
    return ($res['status'] ?? '') === 'COMPLETED';
}

/** Credit Moochies for a paid payment exactly once (confirm + webhook) */
function credit_payment_if_paid(int $paymentId): array
{
    $stmt = db()->prepare('SELECT * FROM payments WHERE id = ?');
    $stmt->execute([$paymentId]);
    $p = $stmt->fetch();
    if (!$p || $p['status'] !== 'paid' || (int) $p['credited'] === 1) {
        return ['credited' => false, 'balance' => null];
    }
    $pdo = db();
    $pdo->beginTransaction();
    try {
        $stmt = $pdo->prepare('UPDATE users SET balance = balance + ? WHERE id = ?');
        $stmt->execute([(int) $p['coins'], (int) $p['user_id']]);
        log_transaction((int) $p['user_id'], (int) $p['coins'], 'purchase',
            $p['coins'] . ' Moochies ($' . number_format($p['amount'] / 100, 2) . ') paid with ' . ucfirst($p['method']),
            ucfirst($p['method']));
        $stmt = $pdo->prepare('UPDATE payments SET credited = 1 WHERE id = ?');
        $stmt->execute([$paymentId]);
        $pdo->commit();
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        throw $e;
    }
    $label = $p['method'] === 'paypal' ? 'PayPal' : 'Stripe';
    notify((int) $p['user_id'], 'Your balance was updated',
        'Payment of $' . number_format($p['amount'] / 100, 2) . ' with ' . $label . ' succeeded — ' . $p['coins'] . ' Moochies were added to your wallet.',
        'purchase');
    $stmt = db()->prepare('SELECT balance FROM users WHERE id = ?');
    $stmt->execute([(int) $p['user_id']]);
    return ['credited' => true, 'balance' => (int) $stmt->fetchColumn()];
}

/** Confirmation-email HTML */
function verify_email_html(string $name, string $url): string
{
    return '<div style="font-family:Arial,Helvetica,sans-serif;max-width:520px;margin:0 auto;background:#f6f7fb;padding:28px">'
        . '<div style="background:#0f2e52;border-radius:16px;padding:28px;color:#fff;text-align:center">'
        . '<h1 style="margin:0;font-size:22px">Confirm your MiniMooch account</h1>'
        . '<p style="color:#9fc3e8;font-size:14px;margin-top:8px">One click and your wallet with 20 welcome Moochies opens.</p></div>'
        . '<div style="background:#fff;border-radius:16px;padding:28px;margin-top:12px">'
        . '<p style="font-size:15px;color:#123">Salam ' . htmlspecialchars($name) . '!</p>'
        . '<p style="font-size:14px;color:#456;line-height:1.6">Please confirm your email address to activate your MiniMooch account. The confirmation link is valid for <b>24 hours</b>.</p>'
        . '<p style="text-align:center;margin:24px 0"><a href="' . $url . '" style="background:#2f6fb2;color:#fff;text-decoration:none;padding:12px 28px;border-radius:12px;font-weight:bold;display:inline-block">Confirm my account</a></p>'
        . '<p style="font-size:12px;color:#888;word-break:break-all">If the button does not work, copy this link:<br/>' . $url . '</p>'
        . '<p style="font-size:12px;color:#888">Be fair. Be kind. Be moochy. — MiniMooch</p></div></div>';
}

/** Create (or refresh) the one-time verification token and email it */
function send_verification_email(array $user): string
{
    $token = bin2hex(random_bytes(24));
    $stmt = db()->prepare('UPDATE users SET verify_token = ?, email_verified = 0 WHERE id = ?');
    $stmt->execute([$token, (int) $user['id']]);
    $url = APP_URL . '/verify?token=' . $token; // SPA page → calls auth.php?action=verify
    mail_send($user['email'], 'Confirm your MiniMooch account — 20 welcome Moochies await', verify_email_html($user['name'], $url));
    return $token;
}
