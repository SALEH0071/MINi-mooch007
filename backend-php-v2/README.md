# MiniMooch — PHP + MySQL Backend (v2)

Production backend for MiniMooch, ready to deploy on **AWS** (EC2 + RDS MySQL)
or any PHP 8.1+ hosting (cPanel, Lightsail, Elastic Beanstalk…).

**What is new in v2**
1. **Real email confirmation** — registering sends an actual email (SMTP with
   AUTH + STARTTLS/TLS) containing a one-time confirmation link. The account
   stays unconfirmed: no session, no welcome bonus. The +20 welcome Moochies
   and the session token are granted when the link is opened.
2. **Real payments** — `purchase.php` opens the provider's secure hosted
   payment page (Stripe Checkout card form / PayPal approval screen).
   Moochies are credited only after the server verifies the money with the
   provider (`confirm.php` on return, or the signed Stripe webhook) — exactly
   once, never from client-side data.

## Files

```
minimooch-backend-php/
├── README.md
├── database/
│   ├── schema.sql          ← MySQL schema v2 + seeded community accounts
│   └── upgrade-v2.sql      ← run ONCE on an existing v1 database
└── api/
    ├── config.php          ← DB, APP_URL, SMTP, Stripe/PayPal keys + helpers
    ├── auth.php            ← register / login / verify / resend / Google
    ├── verify.php          ← landing page of the emailed confirmation link
    ├── purchase.php        ← creates the payment, returns the hosted URL
    ├── confirm.php         ← verifies the payment server-side, credits once
    ├── webhook-stripe.php  ← signed Stripe webhook (checkout.session.completed)
    ├── return.php          ← landing page after the hosted payment
    ├── me.php              ← full profile overview + mark notifications read
    ├── transfer.php        ← Send Moochies account→account (atomic)
    └── misc.php            ← community, listings, claims, chat, support
```

## 1. Deploy (short version)

1. **EC2** Ubuntu 22.04 (ports 22/80/443) + **RDS MySQL 8**.
2. `sudo apt install -y apache2 php8.1 php8.1-mysql php8.1-curl libapache2-mod-php8.1`
3. Upload the `api/` folder to `/var/www/html/api`, then:
   `sudo mysql -h <RDS-ENDPOINT> -u admin -p < database/schema.sql`
   (existing v1 database? run `database/upgrade-v2.sql` instead)
4. Edit `api/config.php`:

```php
define('DB_HOST', 'your-rds-endpoint.eu-west-1.rds.amazonaws.com');
define('DB_USER', 'minimooch');
define('DB_PASS', 'STRONG PASSWORD');
define('TOKEN_SECRET', 'random 64+ chars');
define('APP_URL', 'https://minimooch.com');           // no trailing slash

// SMTP — for Gmail: enable 2FA, create an App Password, then:
define('SMTP_HOST', 'smtp.gmail.com');
define('SMTP_PORT', 587);
define('SMTP_USER', 'you@gmail.com');
define('SMTP_PASS', 'your-16-chars-app-password');
define('SUPPORT_FROM', 'you@gmail.com');              // must match SMTP_USER for Gmail

// Payments
define('STRIPE_SECRET_KEY', 'sk_live_...');
define('STRIPE_WEBHOOK_SECRET', 'whsec_...');
define('PAYPAL_CLIENT_ID', '...');
define('PAYPAL_CLIENT_SECRET', '...');
define('PAYPAL_API', 'https://api-m.paypal.com');     // live (sandbox: api-m.sandbox.paypal.com)
```

5. Add your front-end origin in `$ALLOWED_ORIGINS` inside `config.php`.

## 2. Endpoints

| Endpoint | Method | Body | Result |
| --- | --- | --- | --- |
| `auth.php?action=register` | POST | `{name, email, password, city}` | Creates the account **unconfirmed** + emails the confirmation link |
| `auth.php?action=login` | POST | `{email, password}` | Session token — **403 until the email is confirmed** |
| `auth.php?action=verify` | POST | `{token}` | Confirms the email, **+20 welcome**, returns the session token |
| `auth.php?action=resend` | POST | `{email}` | Re-issues the confirmation email (same answer always) |
| `verify.php?token=…` | GET | — | Landing page inside the email (confirms + shows success screen) |
| `auth.php?action=google` | POST | `{email, name, googleSub}` | Sign-in / sign-up via Google (arrives pre-verified) |
| `me.php` | GET | Bearer token | balance, listings, transactions, notifications, badges, level |
| `purchase.php` | POST | `{packId, method}` | Returns `{url, paymentId}` → open the hosted payment page |
| `confirm.php` | POST | `{paymentId, sessionId?/orderId?}` | Verifies with the provider, credits Moochies once |
| `webhook-stripe.php` | POST | Stripe event | Signed webhook — credits once (safe against replays) |
| `transfer.php` / `misc.php` | POST/GET | (as in v1) | unchanged logic; notifications now via real SMTP |

## 3. Stripe / PayPal setup

- **Stripe**: Dashboard → Developers → API keys → `sk_live_…`.
  Webhooks → Add endpoint → `https://YOUR-DOMAIN/api/webhook-stripe.php`,
  event `checkout.session.completed` → copy `whsec_…` into
  `STRIPE_WEBHOOK_SECRET`. Test cards (mode test): 4242 4242 4242 4242.
- **PayPal**: developer.paypal.com → Live → create app → copy the
  client id/secret. Sandbox testing uses sandbox accounts and
  `PAYPAL_API = https://api-m.sandbox.paypal.com`.

## 4. Security checklist before launch

- [ ] Change `DB_PASS`, `TOKEN_SECRET`; restrict RDS to EC2 only.
- [ ] `APP_URL` must be the real HTTPS domain — confirmation/payment links use it.
- [ ] Gmail App Password (not the account password); or SES/Mailgun SMTP.
- [ ] HTTPS only; https origins in CORS; PHP `display_errors=0`.
- [ ] Rate-limit auth endpoints (fail2ban / light Redis counter).
- [ ] Nightly RDS snapshots.

— Built for MiniMooch: Swap, Save & Share.
