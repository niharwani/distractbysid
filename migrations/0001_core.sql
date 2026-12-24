-- Migration number: 0001 	 2026-11-28T17:01:15.216Z
-- Phase 1 core schema: products + media library + collections + admin users.
-- Deliberately NOT included yet (later phases):
--   orders, order_items, addresses, customers     (Phase 5)
--   invoices                                      (Phase 6)
--   discounts, discount_usages                    (Phase 7)
--   inventory_log                                 (Phase 8)
--   blog_posts, blog_tags                         (Phase 9)
--   home_blocks                                   (Phase 3)
--
-- Conventions:
--   - INTEGER PRIMARY KEY AUTOINCREMENT on every table
--   - timestamps = INTEGER unixepoch (seconds)
--   - money      = INTEGER paise (never floats)
--   - FKs explicit with ON DELETE behavior

PRAGMA foreign_keys = ON;

-- media_assets — shared across products, blog, home blocks
CREATE TABLE media_assets (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  -- storage_key is either an R2 key (e.g. "products/abc/1.webp") or a
  -- repo-static path (e.g. "/assets/8d62826c.jpg" used for Phase 1 seed).
  -- URL resolution: starts with "/" → serve as-is; else prepend R2_PUBLIC_URL.
  storage_key TEXT    NOT NULL UNIQUE,
  mime        TEXT    NOT NULL DEFAULT 'image/jpeg',
  width       INTEGER,
  height      INTEGER,
  bytes       INTEGER,
  alt         TEXT,
  created_at  INTEGER NOT NULL DEFAULT (unixepoch())
);

-- products
CREATE TABLE products (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  slug              TEXT    NOT NULL UNIQUE,
  name              TEXT    NOT NULL,
  category          TEXT    NOT NULL,  -- bangles, cuffs, necklaces, earrings, bags, bundles, outfits
  kind              TEXT,               -- display label e.g. "set of 3", "single", "pair"
  description       TEXT,
  status            TEXT    NOT NULL DEFAULT 'draft',  -- draft, active, archived
  price_paise       INTEGER NOT NULL DEFAULT 0,
  compare_at_paise  INTEGER,
  stock             INTEGER NOT NULL DEFAULT 0,
  note              TEXT,               -- display: "just in" | "last one!" | "sold" | ""
  seo_title         TEXT,
  seo_desc          TEXT,
  created_at        INTEGER NOT NULL DEFAULT (unixepoch()),
  updated_at        INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX idx_products_category ON products(category);
CREATE INDEX idx_products_status   ON products(status);
CREATE INDEX idx_products_updated  ON products(updated_at DESC);

-- product_media — ordered gallery per product
CREATE TABLE product_media (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id  INTEGER NOT NULL REFERENCES products(id)      ON DELETE CASCADE,
  media_id    INTEGER NOT NULL REFERENCES media_assets(id)  ON DELETE RESTRICT,
  sort        INTEGER NOT NULL DEFAULT 0,
  is_primary  INTEGER NOT NULL DEFAULT 0,  -- 0/1
  UNIQUE(product_id, media_id)
);
CREATE INDEX idx_product_media_product ON product_media(product_id, sort);

-- product_variants — optional per-product (size, color)
CREATE TABLE product_variants (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id    INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  sku           TEXT    UNIQUE,
  option_name   TEXT,                -- "size", "color"
  option_value  TEXT,                -- "S", "rose"
  price_paise   INTEGER,             -- NULL → inherit from products.price_paise
  stock         INTEGER NOT NULL DEFAULT 0,
  sort          INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX idx_variants_product ON product_variants(product_id);

-- collections — curated edits (e.g. "outfits for a garden party")
CREATE TABLE collections (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  slug            TEXT    NOT NULL UNIQUE,
  name            TEXT    NOT NULL,
  description     TEXT,
  cover_media_id  INTEGER REFERENCES media_assets(id) ON DELETE SET NULL,
  status          TEXT    NOT NULL DEFAULT 'draft',
  created_at      INTEGER NOT NULL DEFAULT (unixepoch()),
  updated_at      INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE TABLE collection_products (
  collection_id  INTEGER NOT NULL REFERENCES collections(id) ON DELETE CASCADE,
  product_id     INTEGER NOT NULL REFERENCES products(id)    ON DELETE CASCADE,
  sort           INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (collection_id, product_id)
);

-- admin_users — Firebase UID → role mapping
CREATE TABLE admin_users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  firebase_uid  TEXT    NOT NULL UNIQUE,
  email         TEXT    NOT NULL,
  display_name  TEXT,
  role          TEXT    NOT NULL DEFAULT 'editor',  -- super-admin | admin | editor
  disabled      INTEGER NOT NULL DEFAULT 0,          -- 0/1
  created_at    INTEGER NOT NULL DEFAULT (unixepoch()),
  updated_at    INTEGER NOT NULL DEFAULT (unixepoch())
);

-- Seed the first admin (Firebase user created 2026-11-28)
INSERT INTO admin_users (firebase_uid, email, display_name, role)
VALUES ('cm13uGKdCZeAh74QxDxmhBuORli2', 'designwithnihar@gmail.com', 'Nihar', 'super-admin');
