-- ============================================================
-- MiniMooch — MySQL schema (deploy on AWS RDS / any MySQL 8+)
-- Run: mysql -u USER -p minimooch < database/schema.sql
-- ============================================================

CREATE DATABASE IF NOT EXISTS minimooch
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE minimooch;

CREATE TABLE IF NOT EXISTS users (
  id            BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name          VARCHAR(80)  NOT NULL,
  email         VARCHAR(120) NOT NULL UNIQUE,
  password      VARCHAR(255) NOT NULL,           -- password_hash() result
  provider      VARCHAR(20)  NOT NULL DEFAULT 'email',  -- email | google
  google_sub    VARCHAR(64)  NULL,              -- Google account id (real OAuth)
  city          VARCHAR(60)  NOT NULL DEFAULT '',
  balance       INT          NOT NULL DEFAULT 0,
  email_verified TINYINT(1)  NOT NULL DEFAULT 0,          -- v2: 1 after the emailed confirmation link
  verify_token  VARCHAR(64)  DEFAULT NULL,                -- v2: one-time email-verification token,
  created_at    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_users_city (city)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS transactions (
  id            BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id       BIGINT UNSIGNED NOT NULL,
  amount        INT         NOT NULL,           -- + received / - spent
  type          VARCHAR(20) NOT NULL,           -- welcome|purchase|transfer_in|transfer_out|listing_bonus|claim
  note          VARCHAR(200) NULL,
  counterparty  VARCHAR(80) NULL,
  created_at    TIMESTAMP   NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_tx_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_tx_user_date (user_id, created_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS notifications (
  id            BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id       BIGINT UNSIGNED NOT NULL,
  title         VARCHAR(120) NOT NULL,
  body          VARCHAR(300) NOT NULL,
  kind          VARCHAR(20)  NOT NULL DEFAULT 'system', -- welcome|purchase|transfer|listing|claim|system
  is_read       TINYINT(1)   NOT NULL DEFAULT 0,
  created_at    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_notif_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_notif_user (user_id, created_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS listings (
  id            BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id       BIGINT UNSIGNED NOT NULL,
  title         VARCHAR(80)  NOT NULL,
  category      VARCHAR(40)  NOT NULL,
  condition_v   VARCHAR(20)  NOT NULL DEFAULT 'Gently used',
  location      VARCHAR(60)  NOT NULL DEFAULT '',
  price         INT          NOT NULL DEFAULT 0, -- Moochies, user-set 0-30
  photo         MEDIUMTEXT   NULL,               -- data:image URL or /items/*.jpg path
  status        VARCHAR(12)  NOT NULL DEFAULT 'available', -- available|reserved|claimed
  created_at    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_listing_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_listing_user (user_id, created_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS messages (
  id            BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  from_id       BIGINT UNSIGNED NOT NULL,
  to_id         BIGINT UNSIGNED NOT NULL,
  kind          VARCHAR(10)  NOT NULL DEFAULT 'text',  -- text | voice | image
  text          VARCHAR(2000) NOT NULL DEFAULT '',
  media         MEDIUMTEXT   NULL,                     -- data:audio or data:image URL
  duration      INT          NOT NULL DEFAULT 0,       -- voice length in seconds
  is_read       TINYINT(1)   NOT NULL DEFAULT 0,
  created_at    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_msg_from FOREIGN KEY (from_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_msg_to   FOREIGN KEY (to_id)   REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_msg_pair (from_id, to_id, created_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS claims (
  id            BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  item_id       BIGINT UNSIGNED NOT NULL,
  owner_id      BIGINT UNSIGNED NOT NULL,
  claimer_id    BIGINT UNSIGNED NOT NULL,
  moochies      INT          NOT NULL,
  status        VARCHAR(12)  NOT NULL DEFAULT 'requested', -- requested|confirmed|cancelled
  confirmed_at  TIMESTAMP    NULL,
  created_at    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_claim_item FOREIGN KEY (item_id) REFERENCES listings(id) ON DELETE CASCADE,
  CONSTRAINT fk_claim_owner FOREIGN KEY (owner_id) REFERENCES users(id),
  CONSTRAINT fk_claim_claimer FOREIGN KEY (claimer_id) REFERENCES users(id),
  INDEX idx_claim_item (item_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS support_messages (
  id            BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name          VARCHAR(80)  NOT NULL,
  email         VARCHAR(120) NOT NULL,
  topic         VARCHAR(60)  NOT NULL DEFAULT 'General question',
  message       TEXT         NOT NULL,
  created_at    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- Seeded community members (password for all: demo1234) ----------------------
-- NOTE: the hash below was produced by php -r
-- "echo password_hash('demo1234', PASSWORD_DEFAULT);" on PHP 8.2.
-- If it does not match your PHP version, regenerate with the command above
-- and UPDATE the rows, or simply delete this block and register accounts
-- through /api/auth.php (they get hashed correctly automatically).
INSERT IGNORE INTO users (name, email, password, provider, city, balance, email_verified) VALUES
  ('Amina R.',   'amina@minimooch.dev',   '$2y$10$e0NRl3zXGSKAmOmIsbVIq.CpVwFkEXvAdHQHRw0Sf5jOwTJVO6vBi', 'email', 'Rabat',      14, 1),
  ('Youssef B.', 'youssef@minimooch.dev', '$2y$10$e0NRl3zXGSKAmOmIsbVIq.CpVwFkEXvAdHQHRw0Sf5jOwTJVO6vBi', 'email', 'Casablanca', 31, 1),
  ('Fatima Z.',  'fatima@minimooch.dev',  '$2y$10$e0NRl3zXGSKAmOmIsbVIq.CpVwFkEXvAdHQHRw0Sf5jOwTJVO6vBi', 'email', 'Marrakech',  9, 1),
  ('Omar E.',    'omar@minimooch.dev',    '$2y$10$e0NRl3zXGSKAmOmIsbVIq.CpVwFkEXvAdHQHRw0Sf5jOwTJVO6vBi', 'email', 'Tanger',     22, 1),
  ('Khadija L.', 'khadija@minimooch.dev', '$2y$10$e0NRl3zXGSKAmOmIsbVIq.CpVwFkEXvAdHQHRw0Sf5jOwTJVO6vBi', 'email', 'Fes',        17, 1),
  ('Mehdi S.',   'mehdi@minimooch.dev',   '$2y$10$e0NRl3zXGSKAmOmIsbVIq.CpVwFkEXvAdHQHRw0Sf5jOwTJVO6vBi', 'email', 'Agadir',     6, 1);

-- ── v2: real payments (Stripe Checkout / PayPal Orders v2) ─────────────────
CREATE TABLE IF NOT EXISTS payments (
  id            INT          AUTO_INCREMENT PRIMARY KEY,
  user_id       INT          NOT NULL,
  pack_id       VARCHAR(20)  NOT NULL,                    -- pack20 | pack50 | pack120
  coins         INT          NOT NULL,
  amount        INT          NOT NULL,                    -- USD cents
  method        VARCHAR(10)  NOT NULL,                    -- stripe | paypal
  status        VARCHAR(12)  NOT NULL DEFAULT 'pending',  -- pending | paid | cancelled
  provider_ref  VARCHAR(120) DEFAULT NULL,                -- Stripe session id / PayPal order id
  credited      TINYINT(1)   NOT NULL DEFAULT 0,          -- Moochies credited exactly once
  created_at    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_payments_user (user_id, created_at),
  CONSTRAINT fk_payments_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
