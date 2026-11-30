<?php
/**
 * GET /api/verify.php?token=... — the landing page inside the confirmation
 * email. Confirms the account, credits the +20 welcome bonus, starts the
 * session, then shows a friendly success page.
 */
require __DIR__ . '/config.php';

$token = trim((string) ($_GET['token'] ?? ''));
$ok = false;
$error = '';

if ($token !== '') {
    $stmt = db()->prepare('SELECT id FROM users WHERE verify_token = ?');
    $stmt->execute([$token]);
    $user = $stmt->fetch();

    if (!$user) {
        $error = 'This confirmation link is invalid or was already used.';
    } else {
        $confirm = db()->prepare(
            'UPDATE users SET email_verified = 1, verify_token = NULL, balance = balance + ? WHERE id = ?'
        );
        try {
            $confirm->execute([WELCOME_BONUS, (int) $user['id']]);
            log_transaction((int) $user['id'], WELCOME_BONUS, 'welcome', 'Welcome bonus — thanks for joining MiniMooch!');
            notify(
                (int) $user['id'],
                'Welcome to MiniMooch!',
                'Your email is confirmed and ' . WELCOME_BONUS . ' Moochies were added to your wallet. Happy swapping!',
                'welcome'
            );
            $ok = true;
        } catch (Throwable $e) {
            $error = 'Verification failed — please try again.';
        }
    }
} else {
    $error = 'Missing verification token.';
}
?>
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Account confirmation — MiniMooch</title>
<style>
  body{margin:0;font-family:Arial,Helvetica,sans-serif;background:radial-gradient(120% 120% at 50% 0%,#FDF0F3 0%,#FAE4E9 55%,#F7DCE3 100%);min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px}
  .card{background:#fff;border-radius:26px;padding:40px 32px;max-width:430px;width:100%;text-align:center;box-shadow:0 10px 40px rgba(15,46,82,.08)}
  .icon{width:72px;height:72px;border-radius:50%;margin:0 auto 20px;display:flex;align-items:center;justify-content:center;background:#2f6fb2;color:#fff;font-size:36px}
  .icon.bad{background:#F7DCE3;color:#0f2e52}
  h1{margin:0 0 10px;font-size:24px;color:#0f2e52}
  p{margin:0;color:#5a6a7d;font-size:14px;line-height:1.7;font-weight:600}
  .amount{color:#0f2e52;font-weight:800}
  a.btn{display:inline-block;margin-top:26px;background:#2f6fb2;color:#fff;text-decoration:none;padding:14px 34px;border-radius:12px;font-weight:800;font-size:14px}
  a.link{display:block;margin-top:14px;color:#2f6fb2;font-size:13px;font-weight:700}
</style>
</head>
<body>
  <div class="card">
    <?php if ($ok): ?>
      <div class="icon">✓</div>
      <h1>Account confirmed! 🎉</h1>
      <p>Your email is verified and <span class="amount"><?= WELCOME_BONUS ?> welcome Moochies</span> are already in your wallet. Happy swapping!</p>
      <a class="btn" href="<?= htmlspecialchars(APP_URL) ?>">Start swapping</a>
    <?php else: ?>
      <div class="icon bad">!</div>
      <h1>Link not valid</h1>
      <p><?= htmlspecialchars($error) ?> Log in — if the account is still unconfirmed we will offer to send a new link.</p>
      <a class="btn" href="<?= htmlspecialchars(APP_URL) ?>">Back to sign in</a>
    <?php endif; ?>
    <a class="link" href="<?= htmlspecialchars(APP_URL) ?>">MiniMooch — be fair. be kind. be moochy.</a>
  </div>
</body>
</html>
