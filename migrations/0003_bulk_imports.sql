-- Migration number: 0003 	 2026-11-28T17:29:14.255Z
-- Staging table for bulk uploads.
--
-- Flow:
--   1. Admin uploads XLSX/CSV → row inserted with status='pending' and payload = JSON of parsed rows + per-row validation.
--   2. Admin reviews preview + clicks Commit → committer reads payload, writes to products, sets status='committed'.
--   3. Cancel just marks status='cancelled' (keeps row for audit).
--
-- The payload column holds an array of { row: n, action: 'new' | 'update' | 'error', errors: [...], parsed: {...} }.

CREATE TABLE bulk_imports (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  kind          TEXT    NOT NULL DEFAULT 'products',    -- future: 'orders', etc
  status        TEXT    NOT NULL DEFAULT 'pending',     -- pending | committing | committed | cancelled | errored
  filename      TEXT,
  created_by    TEXT    NOT NULL,                       -- admin email (from session)
  rows_total    INTEGER NOT NULL DEFAULT 0,
  rows_new      INTEGER NOT NULL DEFAULT 0,
  rows_updated  INTEGER NOT NULL DEFAULT 0,
  rows_errored  INTEGER NOT NULL DEFAULT 0,
  payload       TEXT    NOT NULL DEFAULT '[]',          -- JSON array of parsed+validated rows
  error         TEXT,                                    -- commit-time error if any
  created_at    INTEGER NOT NULL DEFAULT (unixepoch()),
  committed_at  INTEGER
);
CREATE INDEX idx_bulk_imports_created ON bulk_imports(created_at DESC);
