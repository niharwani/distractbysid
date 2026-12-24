-- Catalogue enhancements: managed categories (jewellery / outfits),
-- product variants with colour + size, recommended toggle + rank,
-- testimonials, and variant snapshot columns on order_items.

-- 1. Categories table (replaces the hardcoded enum used in products.category).
--    `kind` splits the UI into two separate admin lists.
CREATE TABLE IF NOT EXISTS categories (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  slug        TEXT NOT NULL UNIQUE,
  name        TEXT NOT NULL,
  kind        TEXT NOT NULL CHECK (kind IN ('jewellery','outfits')) DEFAULT 'jewellery',
  sort        INTEGER NOT NULL DEFAULT 0,
  created_at  INTEGER NOT NULL DEFAULT (unixepoch()),
  updated_at  INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX IF NOT EXISTS idx_categories_kind ON categories(kind, sort);

-- Seed the historical categories. These match the hardcoded set used until now;
-- admin can rename/reclassify/add more from /admin/categories.
INSERT OR IGNORE INTO categories (slug, name, kind, sort) VALUES
  ('bangles',   'Bangles',   'jewellery', 10),
  ('cuffs',     'Cuffs',     'jewellery', 20),
  ('necklaces', 'Necklaces', 'jewellery', 30),
  ('earrings',  'Earrings',  'jewellery', 40),
  ('bundles',   'Bundles',   'jewellery', 50),
  ('bags',      'Bags',      'outfits',   10),
  ('outfits',   'Outfits',   'outfits',   20);

-- 2. Product kind + recommended + rank.
ALTER TABLE products ADD COLUMN category_kind TEXT NOT NULL DEFAULT 'jewellery';
ALTER TABLE products ADD COLUMN is_recommended INTEGER NOT NULL DEFAULT 0;
ALTER TABLE products ADD COLUMN recommended_rank INTEGER NOT NULL DEFAULT 0;

-- Backfill kind from existing category slugs (bags + outfits are outfits-kind;
-- everything else stays jewellery as per the DEFAULT above).
UPDATE products SET category_kind = 'outfits' WHERE category IN ('bags','outfits');

CREATE INDEX IF NOT EXISTS idx_products_recommended ON products(is_recommended, recommended_rank);

-- 3. Variants get colour + size. The pre-existing option_name/option_value
--    columns are unused in production — we keep them for schema stability and
--    add the typed axes alongside.
ALTER TABLE product_variants ADD COLUMN colour TEXT;
ALTER TABLE product_variants ADD COLUMN size   TEXT;

-- 4. Snapshot variant on order_items so historical orders show what was bought.
ALTER TABLE order_items ADD COLUMN variant_id       INTEGER;
ALTER TABLE order_items ADD COLUMN colour_snapshot  TEXT;
ALTER TABLE order_items ADD COLUMN size_snapshot    TEXT;

-- 5. Testimonials. Product-scoped testimonials render on /product/[slug]; the
--    rest render in the home-page testimonials block.
CREATE TABLE IF NOT EXISTS testimonials (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  author_name   TEXT NOT NULL,
  author_handle TEXT,
  author_image  TEXT,
  body          TEXT NOT NULL,
  rating        INTEGER,
  product_id    INTEGER REFERENCES products(id) ON DELETE SET NULL,
  status        TEXT NOT NULL CHECK (status IN ('draft','active','archived')) DEFAULT 'active',
  sort          INTEGER NOT NULL DEFAULT 0,
  created_at    INTEGER NOT NULL DEFAULT (unixepoch()),
  updated_at    INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX IF NOT EXISTS idx_testimonials_status ON testimonials(status, sort);
CREATE INDEX IF NOT EXISTS idx_testimonials_product ON testimonials(product_id);

-- 6. Seed the testimonials home-page block so admins see it alongside the
--    other orderable sections. Disabled by default — enables once content lands.
INSERT INTO home_blocks (kind, position, enabled, content)
SELECT 'testimonials',
       (SELECT COALESCE(MAX(position), 0) + 10 FROM home_blocks),
       0,
       '{"eyebrow":"garden notes","title":"what they''re saying","limit":6}'
WHERE NOT EXISTS (SELECT 1 FROM home_blocks WHERE kind = 'testimonials');
