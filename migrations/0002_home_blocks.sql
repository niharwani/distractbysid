-- Migration number: 0002 	 2026-11-28T17:20:24.215Z
-- Home-page CMS: ordered, typed, enable-togglable content blocks.
--
--   kind       -- one of the predefined block kinds (hero, category_grid,
--                 freshly_picked, outfits_teaser, tenets). Not unique —
--                 admin can add multiple instances of the same kind.
--   position   -- ascending sort order (gaps allowed, uses 10/20/30 defaults)
--   enabled    -- 0 = hidden from storefront, 1 = rendered
--   content    -- JSON blob, shape depends on `kind`. See lib/home-blocks/types.ts.
--
-- Rendering: app/page.tsx orders by position ASC where enabled=1, then renders
-- the matching component per kind. Unknown kinds are skipped silently so a
-- future migration that deprecates a kind can't break production.

CREATE TABLE home_blocks (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  kind        TEXT    NOT NULL,
  position    INTEGER NOT NULL,
  enabled     INTEGER NOT NULL DEFAULT 1,
  content     TEXT    NOT NULL DEFAULT '{}',
  created_at  INTEGER NOT NULL DEFAULT (unixepoch()),
  updated_at  INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX idx_home_blocks_position ON home_blocks(position);
