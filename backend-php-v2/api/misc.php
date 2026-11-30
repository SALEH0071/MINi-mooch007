<?php
/**
 * GET  /api/community.php — directory of parents for the Send Moochies picker
 * POST /api/listings.php  — publish an item (+2 Moochies bonus + email)
 * POST /api/claim.php     — claim an item (Moochies move to the owner)
 * POST /api/support.php   — support message mailed to the founder's inbox
 *
 * One small file keeps shared hosting setups simple. All endpoints check
 * the session token where needed.
 */
require __DIR__ . '/config.php';

$endpoint = $_GET['endpoint'] ?? 'community';

// ── GET /api/misc.php?endpoint=community ────────────────────────────────────
if ($endpoint === 'community') {
    $me = auth_user();
    $stmt = db()->prepare('SELECT id, name, email, city FROM users WHERE id <> ? ORDER BY name ASC LIMIT 50');
    $stmt->execute([$me['id']]);
    ok(['users' => array_map(function ($u) {
        return ['id' => (int) $u['id'], 'name' => $u['name'], 'email' => $u['email'], 'city' => $u['city']];
    }, $stmt->fetchAll())]);
}

// ── GET /api/misc.php?endpoint=listings&take=24  — public swap feed ─────────
if ($endpoint === 'listings' && $_SERVER['REQUEST_METHOD'] === 'GET') {
    $take = min(max((int) ($_GET['take'] ?? 24), 1), 48);
    $stmt = db()->prepare(
        'SELECT l.id, l.title, l.category, l.condition_v, l.location, l.price, l.photo, l.created_at,
                u.id AS owner_id, u.name AS owner_name, u.city AS owner_city
         FROM listings l JOIN users u ON u.id = l.user_id
         WHERE l.status = "available"
         ORDER BY l.created_at DESC
         LIMIT ' . $take
    );
    $stmt->execute();
    $listings = [];
    foreach ($stmt->fetchAll() as $r) {
        $listings[] = [
            'id'         => (int) $r['id'],
            'title'      => $r['title'],
            'category'   => $r['category'],
            'condition'  => $r['condition_v'],
            'location'   => $r['location'],
            'price'      => (int) $r['price'],
            'photo'      => $r['photo'],
            'createdAt'  => $r['created_at'],
            'ownerId'    => (int) $r['owner_id'],
            'ownerName'  => $r['owner_name'],
            'ownerCity'  => $r['owner_city'],
        ];
    }
    ok(['listings' => $listings]);
}

// ── POST /api/misc.php?endpoint=listings ────────────────────────────────────
if ($endpoint === 'listings') {
    $me = auth_user();
    $body = read_body();

    $title     = trim((string) ($body['title'] ?? ''));
    $category  = trim((string) ($body['category'] ?? ''));
    $condition = in_array(($body['condition'] ?? ''), ['New', 'Gently used', 'Worn'], true)
        ? $body['condition'] : 'Gently used';
    $location  = trim((string) ($body['location'] ?? '')) ?: $me['city'];
    $price     = (int) ($body['price'] ?? 0);

    if (mb_strlen($title) < 3)  fail('Give your item a short title.');
    if ($category === '')       fail('Pick a category.');
    if ($price < 0 || $price > MAX_LISTING_PRICE) fail('Set a Moochie value between 0 and ' . MAX_LISTING_PRICE . '.');

    $pdo = db();
    $pdo->beginTransaction();
    try {
        $photo = null;
        if (!empty($body['photo']) && is_string($body['photo'])) {
            $p = $body['photo'];
            // accept data:image URLs (user uploads, ≤ ~1.2 MB) or /items/*.jpg paths
            if (strpos($p, 'data:image/') === 0 && strlen($p) <= 1600000) $photo = $p;
            elseif (strpos($p, '/items/') === 0) $photo = substr($p, 0, 120);
        }
        $stmt = $pdo->prepare('INSERT INTO listings (user_id, title, category, condition_v, location, price, photo) VALUES (?, ?, ?, ?, ?, ?, ?)');
        $stmt->execute([$me['id'], $title, $category, $condition, $location, $price, $photo]);
        log_transaction((int) $me['id'], LISTING_BONUS, 'listing_bonus', 'Listing bonus for "' . $title . '"', 'MiniMooch');
        $pdo->prepare('UPDATE users SET balance = balance + ? WHERE id = ?')->execute([LISTING_BONUS, $me['id']]);
        $pdo->commit();
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        fail('Could not publish the listing.', 500);
    }

    notify((int) $me['id'], 'Your item is live', '"' . $title . '" is now visible to parents in ' . $location . ' — you earned +' . LISTING_BONUS . ' Moochies.', 'listing');
    mail_send($me['email'], 'Your item is live', '<div style="font-family:Arial,Helvetica,sans-serif">' . '"' . $title . '" is now live on MiniMooch — you earned +' . LISTING_BONUS . ' Moochies.' . '</div>');

    $listingId = (int) $pdo->lastInsertId();
    $stmt = $pdo->prepare('SELECT id, title, category, condition_v, location, price, photo, status, created_at FROM listings WHERE id = ?');
    $stmt->execute([$listingId]);
    $l = $stmt->fetch();
    $listing = $l ? [
        'id'         => (int) $l['id'],
        'title'      => $l['title'],
        'category'   => $l['category'],
        'condition'  => $l['condition_v'],
        'location'   => $l['location'],
        'price'      => (int) $l['price'],
        'photo'      => $l['photo'],
        'status'     => $l['status'],
        'createdAt'  => $l['created_at'],
    ] : null;
    $stmt = $pdo->prepare('SELECT balance FROM users WHERE id = ?');
    $stmt->execute([$me['id']]);
    ok(['listing' => $listing, 'balance' => (int) $stmt->fetchColumn(), 'bonus' => LISTING_BONUS]);
}

// ── POST /api/misc.php?endpoint=claim ───────────────────────────────────────
if ($endpoint === 'claim') {
    $me = auth_user();
    $body = read_body();

    $title     = trim((string) ($body['title'] ?? ''));
    $price     = (int) ($body['price'] ?? 0);
    $ownerName = trim((string) ($body['ownerName'] ?? 'the owner'));
    $ownerEmail= strtolower(trim((string) ($body['ownerEmail'] ?? '')));
    $itemId    = (int) ($body['itemId'] ?? 0);

    if ($title === '') fail('Missing item.');
    if ($price < 0)    fail('Invalid item price.');

    $owner = null;
    if ($ownerEmail !== '') {
        $stmt = db()->prepare('SELECT id, name, email FROM users WHERE email = ?');
        $stmt->execute([$ownerEmail]);
        $owner = $stmt->fetch() ?: null;
    }

    $pdo = db();
    $pdo->beginTransaction();
    try {
        $lock = $pdo->prepare('SELECT id, balance FROM users WHERE id = ? FOR UPDATE');
        $lock->execute([$me['id']]);
        $row = $lock->fetch();
        if ((int) $row['balance'] < $price) {
            $pdo->rollBack();
            fail('You need ' . $price . ' Moochies for this item — buy a pack from your wallet or ask a friend to send you some.');
        }

        $pdo->prepare('UPDATE users SET balance = balance - ? WHERE id = ?')->execute([$price, $me['id']]);
        log_transaction((int) $me['id'], -$price, 'claim', 'Claimed "' . $title . '"', $owner ? $owner['name'] : $ownerName);

        if ($owner && (int) $owner['id'] !== (int) $me['id']) {
            $pdo->prepare('UPDATE users SET balance = balance + ? WHERE id = ?')->execute([$price, $owner['id']]);
            log_transaction((int) $owner['id'], $price, 'transfer_in', 'Your item "' . $title . '" was claimed', $me['name']);

            if ($itemId > 0) {
                $stmt = $pdo->prepare('INSERT INTO claims (item_id, owner_id, claimer_id, moochies, status) VALUES (?, ?, ?, ?, ?)');
                $stmt->execute([$itemId, $owner['id'], $me['id'], $price, 'requested']);
            }
        }
        $pdo->commit();
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        fail('Claim failed. Please try again.', 500);
    }

    notify((int) $me['id'], 'Item claimed', '"' . $title . '" is reserved for you. Arrange the hand-to-hand exchange with ' . ($owner ? $owner['name'] : $ownerName) . '.', 'claim');
    if ($owner) {
        notify((int) $owner['id'], 'Your item was claimed', $me['name'] . ' claimed "' . $title . '" for ' . $price . ' Moochies — they will contact you for the exchange.', 'claim');
        mail_send($owner['email'], 'Your item was claimed on MiniMooch', '<div style="font-family:Arial,Helvetica,sans-serif">' . $me['name'] . ' claimed "' . $title . '". They will contact you to arrange the exchange.' . '</div>');
    }
    mail_send($me['email'], 'Item claimed — MiniMooch', '<div style="font-family:Arial,Helvetica,sans-serif">' . '"' . $title . '" is reserved for you. Contact ' . ($owner ? $owner['name'] : $ownerName) . ' to arrange the exchange.' . '</div>');

    $stmt = $pdo->prepare('SELECT balance FROM users WHERE id = ?');
    $stmt->execute([$me['id']]);
    ok([
        'balance'       => (int) $stmt->fetchColumn(),
        'ownerNotified' => (bool) $owner,
        'ownerName'     => $owner ? $owner['name'] : $ownerName,
    ]);
}

// ── GET  /api/misc.php?endpoint=messages&threads=1  — list conversations ───
// ── GET  /api/misc.php?endpoint=messages&with=ID     — one conversation ────
// ── POST /api/misc.php?endpoint=messages             — send text/voice/photo
if ($endpoint === 'messages') {
    $me = auth_user();
    $pdo = db();

    // Friendly canned replies from the seeded demo parents (demo mode)
    $DEMO_EMAILS = ['amina@minimooch.dev','youssef@minimooch.dev','fatima@minimooch.dev','omar@minimooch.dev','khadija@minimooch.dev','mehdi@minimooch.dev'];
    $DEMO_REPLIES = [
        "Salam! Yes, the item is still available 😊 When would you like to pick it up?",
        "Hi! Thanks for your message — my little one outgrew it, it's in great shape!",
        'Hello! We can meet this weekend if that works for you?',
        "Ahlan! Sure — I can also send you a photo of it if you want.",
        "Hi there! It's yours if you'd like it. I'm near the center, easy to reach.",
        "Salam! I saw your request — I'll keep it aside for you. Let's chat here to arrange the handover!",
    ];

    if ($_SERVER['REQUEST_METHOD'] === 'GET' && isset($_GET['threads'])) {
        $stmt = $pdo->prepare(
            'SELECT m.*, CASE WHEN m.from_id = ? THEN m.to_id ELSE m.from_id END AS partner_id
             FROM messages m
             WHERE m.from_id = ? OR m.to_id = ?
             ORDER BY m.created_at DESC'
        );
        $stmt->execute([$me['id'], $me['id'], $me['id']]);
        $rows = $stmt->fetchAll();
        $threads = [];
        $seen = [];
        foreach ($rows as $r) {
            $pid = (int) $r['partner_id'];
            if (!isset($seen[$pid])) {
                $seen[$pid] = ['unread' => 0, 'last' => null];
            }
            if ((int) $r['to_id'] === (int) $me['id'] && !(int) $r['is_read']) $seen[$pid]['unread']++;
            if ($seen[$pid]['last'] === null) $seen[$pid]['last'] = $r;
        }
        foreach ($seen as $pid => $v) {
            $stmt2 = $pdo->prepare('SELECT id, name, city FROM users WHERE id = ?');
            $stmt2->execute([$pid]);
            $p = $stmt2->fetch();
            if (!$p) continue;
            $last = $v['last'];
            $threads[] = [
                'userId' => $pid,
                'name' => $p['name'],
                'city' => $p['city'],
                'lastKind' => $last['kind'],
                'lastText' => $last['kind'] === 'text' ? $last['text'] : ($last['kind'] === 'voice' ? 'Voice message' : 'Photo'),
                'lastFromMe' => (int) $last['from_id'] === (int) $me['id'],
                'lastAt' => $last['created_at'],
                'unread' => $v['unread'],
            ];
        }
        usort($threads, fn($a, $b) => strcmp($b['lastAt'], $a['lastAt']));
        ok(['threads' => $threads]);
    }

    if ($_SERVER['REQUEST_METHOD'] === 'GET' && isset($_GET['with'])) {
        $with = (int) $_GET['with'];
        $stmt = $pdo->prepare('SELECT id, name, city, email FROM users WHERE id = ?');
        $stmt->execute([$with]);
        $other = $stmt->fetch();
        if (!$other) fail('Parent not found.', 404);

        // demo parents reply on their own a moment later
        if (in_array(strtolower($other['email']), $DEMO_EMAILS, true)) {
            $stmt = $pdo->prepare('SELECT id, created_at FROM messages WHERE from_id = ? AND to_id = ? ORDER BY created_at DESC LIMIT 1');
            $stmt->execute([$me['id'], $with]);
            $last = $stmt->fetch();
            if ($last) {
                $stmt = $pdo->prepare('SELECT id FROM messages WHERE from_id = ? AND to_id = ? AND created_at > ? LIMIT 1');
                $stmt->execute([$with, $me['id'], $last['created_at']]);
                $replied = (bool) $stmt->fetch();
                $age = time() - strtotime($last['created_at']); // UTC-based schema
                if (!$replied && $age > 1) {
                    $stmt = $pdo->prepare('INSERT INTO messages (from_id, to_id, kind, text) VALUES (?, ?, ?, ?)');
                    $stmt->execute([$with, $me['id'], 'text', $DEMO_REPLIES[array_rand($DEMO_REPLIES)]]);
                    notify((int) $me['id'], 'New message from ' . $other['name'], 'Open your messages to read it and keep the swap going.', 'message');
                }
            }
        }

        $stmt = $pdo->prepare('SELECT id, from_id, kind, text, media, duration, created_at FROM messages WHERE (from_id = ? AND to_id = ?) OR (from_id = ? AND to_id = ?) ORDER BY created_at ASC LIMIT 200');
        $stmt->execute([$me['id'], $with, $with, $me['id']]);
        $msgs = array_map(fn($m) => [
            'id' => (int) $m['id'],
            'fromId' => (int) $m['from_id'],
            'kind' => $m['kind'],
            'text' => $m['text'],
            'media' => $m['media'],
            'duration' => (int) $m['duration'],
            'createdAt' => $m['created_at'],
        ], $stmt->fetchAll());

        $pdo->prepare('UPDATE messages SET is_read = 1 WHERE from_id = ? AND to_id = ? AND is_read = 0')->execute([$with, $me['id']]);
        ok(['partner' => ['id' => (int) $other['id'], 'name' => $other['name'], 'city' => $other['city'], 'isDemo' => in_array(strtolower($other['email']), $DEMO_EMAILS, true)], 'messages' => $msgs]);
    }

    if ($_SERVER['REQUEST_METHOD'] === 'POST') {
        $body = read_body();
        $to   = (int) ($body['toUserId'] ?? 0);
        $kind = in_array(($body['kind'] ?? ''), ['text', 'voice', 'image'], true) ? $body['kind'] : 'text';
        $text = mb_substr(trim((string) ($body['text'] ?? '')), 0, 2000);
        $media = null;
        if (!empty($body['media']) && is_string($body['media'])) {
            $m = $body['media'];
            if ((strpos($m, 'data:audio/') === 0 || strpos($m, 'data:image/') === 0) && strlen($m) <= 1600000) $media = $m;
        }
        $duration = max(0, min(180, (int) ($body['duration'] ?? 0)));

        if ($to <= 0 || $to === (int) $me['id']) fail('Pick someone to chat with.');
        $stmt = $pdo->prepare('SELECT id FROM users WHERE id = ?');
        $stmt->execute([$to]);
        if (!$stmt->fetch()) fail('Parent not found.', 404);
        if ($kind === 'text' && $text === '') fail('Write a message first.');
        if ($kind !== 'text' && $media === null) fail('Recording or photo missing.');

        $stmt = $pdo->prepare('INSERT INTO messages (from_id, to_id, kind, text, media, duration) VALUES (?, ?, ?, ?, ?, ?)');
        $stmt->execute([$me['id'], $to, $kind, $text, $media, $duration]);
        $mid = (int) $pdo->lastInsertId();

        $stmt = $pdo->prepare('SELECT name, email FROM users WHERE id = ?');
        $stmt->execute([$to]);
        $other = $stmt->fetch();
        notify($to, 'New message from ' . $me['name'], $kind === 'text' ? mb_substr($text, 0, 80) : ($kind === 'voice' ? 'You received a voice message.' : 'You received a photo.'), 'message');
        if ($other) mail_send($other['email'], 'New message on MiniMooch', '<div style="font-family:Arial,Helvetica,sans-serif">' . $me['name'] . ' sent you a message. Open MiniMooch to read it and keep the swap going.' . '</div>');

        ok(['message' => ['id' => $mid, 'fromId' => (int) $me['id'], 'kind' => $kind, 'text' => $text, 'media' => $media, 'duration' => $duration, 'createdAt' => gmdate('Y-m-d H:i:s')]]);
    }

    fail('Unknown messages call.', 400);
}

// ── POST /api/misc.php?endpoint=support ─────────────────────────────────────
if ($endpoint === 'support') {
    $body = read_body();
    $name    = mb_substr(trim((string) ($body['name'] ?? '')), 0, 60);
    $email   = strtolower(trim((string) ($body['email'] ?? '')));
    $topic   = mb_substr(trim((string) ($body['topic'] ?? 'General question')), 0, 60);
    $message = mb_substr(trim((string) ($body['message'] ?? '')), 0, 2000);

    if ($name === '') fail('Please tell us your name.');
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) fail('Please enter a valid email so we can reply.');
    if (mb_strlen($message) < 5) fail('Please write your question.');

    $stmt = db()->prepare('INSERT INTO support_messages (name, email, topic, message) VALUES (?, ?, ?, ?)');
    $stmt->execute([$name, $email, $topic, $message]);

    // Straight to the founder's personal inbox (real SMTP)
    $supportBody = '<div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.7;color:#333">'
        . '<p><b>Name:</b> ' . htmlspecialchars($name) . '</p>'
        . '<p><b>Email:</b> ' . htmlspecialchars($email) . '</p>'
        . '<p><b>Topic:</b> ' . htmlspecialchars($topic) . '</p>'
        . '<p><b>Message:</b><br/>' . nl2br(htmlspecialchars($message)) . '</p></div>';
    $sent = mail_send(SUPPORT_INBOX, '[MiniMooch Support] ' . $topic . ' — from ' . $name, $supportBody);

    ok(['ok' => true, 'mailed' => (bool) $sent]);
}

fail('Unknown endpoint.', 404);
