import type { Config } from "drizzle-kit";

// Used by `drizzle-kit generate` to produce SQL from `lib/db/schema.ts`.
// Output writes to `migrations/` — the same folder wrangler reads from.
// Schema file is added in Phase 1.
export default {
  schema: "./lib/db/schema.ts",
  out: "./migrations",
  dialect: "sqlite",
  driver: "d1-http",
  // D1 credentials for `drizzle-kit push` / studio — not required to generate SQL.
  // dbCredentials filled in Phase 1 when we actually need push/studio.
} satisfies Config;
