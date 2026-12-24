-- Migration number: 0004
-- Phase 5a core: orders, snapshot order_items, event timeline, checkout leads.
--
-- Payment is intentionally abstract (`payment_provider` + `payment_ref`) so the
-- same schema fits the 'manual' adapter (Phase 5a) and real gateways (Phase 5b).
-- Order items snapshot product fields so edits to the product catalogue never
-- retroactively change prices or names on historical orders.

CREATE TABLE orders (
  id                 INTEGER PRIMARY KEY AUTOINCREMENT,
  number             TEXT    NOT NULL UNIQUE,
  status             TEXT    NOT NULL DEFAULT 'pending_payment',
  -- status: pending_payment | paid | processing | shipped | delivered | cancelled | refunded

  customer_email     TEXT    NOT NULL,
  customer_name      TEXT    NOT NULL,
  customer_phone     TEXT,

  ship_line1         TEXT    NOT NULL,
  ship_line2         TEXT,
  ship_city          TEXT    NOT NULL,
  ship_state         TEXT,
  ship_pincode       TEXT    NOT NULL,
  ship_country       TEXT    NOT NULL DEFAULT 'IN',

  subtotal_paise     INTEGER NOT NULL,
  shipping_paise     INTEGER NOT NULL DEFAULT 0,
  discount_paise     INTEGER NOT NULL DEFAULT 0,
  tax_paise          INTEGER NOT NULL DEFAULT 0,
  total_paise        INTEGER NOT NULL,

  payment_provider   TEXT,
  payment_ref        TEXT,
  paid_at            INTEGER,

  tracking_number    TEXT,
  shipped_at         INTEGER,
  delivered_at       INTEGER,

  notes              TEXT,

  created_at         INTEGER NOT NULL DEFAULT (unixepoch()),
  updated_at         INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX idx_orders_status  ON orders(status);
CREATE INDEX idx_orders_created ON orders(created_at DESC);
CREATE INDEX idx_orders_email   ON orders(customer_email);

CREATE TABLE order_items (
  id                 INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id           INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id         INTEGER REFERENCES products(id) ON DELETE SET NULL,
  slug_snapshot      TEXT    NOT NULL,
  name_snapshot      TEXT    NOT NULL,
  kind_snapshot      TEXT,
  image_snapshot     TEXT,
  category_snapshot  TEXT,
  qty                INTEGER NOT NULL,
  unit_price_paise   INTEGER NOT NULL,
  subtotal_paise     INTEGER NOT NULL
);
CREATE INDEX idx_order_items_order ON order_items(order_id);

CREATE TABLE order_events (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id    INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  kind        TEXT    NOT NULL,
  message     TEXT    NOT NULL,
  created_by  TEXT,
  created_at  INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX idx_order_events_order ON order_events(order_id, created_at DESC);

CREATE TABLE checkout_leads (
  id                  INTEGER PRIMARY KEY AUTOINCREMENT,
  email               TEXT    NOT NULL,
  name                TEXT,
  phone               TEXT,
  cart_items          TEXT,
  cart_subtotal_paise INTEGER NOT NULL DEFAULT 0,
  converted_order_id  INTEGER REFERENCES orders(id) ON DELETE SET NULL,
  created_at          INTEGER NOT NULL DEFAULT (unixepoch()),
  last_seen_at        INTEGER NOT NULL DEFAULT (unixepoch()),
  recovery_sent_at    INTEGER
);
CREATE INDEX idx_leads_email   ON checkout_leads(email);
CREATE INDEX idx_leads_created ON checkout_leads(created_at DESC);
