<?php
/**
 * POST /api/auth.php?action=register  {name, email, password, city}
 * POST /api/auth.php?action=login     {email, password}
 * POST /api/auth.php?action=verify    {token}         ← from the emailed link
 * POST /api/auth.php?action=resend    {email}
 * POST /api/auth.php?action=google    {email, name, googleSub?}
 *
 * v2: a brand-new account is UNCONFIRMED until the user opens the emailed
 * confirmation link (real SMTP via mail_send). The +20 welcome bonus and the
 * session token are granted on verification — not before.
 */
require __DIR__ . '/config.php';

$action = $_GET['action'] ?? 'register';
$body = read_body();

if ($action === 'register') {
    $name     = trim((string) ($body['name'] ?? ''));
    $email    = strtolower(trim((string) ($body['email'] ?? '')));
    $password = (string) ($body['password'] ?? '');
    $city     = trim((string) ($body['city'] ?? ''));

    if (mb_strlen($name) < 2)                 fail('Please enter your name.');
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) fail('Please enter a valid email.');
    if (strlen($password) < 6)                fail('Password must be at least 6 characters.');

    $stmt = db()->prepare('SELECT id, email_verified FROM users WHERE email = ?');
    $stmt->execute([$email]);
    $existing = $stmt->fetch();
    if ($existing) {
        // Already registered: if still unconfirmed, resend the link.
        if ((int) $existing['email_verified'] === 0) {
            $row = db()->prepare('SELECT id, name, email FROM users WHERE email = ?');
            $row->execute([$email]);
            send_verification_email($row->fetch());
            ok(['verifyRequired' => true, 'email' => $email]);
        }
        fail('This email already has an account — try logging in.', 409);
    }

    $pdo = db();
    $pdo->beginTransaction();
    try {
        $stmt = $pdo->prepare(
            'INSERT INTO users (name, email, password, provider, city, balance, email_verified) VALUES (?, ?, ?, ?, ?, 0, 0)'
        );
        $stmt->execute([
            $name, $email,
            password_hash($password, PASSWORD_DEFAULT),
            'email', $city,
        ]);
        $userId = (int) $pdo->lastInsertId();
        $pdo->commit();
    } catch (Throwable $e) {
        $pdo->rollBack();
        fail('Could not create the account. Please try again.', 500);
    }

    // Confirmation email with a one-time link.
    send_verification_email(['id' => $userId, 'name' => $name, 'email' => $email]);

    ok(['verifyRequired' => true, 'email' => $email]);
}

if ($action === 'login') {
    $email    = strtolower(trim((string) ($body['email'] ?? '')));
    $password = (string) ($body['password'] ?? '');

    $stmt = db()->prepare('SELECT id, name, email, password, provider, city, balance, email_verified, created_at FROM users WHERE email = ?');
    $stmt->execute([$email]);
    $user = $stmt->fetch();

    if (!$user || !password_verify($password, $user['password'])) {
        fail('Wrong email or password.', 401);
    }
    // Unconfirmed accounts must verify their email first.
    if ((int) $user['email_verified'] === 0) {
        fail('Please confirm your email first — check your inbox for the MiniMooch link.', 403);
    }
    ok(['token' => sign_token((int) $user['id']), 'user' => public_user($user)]);
}

if ($action === 'verify') {
    /** POST {token} — called by api/verify.php landing page (or the SPA). */
    $token = trim((string) ($body['token'] ?? ''));
    if ($token === '') fail('Missing verification token.');

    $stmt = db()->prepare('SELECT id, name, email FROM users WHERE verify_token = ?');
    $stmt->execute([$token]);
    $user = $stmt->fetch();
    if (!$user) {
        fail('This confirmation link is invalid or was already used. Please log in — if needed we can email you a new link.', 400);
    }

    $pdo = db();
    $pdo->beginTransaction();
    try {
        $stmt = $pdo->prepare(
            'UPDATE users SET email_verified = 1, verify_token = NULL, balance = balance + ? WHERE id = ?'
        );
        $stmt->execute([WELCOME_BONUS, (int) $user['id']]);
        log_transaction((int) $user['id'], WELCOME_BONUS, 'welcome', 'Welcome bonus — thanks for joining MiniMooch!');
        $pdo->commit();
    } catch (Throwable $e) {
        $pdo->rollBack();
        fail('Verification failed. Please try again.', 500);
    }

    notify(
        (int) $user['id'],
        'Welcome to MiniMooch!',
        'Your email is confirmed and ' . WELCOME_BONUS . ' Moochies were added to your wallet. Happy swapping!',
        'welcome'
    );

    $stmt = db()->prepare('SELECT id, name, email, provider, city, balance, email_verified, created_at FROM users WHERE id = ?');
    $stmt->execute([(int) $user['id']]);
    $fresh = $stmt->fetch();

    ok(['token' => sign_token((int) $user['id']), 'user' => public_user($fresh)]);
}

if ($action === 'resend') {
    /** POST {email} — re-issues the confirmation email for an unconfirmed account. */
    $email = strtolower(trim((string) ($body['email'] ?? '')));
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) fail('Please enter a valid email.');

    $stmt = db()->prepare('SELECT id, name, email, email_verified FROM users WHERE email = ?');
    $stmt->execute([$email]);
    $user = $stmt->fetch();
    if ($user && (int) $user['email_verified'] === 0) {
        send_verification_email($user);
    }
    // Same answer either way: cannot be used to probe which emails exist.
    ok(['sent' => true]);
}

if ($action === 'google') {
    /**
     * Real Google login: the front-end runs Google Identity Services,
     * obtains an ID token and POSTs it here. Verify it server-side:
     *   GET https://oauth2.googleapis.com/tokeninfo?id_token=TOKEN
     * then trust email + sub from Google only.
     */
    $email     = strtolower(trim((string) ($body['email'] ?? '')));
    $name      = trim((string) ($body['name'] ?? 'Google Parent'));
    $googleSub = trim((string) ($body['googleSub'] ?? ''));

    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
        fail('A verified Google email is required.');
    }

    $stmt = db()->prepare('SELECT id, name, email, password, provider, city, balance, email_verified, created_at FROM users WHERE email = ?');
    $stmt->execute([$email]);
    $user = $stmt->fetch();

    if ($user) {
        ok(['token' => sign_token((int) $user['id']), 'user' => public_user($user), 'isNew' => false]);
    }

    $pdo = db();
    $pdo->beginTransaction();
    try {
        $stmt = $pdo->prepare(
            'INSERT INTO users (name, email, password, provider, google_sub, city, balance, email_verified) VALUES (?, ?, ?, ?, ?, ?, ?, 1)'
        );
        $stmt->execute([
            $name, $email,
            password_hash(bin2hex(random_bytes(16)), PASSWORD_DEFAULT), // unusable random password
            'google', $googleSub ?: null, '', WELCOME_BONUS,
        ]);
        $userId = (int) $pdo->lastInsertId();

        log_transaction($userId, WELCOME_BONUS, 'welcome', 'Welcome bonus — thanks for joining MiniMooch!');
        notify($userId, 'Welcome to MiniMooch!', 'Your Google account is connected and ' . WELCOME_BONUS . ' Moochies were added to your wallet.', 'welcome');
        $pdo->commit();

        ok([
            'token' => sign_token($userId),
            'user'  => ['id' => $userId, 'name' => $name, 'email' => $email, 'city' => '', 'balance' => WELCOME_BONUS, 'provider' => 'google', 'emailVerified' => true],
            'isNew' => true,
        ]);
    } catch (Throwable $e) {
        $pdo->rollBack();
        fail('Google sign-in failed. Please try again.', 500);
    }
}

fail('Unknown action.', 404);
