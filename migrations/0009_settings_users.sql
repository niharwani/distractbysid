-- Migration number: 0009
-- Phase 11: settings + audit log.
--
-- store_settings is key→value; unknown keys read from a DEFAULTS constant at
-- app layer. This lets us add new settings in code without a schema change.
-- All values are TEXT; numeric settings (paise amounts, rate basis points)
-- are parsed by the lib/settings reader.

CREATE TABLE store_settings (
  key         TEXT    PRIMARY KEY,
  value       TEXT    NOT NULL DEFAULT '',
  updated_at  INTEGER NOT NULL DEFAULT (unixepoch()),
  updated_by  TEXT
);

-- Generic audit trail for admin mutations that don't already have their own log
-- (order_events / stock_events / discount_usages handle their domains).
CREATE TABLE admin_audit_log (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  actor_email     TEXT    NOT NULL,
  action          TEXT    NOT NULL,                  -- 'settings.update' | 'user.invite' | 'user.role_change' | ...
  resource_kind   TEXT,                               -- 'settings' | 'admin_user' | ...
  resource_id     TEXT,                               -- id or key reference
  summary         TEXT    NOT NULL,                   -- human-readable one-liner
  details_json    TEXT,                               -- optional structured data (changed fields, old/new values)
  created_at      INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX idx_audit_log_created ON admin_audit_log(created_at DESC);
CREATE INDEX idx_audit_log_actor   ON admin_audit_log(actor_email);
CREATE INDEX idx_audit_log_action  ON admin_audit_log(action);
