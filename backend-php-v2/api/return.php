<?php
/**
 * GET /api/return.php?payment=ID&method=stripe|paypal&session_id=...|order_id=...&cancelled=1
 *
 * Landing page after the hosted payment (Stripe Checkout / PayPal). Reads the
 * same session token the front-end stores (localStorage "mm_token"), asks
 * confirm.php to verify the money with the provider, and shows the result.
 */
require __DIR__ . '/config.php';
header('Content-Type: text/html; charset=utf-8');
?>
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Payment — MiniMooch</title>
<style>
  body{margin:0;font-family:Arial,Helvetica,sans-serif;background:radial-gradient(120% 120% at 50% 0%,#FDF0F3 0%,#FAE4E9 55%,#F7DCE3 100%);min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px}
  .card{background:#fff;border-radius:26px;padding:40px 32px;max-width:430px;width:100%;text-align:center;box-shadow:0 10px 40px rgba(15,46,82,.08)}
  .icon{width:72px;height:72px;border-radius:50%;margin:0 auto 20px;display:flex;align-items:center;justify-content:center;background:#2f6fb2;color:#fff;font-size:36px}
  .icon.bad{background:#F7DCE3;color:#0f2e52}
  h1{margin:0 0 10px;font-size:24px;color:#0f2e52}
  p{margin:0;color:#5a6a7d;font-size:14px;line-height:1.7;font-weight:600}
  .amount{color:#0f2e52;font-weight:800}
  a.btn{display:inline-block;margin-top:26px;background:#2f6fb2;color:#fff;text-decoration:none;padding:14px 34px;border-radius:12px;font-weight:800;font-size:14px}
  .spin{width:56px;height:56px;border-radius:50%;border:5px solid #2f6fb2;border-top-color:transparent;margin:0 auto 20px;animation:sp 1s linear infinite}
  @keyframes sp{to{transform:rotate(360deg)}}
</style>
</head>
<body>
  <div class="card">
    <div id="state"><div class="spin"></div><h1>Checking your payment…</h1></div>
    <div id="content"></div>
  </div>
<script>
(function () {
  var q = new URLSearchParams(window.location.search);
  var box = document.getElementById('content');
  var st = document.getElementById('state');

  function show(iconCls, title, body, btn) {
    st.innerHTML = '<div class="icon ' + iconCls + '">' + (iconCls ? (iconCls === 'bad' ? '!' : '✓') : '') + '</div>';
    box.innerHTML = '<h1>' + title + '</h1><p>' + body + '</p>' +
      '<a class="btn" href="' + (btn || '<?= htmlspecialchars(APP_URL) ?>') + '">Back to MiniMooch</a>';
  }

  if (q.get('cancelled')) {
    show('bad', 'Payment cancelled', 'No money was taken. You can pick a pack again anytime from your wallet.');
    return;
  }
  var token = null;
  try { token = window.localStorage.getItem('mm_token'); } catch (e) {}
  var paymentId = q.get('payment');
  if (!token || !paymentId) {
    show('bad', 'Could not verify the payment', 'We could not confirm this payment. If you were charged, support will sort it out — contact us with the payment reference.');
    return;
  }
  fetch('confirm.php', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token },
    body: JSON.stringify({
      paymentId: paymentId,
      sessionId: q.get('session_id') || '',
      orderId: q.get('order_id') || ''
    })
  })
    .then(function (r) { return r.json(); })
    .then(function (d) {
      if (d && typeof d.balance === 'number') {
        show('', 'Payment successful! 🎉',
          d.coins + ' Moochies were added to your wallet via ' +
          (d.method === 'paypal' ? 'PayPal' : 'Stripe') +
          '. Your balance is now <span class="amount">' + d.balance + ' Moochies</span>.');
      } else {
        show('bad', 'Could not verify the payment',
          (d && d.error) ? d.error : 'If you were charged, support will sort it out — contact us with the payment reference.');
      }
    })
    .catch(function () {
      show('bad', 'Connection problem', 'We could not reach the server to confirm the payment. Please reload MiniMooch — your balance updates automatically once confirmed.');
    });
})();
</script>
</body>
</html>
