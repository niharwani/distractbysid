import { inArray } from "drizzle-orm";
import type { Db } from "../db/client";
import { products } from "../db/schema";
import { slugify } from "../db/queries/products";
import { PRODUCT_CATEGORIES, PRODUCT_STATUSES, type RawProductRow, type ValidatedProductRow } from "./types";

function rupeesToPaise(s: string | undefined): number | null {
  if (!s) return null;
  const n = Number.parseFloat(s.replace(/,/g, ""));
  if (!Number.isFinite(n)) return null;
  return Math.round(n * 100);
}

function splitList(s: string | undefined): string[] {
  if (!s) return [];
  return s.split(/[;|\n]/).map((x) => x.trim()).filter(Boolean);
}

export async function validateRows(db: Db, rows: RawProductRow[]): Promise<ValidatedProductRow[]> {
  // Derive slugs we need to check against existing products (for update vs new)
  const candidateSlugs = new Set<string>();
  for (const r of rows) {
    const s = (r.slug || (r.name ? slugify(r.name) : "")).trim();
    if (s) candidateSlugs.add(s);
  }
  const existing = candidateSlugs.size
    ? await db
        .select({ id: products.id, slug: products.slug })
        .from(products)
        .where(inArray(products.slug, Array.from(candidateSlugs)))
    : [];
  const bySlug = new Map(existing.map((e) => [e.slug, e.id]));

  // Track slug collisions *within the uploaded sheet* (duplicate rows)
  const sheetSlugs = new Map<string, number>(); // slug → first row that used it

  const out: ValidatedProductRow[] = [];
  for (const r of rows) {
    const errors: string[] = [];

    const name = (r.name || "").trim();
    if (!name) errors.push("name is required");

    const category = (r.category || "").trim().toLowerCase();
    if (!category) errors.push("category is required");
    else if (!PRODUCT_CATEGORIES.has(category)) {
      errors.push(`unknown category '${category}' — allowed: ${Array.from(PRODUCT_CATEGORIES).join(", ")}`);
    }

    const slug = (r.slug?.trim() ? slugify(r.slug) : slugify(name));
    if (!slug) errors.push("couldn't derive a slug");

    // Within-sheet duplicate check
    if (slug && sheetSlugs.has(slug)) {
      errors.push(`duplicate slug '${slug}' — same as row ${sheetSlugs.get(slug)}`);
    } else if (slug) {
      sheetSlugs.set(slug, r.rowNumber);
    }

    const rawStatus = (r.status || "draft").trim().toLowerCase();
    if (!PRODUCT_STATUSES.has(rawStatus)) {
      errors.push(`unknown status '${rawStatus}' — allowed: draft, active, archived`);
    }
    const status = (PRODUCT_STATUSES.has(rawStatus) ? rawStatus : "draft") as "draft" | "active" | "archived";

    const pricePaise = rupeesToPaise(r.price);
    if (pricePaise == null) errors.push("price is required and must be a number");

    const compareAtPaise = rupeesToPaise(r.compare_at_price);
    if (r.compare_at_price && compareAtPaise == null) {
      errors.push(`compare_at_price '${r.compare_at_price}' must be a number`);
    }

    let stock = Number.parseInt((r.stock || "0").trim(), 10);
    if (!Number.isFinite(stock) || stock < 0) {
      if (r.stock) errors.push(`stock '${r.stock}' must be a non-negative integer`);
      stock = 0;
    }

    // Images — validate URLs are absolute http(s). Static /assets/* is allowed
    // because it still resolves via lib/media/url.ts.
    const urls = splitList(r.images);
    const alts = splitList(r.image_alts);
    const images: { url: string; alt: string | null }[] = [];
    for (let i = 0; i < urls.length; i++) {
      const u = urls[i];
      if (!/^(https?:\/\/|\/)/.test(u)) {
        errors.push(`image '${u}' must start with http(s):// or / (static)`);
        continue;
      }
      images.push({ url: u, alt: alts[i]?.trim() || null });
    }

    const existingId = bySlug.get(slug);

    out.push({
      rowNumber: r.rowNumber,
      action: errors.length > 0 ? "error" : existingId ? "update" : "new",
      errors,
      existingProductId: existingId,
      parsed: {
        slug,
        name,
        category,
        kind:           (r.kind || "").trim() || null,
        description:    (r.description || "").trim() || null,
        status,
        pricePaise:     pricePaise ?? 0,
        compareAtPaise,
        stock,
        note:           (r.note || "").trim() || null,
        seoTitle:       (r.seo_title || "").trim() || null,
        seoDesc:        (r.seo_description || "").trim() || null,
        images,
      },
    });
  }

  return out;
}
