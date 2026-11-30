<?php
/**
 * GET  /api/me.php  — full account overview (user, listings, transactions,
 *                     notifications, badges, level) for the profile page.
 * POST /api/me.php  — mark notifications read {ids?: []} (all when empty)
 */
require __DIR__ . '/config.php';

$me = auth_user();
$pdo = db();

if (($_SERVER['REQUEST_METHOD'] ?? '') === 'POST') {
    $body = read_body();
    $ids = $body['ids'] ?? null;
    if (is_array($ids) && $ids) {
        $placeholders = implode(',', array_fill(0, count($ids), '?'));
        $stmt = $pdo->prepare("UPDATE notifications SET is_read = 1 WHERE user_id = ? AND id IN ($placeholders)");
        $stmt->execute(array_merge([$me['id']], $ids));
    } else {
        $stmt = $pdo->prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?');
        $stmt->execute([$me['id']]);
    }
    ok(['ok' => true]);
}

// Listings
$stmt = $pdo->prepare('SELECT id, title, category, condition_v, location, price, status, created_at FROM listings WHERE user_id = ? ORDER BY created_at DESC');
$stmt->execute([$me['id']]);
$listings = array_map(function ($l) {
    return [
        'id' => (int) $l['id'], 'title' => $l['title'], 'category' => $l['category'],
        'condition' => $l['condition_v'], 'location' => $l['location'],
        'price' => (int) $l['price'], 'status' => $l['status'], 'createdAt' => $l['created_at'],
    ];
}, $stmt->fetchAll());

// Transactions (last 30)
$stmt = $pdo->prepare('SELECT id, amount, type, note, counterparty, created_at FROM transactions WHERE user_id = ? ORDER BY created_at DESC LIMIT 30');
$stmt->execute([$me['id']]);
$transactions = array_map(function ($t) {
    return [
        'id' => (int) $t['id'], 'amount' => (int) $t['amount'], 'type' => $t['type'],
        'note' => $t['note'], 'counterparty' => $t['counterparty'], 'createdAt' => $t['created_at'],
    ];
}, $stmt->fetchAll());

// Notifications (last 30)
$stmt = $pdo->prepare('SELECT id, title, body, kind, is_read, created_at FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 30');
$stmt->execute([$me['id']]);
$notifications = array_map(function ($n) {
    return [
        'id' => (int) $n['id'], 'title' => $n['title'], 'body' => $n['body'],
        'kind' => $n['kind'], 'read' => (bool) $n['is_read'], 'createdAt' => $n['created_at'],
    ];
}, $stmt->fetchAll());

// Stats
$stmt = $pdo->prepare('SELECT COUNT(*) AS c FROM transactions WHERE user_id = ?');
$stmt->execute([$me['id']]);
$txns = (int) $stmt->fetchColumn();
$claimsMade   = 0; $transfersIn = 0;
$stmt = $pdo->prepare("SELECT type, COUNT(*) AS c FROM transactions WHERE user_id = ? GROUP BY type");
$stmt->execute([$me['id']]);
foreach ($stmt->fetchAll() as $row) {
    if ($row['type'] === 'claim')        $claimsMade   = (int) $row['c'];
    if ($row['type'] === 'transfer_in')  $transfersIn  = (int) $row['c'];
}

// Badge rules (Badge System Plan, demo-scale thresholds)
$earned = [];
if ($claimsMade >= 1)             $earned[] = 'First Moochie';
if (count($listings) >= 1)        $earned[] = 'Early Bird';
if ($claimsMade >= 20)            $earned[] = 'Eco Hero';
if ($transfersIn >= 5)            $earned[] = 'Community Star';
if ($claimsMade + $transfersIn >= 3) $earned[] = 'Trusted Moocher';
if ($claimsMade >= 10)            $earned[] = 'Super Swapper';
if (count($listings) >= 20)       $earned[] = 'Top Lister';
$categories = [];
$stmt = $pdo->prepare('SELECT DISTINCT category FROM listings WHERE user_id = ?');
$stmt->execute([$me['id']]);
$categories = $stmt->fetchAll(PDO::FETCH_COLUMN);
if (count($categories) >= 3)      $earned[] = 'Category Collector';
foreach ($listings as $l) { if ($l['price'] === 0) { $earned[] = 'Helper'; break; } }

// Levels
$levels = [['New Moocher', 0], ['Rising Parent', 3], ['Super Swapper', 10], ['Mega Moocher', 25]];
$levelIdx = 0;
for ($i = 0; $i < count($levels); $i++) if ($txns >= $levels[$i][1]) $levelIdx = $i;
$next = $levels[min($levelIdx + 1, count($levels) - 1)];
$prevMin = $levels[$levelIdx][1];
$progress = $next[1] === $prevMin ? 100 : min(100, (int) round((($txns - $prevMin) / ($next[1] - $prevMin)) * 100));

ok([
    'user'         => public_user($me),
    'listings'     => $listings,
    'transactions' => $transactions,
    'notifications'=> $notifications,
    'unread'       => count(array_filter($notifications, fn($n) => !$n['read'])),
    'stats'        => ['txns' => $txns, 'listingsCount' => count($listings), 'claimsMade' => $claimsMade, 'transfersIn' => $transfersIn],
    'badges'       => $earned,
    'level'        => [
        'name'     => $levels[$levelIdx][0],
        'next'     => $next[0],
        'toNext'   => max(0, $next[1] - $txns),
        'progress' => $progress,
    ],
]);
