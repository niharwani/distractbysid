-- Migration number: 0006
-- Phase 7: advanced discounts.
--
-- One flexible table handles all 6 types (percent, flat, free_shipping, bxgy,
-- tiered, freebie) via a `type` column + type-specific columns/JSON blobs.
-- Adding new types later is additive — no schema break.
--
-- Scope / rules / trigger are orthogonal:
--   trigger — 'code' (customer enters a code) | 'automatic' (always evaluated)
--   scope   — 'order' | 'products' | 'categories' | 'customers'  (what qualifies)
--   rules   — min_cart_paise, usage caps, date range, first_order_only, stackable
--
-- usage_count is the authoritative counter for "usage_limit_total" enforcement
-- and is incremented atomically on order placement (lib/discounts/apply.ts).

CREATE TABLE discounts (
  id                        INTEGER PRIMARY KEY AUTOINCREMENT,

  -- Identity
  name                      TEXT    NOT NULL,                  -- admin-visible label
  description               TEXT,
  code                      TEXT,                              -- NULL for automatic
  code_normalized           TEXT,                              -- UPPER(code) — case-insensitive lookup

  -- Classification
  trigger                   TEXT    NOT NULL,                  -- 'code' | 'automatic'
  type                      TEXT    NOT NULL,                  -- 'percent' | 'flat' | 'free_shipping' | 'bxgy' | 'tiered' | 'freebie'

  -- Type-specific values (sparse — only set what applies)
  value_bps                 INTEGER,                           -- percent (10000 = 100%)
  value_paise               INTEGER,                           -- flat discount amount
  bxgy_buy_qty              INTEGER,
  bxgy_get_qty              INTEGER,
  bxgy_get_discount_bps     INTEGER,                           -- 10000 = 100% off (free)
  tiers_json                TEXT,                              -- [{ min_paise, percent_bps }]
  freebie_product_id        INTEGER REFERENCES products(id) ON DELETE SET NULL,
  freebie_qty               INTEGER NOT NULL DEFAULT 1,

  -- Scope
  scope                     TEXT    NOT NULL DEFAULT 'order',  -- 'order' | 'products' | 'categories' | 'customers'
  scope_json                TEXT,                              -- JSON array: [product_ids] | [category_names] | [emails]

  -- Rules
  min_cart_paise            INTEGER NOT NULL DEFAULT 0,
  usage_limit_total         INTEGER,                           -- NULL = unlimited
  usage_limit_per_customer  INTEGER,                           -- NULL = unlimited
  starts_at                 INTEGER,                           -- unix seconds, NULL = no lower bound
  ends_at                   INTEGER,                           -- unix seconds, NULL = no upper bound
  first_order_only          INTEGER NOT NULL DEFAULT 0,
  stackable                 INTEGER NOT NULL DEFAULT 0,

  -- State
  status                    TEXT    NOT NULL DEFAULT 'active', -- 'active' | 'paused' | 'archived'
  usage_count               INTEGER NOT NULL DEFAULT 0,

  created_at                INTEGER NOT NULL DEFAULT (unixepoch()),
  updated_at                INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX idx_discounts_code    ON discounts(code_normalized);
CREATE INDEX idx_discounts_trigger ON discounts(trigger);
CREATE INDEX idx_discounts_status  ON discounts(status);
CREATE INDEX idx_discounts_dates   ON discounts(starts_at, ends_at);

-- Every successful discount application creates a row. Used for:
--   - enforcing usage_limit_per_customer (count rows by customer_email)
--   - usage reports in the admin
--   - refund accounting later (if we reverse a discount, we'd mark the row)
CREATE TABLE discount_usages (
  id                       INTEGER PRIMARY KEY AUTOINCREMENT,
  discount_id              INTEGER NOT NULL REFERENCES discounts(id) ON DELETE CASCADE,
  order_id                 INTEGER REFERENCES orders(id) ON DELETE SET NULL,
  customer_email           TEXT,
  discount_applied_paise   INTEGER NOT NULL,
  snapshot_type            TEXT    NOT NULL,                    -- discount.type at apply time (immutable)
  snapshot_code            TEXT,                                 -- discount.code at apply time
  snapshot_name            TEXT    NOT NULL,                     -- discount.name at apply time
  created_at               INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX idx_discount_usages_discount ON discount_usages(discount_id);
CREATE INDEX idx_discount_usages_email    ON discount_usages(customer_email);
CREATE INDEX idx_discount_usages_order    ON discount_usages(order_id);

-- Orders already have a `discount_paise` column (from Phase 5a) that accumulates
-- all applied discounts. For per-discount breakdown on historical orders, join
-- via discount_usages.order_id.
