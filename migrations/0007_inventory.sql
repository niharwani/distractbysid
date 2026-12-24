-- Migration number: 0007
-- Phase 8: inventory audit trail + low-stock threshold.
--
-- No separate `reserved_stock` — one-of-one brand, so stock=1 means available.
-- Order placement subtracts, cancel/refund adds back. Every change is logged
-- in stock_events with kind + delta + resulting stock_after + actor/reason.

ALTER TABLE products ADD COLUMN low_stock_threshold INTEGER NOT NULL DEFAULT 1;

CREATE TABLE stock_events (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id    INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  variant_id    INTEGER REFERENCES product_variants(id) ON DELETE SET NULL,
  kind          TEXT    NOT NULL,                            -- 'order_reserve' | 'order_release' | 'admin_adjust' | 'bulk_update' | 'initial' | 'product_edit'
  change        INTEGER NOT NULL,                             -- +/- delta applied
  stock_after   INTEGER NOT NULL,                             -- authoritative snapshot after the change
  order_id      INTEGER REFERENCES orders(id) ON DELETE SET NULL,
  reason        TEXT,
  created_by    TEXT,                                          -- admin email, 'customer', 'system', 'bulk'
  created_at    INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX idx_stock_events_product ON stock_events(product_id, created_at DESC);
CREATE INDEX idx_stock_events_kind    ON stock_events(kind);
CREATE INDEX idx_stock_events_order   ON stock_events(order_id);
