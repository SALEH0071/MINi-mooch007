-- ── MiniMooch v2 upgrade: email confirmation + real payments ──────────────
-- Run this ONCE on an EXISTING MiniMooch database. On a fresh install,
-- schema.sql already contains everything.

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS email_verified TINYINT(1) NOT NULL DEFAULT 0 AFTER balance,
  ADD COLUMN IF NOT EXISTS verify_token  VARCHAR(64) DEFAULT NULL AFTER email_verified;

CREATE TABLE IF NOT EXISTS payments (
  id            INT          AUTO_INCREMENT PRIMARY KEY,
  user_id       INT          NOT NULL,
  pack_id       VARCHAR(20)  NOT NULL,
  coins         INT          NOT NULL,
  amount        INT          NOT NULL,
  method        VARCHAR(10)  NOT NULL,
  status        VARCHAR(12)  NOT NULL DEFAULT 'pending',
  provider_ref  VARCHAR(120) DEFAULT NULL,
  credited      TINYINT(1)   NOT NULL DEFAULT 0,
  created_at    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_payments_user (user_id, created_at),
  CONSTRAINT fk_payments_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Existing demo parents are trusted and arrive pre-verified:
UPDATE users SET email_verified = 1 WHERE email LIKE '%@minimooch.dev';
