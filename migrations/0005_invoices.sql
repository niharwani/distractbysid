-- Migration number: 0005
-- Phase 6a: invoices (domestic GST + international manual upload).
--
-- Invoices are IMMUTABLE once issued. Everything the PDF renders is
-- snapshotted into this row at issue time, so:
--   - Admin edits to the order don't change already-issued invoices
--   - PDFs regenerate on-the-fly from the snapshot (no file storage needed
--     for domestic invoices)
--   - International uploads just carry a URL (today an external URL, later
--     an R2 key after Phase 4b)

CREATE TABLE invoices (
  id                 INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id           INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  invoice_number     TEXT    NOT NULL UNIQUE,                 -- "DT-INV-000001"
  kind               TEXT    NOT NULL,                        -- 'domestic_gst' | 'international'

  -- Snapshotted customer + address (JSON blobs for easy render)
  issued_at          INTEGER NOT NULL DEFAULT (unixepoch()),
  customer_name      TEXT    NOT NULL,
  customer_email     TEXT    NOT NULL,
  customer_phone     TEXT,
  ship_address_json  TEXT    NOT NULL,                        -- full address snapshot

  -- Snapshotted items (JSON array of { name, kind, qty, unit_price_paise, subtotal_paise })
  items_json         TEXT    NOT NULL,

  -- Snapshotted totals (paise, except gst_rate which is a percent)
  subtotal_paise     INTEGER NOT NULL,
  shipping_paise     INTEGER NOT NULL DEFAULT 0,
  discount_paise     INTEGER NOT NULL DEFAULT 0,
  gst_rate_bps       INTEGER NOT NULL DEFAULT 0,              -- GST rate in basis points (300 = 3%)
  is_interstate      INTEGER NOT NULL DEFAULT 0,              -- 0 = intrastate (CGST+SGST), 1 = interstate (IGST)
  cgst_paise         INTEGER NOT NULL DEFAULT 0,
  sgst_paise         INTEGER NOT NULL DEFAULT 0,
  igst_paise         INTEGER NOT NULL DEFAULT 0,
  total_paise        INTEGER NOT NULL,
  currency           TEXT    NOT NULL DEFAULT 'INR',

  -- International only: PDF reference. Today an external URL, later an R2 key.
  external_pdf_key   TEXT,

  -- Email send tracking
  last_sent_at       INTEGER,
  last_sent_to       TEXT,
  send_count         INTEGER NOT NULL DEFAULT 0,
  last_send_error    TEXT,

  notes              TEXT,
  created_at         INTEGER NOT NULL DEFAULT (unixepoch()),
  updated_at         INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX idx_invoices_order    ON invoices(order_id);
CREATE INDEX idx_invoices_issued   ON invoices(issued_at DESC);
CREATE INDEX idx_invoices_kind     ON invoices(kind);
