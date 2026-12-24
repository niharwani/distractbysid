-- Seed the default home page layout: one block per kind, in design order.
-- Idempotent: only inserts if the kind row doesn't already exist, so running
-- again after admin has customised the page is safe.

INSERT INTO home_blocks (kind, position, enabled, content)
SELECT 'hero', 10, 1, json_object(
  'eyebrow',              'once upon a bangle…',
  'title_lead',           'a little garden of',
  'title_em',             'vintage',
  'title_trail',          'treasures',
  'body',                 'Hand-painted bangles, beaded purses, charm necklaces and now outfits — each found, sketched into the collection and sent to just one home.',
  'cta_primary_label',    'SHOP THE DRAWER',
  'cta_primary_href',     '/shop',
  'cta_secondary_label',  'SHOP OUTFITS',
  'cta_secondary_href',   '/outfits',
  'images',               json_array(
    json_object('src', '/assets/0e09bae9dedb3961b93af127335bb61b.jpg', 'caption', 'beaded purse ~ one of one', 'tone', 'moss', 'size', 280),
    json_object('src', '/assets/8d62826cfdd3d333edd2d915e20e0b86.jpg', 'caption', 'just in!',                 'tone', 'rose', 'size', 340),
    json_object('src', '/assets/957cade635d11b603b04e0d090ceed3c.jpg', 'caption', 'the last peony one',       'tone', 'moss', 'size', 280)
  )
)
WHERE NOT EXISTS (SELECT 1 FROM home_blocks WHERE kind = 'hero');

INSERT INTO home_blocks (kind, position, enabled, content)
SELECT 'category_grid', 20, 1, json_object(
  'eyebrow',    'wander the garden',
  'title',      'shop by treasure',
  'categories', json_array(
    json_object('name', 'bangles',   'img', '/assets/8d62826cfdd3d333edd2d915e20e0b86.jpg', 'mat', '#f4e1dc', 'href', '/shop?cat=bangles'),
    json_object('name', 'cuffs',     'img', '/assets/957cade635d11b603b04e0d090ceed3c.jpg', 'mat', '#e6ecd3', 'href', '/shop?cat=cuffs'),
    json_object('name', 'necklaces', 'img', '/assets/56357ec93dbc6ca04b64f1ecf968c95e.jpg', 'mat', '#f4e1dc', 'href', '/shop?cat=necklaces'),
    json_object('name', 'earrings',  'img', '/assets/bc49360a3272662ef17d3e817efad63a.jpg', 'mat', '#e6ecd3', 'href', '/shop?cat=earrings'),
    json_object('name', 'bags',      'img', '/assets/0e09bae9dedb3961b93af127335bb61b.jpg', 'mat', '#f4e1dc', 'href', '/shop?cat=bags'),
    json_object('name', 'bundles',   'img', '/assets/8d62826cfdd3d333edd2d915e20e0b86.jpg', 'mat', '#e6ecd3', 'href', '/shop?cat=bundles')
  )
)
WHERE NOT EXISTS (SELECT 1 FROM home_blocks WHERE kind = 'category_grid');

INSERT INTO home_blocks (kind, position, enabled, content)
SELECT 'freshly_picked', 30, 1, json_object(
  'eyebrow',        'freshly picked',
  'title',          'just in',
  'view_all_label', 'VIEW ALL',
  'view_all_href',  '/shop',
  'limit',          4
)
WHERE NOT EXISTS (SELECT 1 FROM home_blocks WHERE kind = 'freshly_picked');

INSERT INTO home_blocks (kind, position, enabled, content)
SELECT 'outfits_teaser', 40, 1, json_object(
  'tagline',      'new! →',
  'title_lead',   'outfits for a',
  'title_em',     'garden party',
  'body',         'Vintage dresses, blouses and sets — each styled with the bangles and bags that belong with it. Shop the whole look or just the piece you love.',
  'cta_label',    'EXPLORE OUTFITS',
  'cta_href',     '/outfits',
  'placeholders', json_array(
    json_object('bg', 'var(--surface-blush)',    'height', 300, 'fill', '#e3a6b2'),
    json_object('bg', 'var(--surface-pistachio)', 'height', 360, 'fill', '#9bb08a'),
    json_object('bg', 'var(--surface-blush)',    'height', 300, 'fill', '#fbf5ee')
  )
)
WHERE NOT EXISTS (SELECT 1 FROM home_blocks WHERE kind = 'outfits_teaser');

INSERT INTO home_blocks (kind, position, enabled, content)
SELECT 'tenets', 50, 1, json_object(
  'tenets', json_array(
    json_object('title', 'one of one',      'body', 'Every piece is single. Once it''s gone, it''s gone.'),
    json_object('title', 'wrapped by hand', 'body', 'Dispatch in 7–10 days. No urgent orders, please.'),
    json_object('title', 'bundles',         'body', 'Can''t choose? Ask for a stack picked around your colours.')
  )
)
WHERE NOT EXISTS (SELECT 1 FROM home_blocks WHERE kind = 'tenets');
