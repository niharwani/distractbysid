import { and, eq, sql } from "drizzle-orm";
import type { Db } from "../db/client";
import { mediaAssets, productMedia, products, stockEvents } from "../db/schema";
import { fetchAndConvertToWebp, isR2Key, newR2Key, putWebpToR2 } from "../media/webp";
import type { ValidatedProductRow } from "./types";

export interface CommitSummary {
  inserted: number;
  updated: number;
  mediaAttached: number;
  errors: { row: number; message: string }[];
}

export interface CommitOptions {
  // When true, fetches any external http(s) image URL on the row, converts to
  // WebP, uploads to R2, and stores the R2 key as storage_key. When false
  // (legacy path), the raw URL is stored as-is — callers must migrate later
  // via /admin/media-migration.
  etlImages?: boolean;
  // Cache of URL → R2 key, scoped to a single commit run. Avoids re-fetching
  // the same URL when it appears across rows in a chunked commit.
  etlCache?: Map<string, string>;
}

// Idempotent-ish commit: slug collisions become updates, errored rows are skipped.
// Media attached is additive — existing product media is kept; new URLs are added
// (dedup'd per storage_key via the media_assets UNIQUE index).
export async function commitValidatedRows(
  db: Db,
  rows: ValidatedProductRow[],
  opts: CommitOptions = {}
): Promise<CommitSummary> {
  const summary: CommitSummary = { inserted: 0, updated: 0, mediaAttached: 0, errors: [] };
  const cache = opts.etlCache ?? new Map<string, string>();

  for (const row of rows) {
    if (row.action === "error") continue;

    try {
      let productId: number;

      if (row.action === "update" && row.existingProductId) {
        const [prev] = await db.select({ stock: products.stock }).from(products).where(eq(products.id, row.existingProductId));
        await db
          .update(products)
          .set({
            slug:           row.parsed.slug,
            name:           row.parsed.name,
            category:       row.parsed.category,
            kind:           row.parsed.kind,
            description:    row.parsed.description,
            status:         row.parsed.status,
            pricePaise:     row.parsed.pricePaise,
            compareAtPaise: row.parsed.compareAtPaise,
            stock:          row.parsed.stock,
            note:           row.parsed.note,
            seoTitle:       row.parsed.seoTitle,
            seoDesc:        row.parsed.seoDesc,
            updatedAt:      sql`(unixepoch())`,
          })
          .where(eq(products.id, row.existingProductId));
        productId = row.existingProductId;
        if (prev && prev.stock !== row.parsed.stock) {
          await db.insert(stockEvents).values({
            productId,
            kind:       "bulk_update",
            change:     row.parsed.stock - prev.stock,
            stockAfter: row.parsed.stock,
            reason:     "Bulk upload",
            createdBy:  "bulk",
          });
        }
        summary.updated += 1;
      } else {
        const inserted = await db
          .insert(products)
          .values({
            slug:           row.parsed.slug,
            name:           row.parsed.name,
            category:       row.parsed.category,
            kind:           row.parsed.kind,
            description:    row.parsed.description,
            status:         row.parsed.status,
            pricePaise:     row.parsed.pricePaise,
            compareAtPaise: row.parsed.compareAtPaise,
            stock:          row.parsed.stock,
            note:           row.parsed.note,
            seoTitle:       row.parsed.seoTitle,
            seoDesc:        row.parsed.seoDesc,
          })
          .returning({ id: products.id });
        productId = inserted[0].id;
        if (row.parsed.stock > 0) {
          await db.insert(stockEvents).values({
            productId,
            kind:       "initial",
            change:     row.parsed.stock,
            stockAfter: row.parsed.stock,
            reason:     "Created via bulk upload",
            createdBy:  "bulk",
          });
        }
        summary.inserted += 1;
      }

      // Attach images (if any). First image becomes primary when the product
      // has no primary yet.
      for (let i = 0; i < row.parsed.images.length; i++) {
        const img = row.parsed.images[i];

        let storageKey = img.url;
        let mime       = inferMime(img.url);
        let width:  number | undefined;
        let height: number | undefined;
        let bytes:  number | undefined;

        // ETL: external http(s) URL → fetch → WebP → R2 → use R2 key.
        // Static /assets paths or already-R2 keys bypass ETL.
        if (opts.etlImages && /^https?:\/\//i.test(img.url) && !isR2Key(img.url)) {
          try {
            const cached = cache.get(img.url);
            if (cached) {
              storageKey = cached;
              mime = "image/webp";
            } else {
              const result = await fetchAndConvertToWebp(img.url);
              const key = newR2Key("bulk", "webp");
              await putWebpToR2(key, result.bytes, { alt: img.alt ?? undefined });
              cache.set(img.url, key);
              storageKey = key;
              mime = "image/webp";
              width = result.width;
              height = result.height;
              bytes = result.byteLength;
            }
          } catch (err) {
            summary.errors.push({
              row:     row.rowNumber,
              message: `image ETL '${img.url}' → ${err instanceof Error ? err.message : String(err)}`,
            });
            continue;
          }
        }

        let mediaId: number;
        const existing = await db.query.mediaAssets.findFirst({ where: eq(mediaAssets.storageKey, storageKey) });
        if (existing) {
          mediaId = existing.id;
          if (img.alt && img.alt !== existing.alt) {
            await db.update(mediaAssets).set({ alt: img.alt }).where(eq(mediaAssets.id, mediaId));
          }
        } else {
          const inserted = await db
            .insert(mediaAssets)
            .values({ storageKey, mime, alt: img.alt, width, height, bytes })
            .returning({ id: mediaAssets.id });
          mediaId = inserted[0].id;
        }

        const already = await db.query.productMedia.findFirst({
          where: and(eq(productMedia.productId, productId), eq(productMedia.mediaId, mediaId)),
        });
        if (already) continue;

        const [{ maxSort }] = await db
          .select({ maxSort: sql<number>`coalesce(max(${productMedia.sort}), -1)` })
          .from(productMedia)
          .where(eq(productMedia.productId, productId));
        const [{ hasPrimary }] = await db
          .select({ hasPrimary: sql<number>`count(*)` })
          .from(productMedia)
          .where(and(eq(productMedia.productId, productId), eq(productMedia.isPrimary, 1)));

        await db.insert(productMedia).values({
          productId,
          mediaId,
          sort: Number(maxSort) + 1,
          isPrimary: Number(hasPrimary) === 0 ? 1 : 0,
        });
        summary.mediaAttached += 1;
      }
    } catch (err) {
      summary.errors.push({
        row: row.rowNumber,
        message: err instanceof Error ? err.message : String(err),
      });
    }
  }

  return summary;
}

function inferMime(urlOrKey: string): string {
  const ext = urlOrKey.split("?")[0].split(".").pop()?.toLowerCase();
  switch (ext) {
    case "webp": return "image/webp";
    case "png":  return "image/png";
    case "gif":  return "image/gif";
    case "avif": return "image/avif";
    case "svg":  return "image/svg+xml";
    default:     return "image/jpeg";
  }
}
