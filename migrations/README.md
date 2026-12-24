# Migrations

D1 migrations managed via Wrangler.

## Commands

```bash
# Apply to local D1 (used by `wrangler dev` / `cf:preview`)
npx wrangler d1 migrations apply distract-db --local

# Apply to remote D1 (production)
npx wrangler d1 migrations apply distract-db --remote

# Create a new migration
npx wrangler d1 migrations create distract-db <name>
```

## Convention

- One file per migration, numbered `NNNN_<name>.sql`.
- Never edit a migration that has been applied to production — write a new one.
- Keep each file focused on one logical change (new table, new column, data backfill).

## Status

Phase 1 writes `0001_core.sql` (products, media, orders, etc). For now the folder is scaffolded and wired up in `wrangler.jsonc`.
