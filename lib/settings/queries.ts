import { eq, sql } from "drizzle-orm";
import type { Db } from "../db/client";
import { storeSettings } from "../db/schema";
import { SETTINGS_DEFAULTS, type SettingKey, type Settings } from "./types";

// Read all settings, merging DB rows over the compiled defaults.
// Numeric keys (*_paise, *_bps) are coerced from TEXT.
export async function getSettings(db: Db): Promise<Settings> {
  const rows = await db.select().from(storeSettings);
  const result: Record<string, unknown> = { ...(SETTINGS_DEFAULTS as unknown as Record<string, unknown>) };

  for (const r of rows) {
    const key = r.key as SettingKey;
    if (!(key in SETTINGS_DEFAULTS)) continue;
    const defaultVal = (SETTINGS_DEFAULTS as unknown as Record<string, unknown>)[key];
    if (typeof defaultVal === "number") {
      const n = Number(r.value);
      result[key] = Number.isFinite(n) ? n : defaultVal;
    } else {
      result[key] = r.value || defaultVal;
    }
  }
  return result as unknown as Settings;
}

// Partial-patch: set or update only the keys provided. Values are stored as
// TEXT; numeric settings should be String()-ified by the caller.
export async function updateSettings(
  db: Db,
  patch: Partial<Record<SettingKey, string | number>>,
  actorEmail: string
): Promise<void> {
  const keys = Object.keys(patch) as SettingKey[];
  for (const key of keys) {
    const rawVal = patch[key];
    if (rawVal === undefined) continue;
    const value = String(rawVal);

    // Upsert — insert if missing, else update.
    const existing = await db.select().from(storeSettings).where(eq(storeSettings.key, key)).limit(1);
    if (existing[0]) {
      await db
        .update(storeSettings)
        .set({ value, updatedAt: sql`(unixepoch())`, updatedBy: actorEmail })
        .where(eq(storeSettings.key, key));
    } else {
      await db.insert(storeSettings).values({ key, value, updatedBy: actorEmail });
    }
  }
}
