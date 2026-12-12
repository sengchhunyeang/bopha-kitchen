-- Bopha Kitchen schema (idempotent). Apply with: npm run db:migrate
-- Single-row table holding the whole editable site document (restaurant info + menu).
CREATE TABLE IF NOT EXISTS site_data (
  id         smallint    PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  data       jsonb       NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Stock per menu item (item_id = menu item id in site_data). A product with no
-- row is "not tracked". Alert flags prevent repeated Telegram alerts.
CREATE TABLE IF NOT EXISTS stock (
  item_id          text        PRIMARY KEY,
  remaining        integer     NOT NULL CHECK (remaining >= 0),
  threshold        integer     NOT NULL CHECK (threshold >= 0),
  low_alert_sent   boolean     NOT NULL DEFAULT false,
  out_alert_sent   boolean     NOT NULL DEFAULT false,
  updated_at       timestamptz NOT NULL DEFAULT now()
);

-- Admin settings (key/value). "admin_password_hash" = scrypt hash set from the
-- admin panel; when absent, the ADMIN_PASSWORD env var is used.
CREATE TABLE IF NOT EXISTS admin_settings (
  key        text        PRIMARY KEY,
  value      text        NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
