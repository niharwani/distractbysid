-- Seed from the previous static catalogue (lib/products.ts, now obsolete).
-- Safe to re-run: idempotent via ON CONFLICT clauses on the UNIQUE columns.
--
-- Prices are stored in paise. "₹ 2,450" → 245000.

-- ── media_assets ───────────────────────────────────────────────────
-- The 5 images shipped in public/assets. storage_key starts with "/"
-- so lib/media/url.ts serves them as static routes (no R2 round-trip).
INSERT OR IGNORE INTO media_assets (storage_key, mime, alt) VALUES
  ('/assets/8d62826cfdd3d333edd2d915e20e0b86.jpg', 'image/jpeg', 'rose lacquer bangle'),
  ('/assets/957cade635d11b603b04e0d090ceed3c.jpg', 'image/jpeg', 'green enamel peony bangle'),
  ('/assets/0e09bae9dedb3961b93af127335bb61b.jpg', 'image/jpeg', 'teal beaded frame purse'),
  ('/assets/56357ec93dbc6ca04b64f1ecf968c95e.jpg', 'image/jpeg', 'button charm necklace'),
  ('/assets/bc49360a3272662ef17d3e817efad63a.jpg', 'image/jpeg', 'patina hoop earrings');

-- ── products ───────────────────────────────────────────────────────
INSERT OR IGNORE INTO products (slug, name, category, kind, status, price_paise, stock, note) VALUES
  ('rose-lacquer-peony-trio',   'Rose lacquer peony trio',   'bangles',   'set of 3', 'active', 245000, 1, 'just in'),
  ('green-enamel-peony-bangle', 'Green enamel peony bangle', 'bangles',   'single',   'active', 125000, 1, 'last one!'),
  ('black-floral-wood-cuffs',   'Black floral & wood cuffs', 'cuffs',     'set of 3', 'active', 198000, 1, ''),
  ('button-charm-necklace',     'Button charm necklace',     'necklaces', 'single',   'active', 165000, 1, 'just in'),
  ('teal-beaded-frame-purse',   'Teal beaded frame purse',   'bags',      'single',   'active', 320000, 1, 'last one!'),
  ('blue-flower-teal-stack',    'Blue flower & teal stack',  'bangles',   'set of 5', 'active', 210000, 1, ''),
  ('snakeskin-shell-cuffs',     'Snakeskin & shell cuffs',   'cuffs',     'set of 3', 'active', 189000, 1, ''),
  ('patina-hoop-earrings',      'Patina hoop earrings',      'earrings',  'pair',     'active',  95000, 1, 'just in'),
  ('gold-line-lacquer-bangles', 'Gold-line lacquer bangles', 'bangles',   'set of 5', 'active', 275000, 1, ''),
  ('red-wire-bead-necklace',    'Red wire & bead necklace',  'necklaces', 'single',   'active', 140000, 1, ''),
  ('painted-ivory-black-trio',  'Painted ivory & black trio','bangles',   'set of 3', 'active', 220000, 0, 'sold'),
  ('pastel-charm-bracelet',     'Pastel charm bracelet',     'bundles',   'single',   'active', 135000, 1, ''),
  ('animal-print-stack',        'Animal print stack',        'bundles',   'set of 5', 'active', 260000, 1, ''),
  ('candy-resin-stack',         'Candy resin stack',         'bundles',   'set of 6', 'active', 295000, 1, 'just in'),
  ('long-pendant-necklaces',    'Long pendant necklaces',    'necklaces', 'set of 3', 'active', 240000, 1, ''),
  ('tortoise-stripe-resin',     'Tortoise & stripe resin',   'bangles',   'set of 5', 'active', 210000, 0, 'sold');

-- ── product_media — primary image per product (rotated across the 5 assets) ─
INSERT OR IGNORE INTO product_media (product_id, media_id, sort, is_primary)
SELECT p.id, m.id, 0, 1
FROM products p
JOIN media_assets m ON m.storage_key = CASE p.slug
  WHEN 'rose-lacquer-peony-trio'    THEN '/assets/8d62826cfdd3d333edd2d915e20e0b86.jpg'
  WHEN 'green-enamel-peony-bangle'  THEN '/assets/957cade635d11b603b04e0d090ceed3c.jpg'
  WHEN 'black-floral-wood-cuffs'    THEN '/assets/8d62826cfdd3d333edd2d915e20e0b86.jpg'
  WHEN 'button-charm-necklace'      THEN '/assets/56357ec93dbc6ca04b64f1ecf968c95e.jpg'
  WHEN 'teal-beaded-frame-purse'    THEN '/assets/0e09bae9dedb3961b93af127335bb61b.jpg'
  WHEN 'blue-flower-teal-stack'     THEN '/assets/957cade635d11b603b04e0d090ceed3c.jpg'
  WHEN 'snakeskin-shell-cuffs'      THEN '/assets/8d62826cfdd3d333edd2d915e20e0b86.jpg'
  WHEN 'patina-hoop-earrings'       THEN '/assets/bc49360a3272662ef17d3e817efad63a.jpg'
  WHEN 'gold-line-lacquer-bangles'  THEN '/assets/8d62826cfdd3d333edd2d915e20e0b86.jpg'
  WHEN 'red-wire-bead-necklace'     THEN '/assets/56357ec93dbc6ca04b64f1ecf968c95e.jpg'
  WHEN 'painted-ivory-black-trio'   THEN '/assets/8d62826cfdd3d333edd2d915e20e0b86.jpg'
  WHEN 'pastel-charm-bracelet'      THEN '/assets/bc49360a3272662ef17d3e817efad63a.jpg'
  WHEN 'animal-print-stack'         THEN '/assets/957cade635d11b603b04e0d090ceed3c.jpg'
  WHEN 'candy-resin-stack'          THEN '/assets/8d62826cfdd3d333edd2d915e20e0b86.jpg'
  WHEN 'long-pendant-necklaces'     THEN '/assets/56357ec93dbc6ca04b64f1ecf968c95e.jpg'
  WHEN 'tortoise-stripe-resin'      THEN '/assets/957cade635d11b603b04e0d090ceed3c.jpg'
END;
