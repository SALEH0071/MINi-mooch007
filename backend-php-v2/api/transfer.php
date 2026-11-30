<?php
/**
 * POST /api/transfer.php   {toEmail, amount, note?, theme?}
 *
 * Send Moochies from one wallet to another — the "genius" peer-to-peer gift.
 * The balance check and BOTH updates run inside a MySQL transaction with
 * SELECT ... FOR UPDATE row locks, so Moochies can never be duplicated,
 * destroyed or go negative, even under concurrent requests.
 */
require __DIR__ . '/config.php';

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    fail('POST only.', 405);
}

$me = auth_user();
$body = read_body();

$amount  = (int) ($body['amount'] ?? 0);
$toEmail = strtolower(trim((string) ($body['toEmail'] ?? '')));
$note    = mb_substr(trim((string) ($body['note'] ?? '')), 0, 140);

if ($amount < 1)            fail('Enter an amount of at least 1 Moochie.');
if ($toEmail === '')        fail('Choose who receives the Moochies.');
if ($toEmail === strtolower($me['email'])) fail('You cannot send Moochies to yourself.');

$pdo = db();
$stmt = $pdo->prepare('SELECT id, name, email FROM users WHERE email = ?');
$stmt->execute([$toEmail]);
$receiver = $stmt->fetch();
if (!$receiver) {
    fail('No MiniMooch account found with that email yet.');
}

$pdo->beginTransaction();
try {
    // Lock both rows in a deterministic order to avoid deadlocks
    $firstId  = min((int) $me['id'], (int) $receiver['id']);
    $secondId = max((int) $me['id'], (int) $receiver['id']);
    $lock = $pdo->prepare('SELECT id, balance FROM users WHERE id IN (?, ?) ORDER BY id FOR UPDATE');
    $lock->execute([$firstId, $secondId]);
    $rows = [];
    foreach ($lock->fetchAll() as $row) {
        $rows[(int) $row['id']] = (int) $row['balance'];
    }

    $senderBalance = $rows[(int) $me['id']] ?? (int) $me['balance'];
    if ($senderBalance < $amount) {
        $pdo->rollBack();
        fail('Not enough Moochies in your wallet — you can buy a pack from your wallet page.');
    }

    $dec = $pdo->prepare('UPDATE users SET balance = balance - ? WHERE id = ?');
    $dec->execute([$amount, $me['id']]);
    $inc = $pdo->prepare('UPDATE users SET balance = balance + ? WHERE id = ?');
    $inc->execute([$amount, $receiver['id']]);

    log_transaction((int) $me['id'], -$amount, 'transfer_out', $note ?: null, $receiver['name']);
    log_transaction((int) $receiver['id'], $amount, 'transfer_in', $note ?: null, $me['name']);
    $pdo->commit();
} catch (Throwable $e) {
    if ($pdo->inTransaction()) $pdo->rollBack();
    fail('Transfer failed. Please try again.', 500);
}

notify((int) $me['id'], 'Moochies sent', 'You sent ' . $amount . ' Moochies to ' . $receiver['name'] . ($note !== '' ? ' — "' . $note . '"' : '') . '.', 'transfer');
notify((int) $receiver['id'], 'You received Moochies!', $me['name'] . ' sent you ' . $amount . ' Moochies' . ($note !== '' ? ' — "' . $note . '"' : '') . '.', 'transfer');

// Email both sides (MVP notification rule)
mail_send($me['email'], 'Moochies sent', '<div style="font-family:Arial,Helvetica,sans-serif">' . 'You sent ' . $amount . ' Moochies to ' . $receiver['name'] . '.' . '</div>');
mail_send($receiver['email'], 'You received Moochies!', '<div style="font-family:Arial,Helvetica,sans-serif">' . $me['name'] . ' sent you ' . $amount . ' Moochies. Open MiniMooch to spend them!' . '</div>');

ok([
    'balance'  => $senderBalance - $amount,
    'receiver' => $receiver['name'],
    'amount'   => $amount,
]);
