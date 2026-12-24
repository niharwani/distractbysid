-- Migration number: 0008
-- Phase 9: blog posts + tags.
--
-- Status is draft|published. Scheduled publishing = status='published' with a
-- future `published_at`; the public query gates on `published_at <= now`, so
-- no cron is needed to flip anything.
-- Body is stored as HTML produced by Tiptap (trusted admin source).

CREATE TABLE blog_posts (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  slug            TEXT    NOT NULL UNIQUE,
  title           TEXT    NOT NULL,
  excerpt         TEXT,                                          -- shown on list cards + OG description fallback
  body_html       TEXT    NOT NULL DEFAULT '',
  body_json       TEXT,                                          -- Tiptap JSON doc — kept for round-trip editing fidelity
  cover_url       TEXT,                                          -- external URL today, R2 key later
  cover_alt       TEXT,
  author_name     TEXT,
  reading_minutes INTEGER,
  status          TEXT    NOT NULL DEFAULT 'draft',              -- draft | published
  published_at    INTEGER,                                        -- unix seconds; when set + status='published' + <= now → visible publicly
  seo_title       TEXT,
  seo_desc        TEXT,
  created_at      INTEGER NOT NULL DEFAULT (unixepoch()),
  updated_at      INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX idx_blog_posts_status    ON blog_posts(status);
CREATE INDEX idx_blog_posts_published ON blog_posts(published_at DESC);

CREATE TABLE blog_tags (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  slug        TEXT    NOT NULL UNIQUE,
  name        TEXT    NOT NULL,
  created_at  INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE TABLE blog_post_tags (
  post_id INTEGER NOT NULL REFERENCES blog_posts(id) ON DELETE CASCADE,
  tag_id  INTEGER NOT NULL REFERENCES blog_tags(id)  ON DELETE CASCADE,
  PRIMARY KEY (post_id, tag_id)
);
CREATE INDEX idx_blog_post_tags_tag ON blog_post_tags(tag_id);
