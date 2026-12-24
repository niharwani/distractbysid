import { eq, like } from "drizzle-orm";
import type { Db } from "../db/client";
import { mediaAssets } from "../db/schema";
import { fetchAndConvertToWebp, newR2Key, putWebpToR2 } from "./webp";

export interface MigrateStats {
  attempted: number;
  migrated: number;
  skipped: number;
  errors: { assetId: number; sourceUrl: string; message: string }[];
}

// Look for media_assets whose storage_key still points at an external http(s)
// URL. Convert each to WebP, upload to R2, rewrite the row.
//
// `limit` keeps a single run inside Worker CPU limits. UI reruns until
// `attempted` is 0.
export async function migrateExternalMediaBatch(db: Db, limit = 25): Promise<MigrateStats> {
  const stats: MigrateStats = { attempted: 0, migrated: 0, skipped: 0, errors: [] };

  const rows = await db
    .select({ id: mediaAssets.id, storageKey: mediaAssets.storageKey, alt: mediaAssets.alt })
    .from(mediaAssets)
    .where(like(mediaAssets.storageKey, "http%"))
    .limit(limit);

  stats.attempted = rows.length;

  for (const row of rows) {
    try {
      const url = row.storageKey;
      const result = await fetchAndConvertToWebp(url);
      const key = newR2Key("misc", "webp");
      await putWebpToR2(key, result.bytes, { alt: row.alt ?? undefined });
      await db
        .update(mediaAssets)
        .set({
          storageKey: key,
          mime:       "image/webp",
          width:      result.width,
          height:     result.height,
          bytes:      result.byteLength,
        })
        .where(eq(mediaAssets.id, row.id));
      stats.migrated += 1;
    } catch (err) {
      stats.errors.push({
        assetId:   row.id,
        sourceUrl: row.storageKey,
        message:   err instanceof Error ? err.message : String(err),
      });
      stats.skipped += 1;
    }
  }

  return stats;
}

// How many external URLs still need migration. Used by the UI to show
// progress + decide if another batch is worth running.
export async function countExternalMedia(db: Db): Promise<number> {
  const rows = await db
    .select({ id: mediaAssets.id })
    .from(mediaAssets)
    .where(like(mediaAssets.storageKey, "http%"));
  return rows.length;
}
