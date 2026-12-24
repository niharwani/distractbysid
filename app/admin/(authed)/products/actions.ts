"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, desc, eq, sql } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import { mediaAssets, productMedia, products, productVariants } from "@/lib/db/schema";
import { requireAdmin } from "@/lib/auth/require-admin";
import { slugify } from "@/lib/db/queries/products";
import { setStock } from "@/lib/inventory/adjust";

// ─── helpers ──────────────────────────────────────────────────────

// Storefront paths that may show stale product data after any mutation.
// Not every mutation touches all paths (e.g. attaching media only affects
// one product + the shop grid), but revalidating all is cheap and keeps the
// invalidation logic in one place.
function revalidateStorefront(slug?: string) {
  revalidatePath("/");
  revalidatePath("/shop");
  if (slug) revalidatePath(`/product/${slug}`);
}

function readString(fd: FormData, key: string): string {
  const v = fd.get(key);
  return typeof v === "string" ? v.trim() : "";
}
function readOptionalString(fd: FormData, key: string): string | null {
  const v = readString(fd, key);
  return v ? v : null;
}
function readInt(fd: FormData, key: string, fallback = 0): number {
  const v = readString(fd, key);
  const n = Number.parseInt(v, 10);
  return Number.isFinite(n) ? n : fallback;
}
function readOptionalInt(fd: FormData, key: string): number | null {
  const v = readString(fd, key);
  if (!v) return null;
  const n = Number.parseInt(v, 10);
  return Number.isFinite(n) ? n : null;
}
function rupeesToPaise(rupees: string): number {
  const n = Number.parseFloat(rupees.replace(/,/g, ""));
  return Number.isFinite(n) ? Math.round(n * 100) : 0;
}

// ─── product CRUD ─────────────────────────────────────────────────

export async function createProduct(fd: FormData): Promise<void> {
  await requireAdmin();
  const db = await getDb();

  const name     = readString(fd, "name");
  const slugRaw  = readString(fd, "slug");
  const category = readString(fd, "category");
  const categoryKind = (readString(fd, "category_kind") || "jewellery") as "jewellery" | "outfits";
  if (!name || !category) throw new Error("name and category are required");

  const slug = slugRaw ? slugify(slugRaw) : slugify(name);
  const initialStock = readInt(fd, "stock", 0);

  const result = await db
    .insert(products)
    .values({
      slug,
      name,
      category,
      categoryKind,
      kind:           readOptionalString(fd, "kind"),
      description:    readOptionalString(fd, "description"),
      status:         (readString(fd, "status") || "draft") as "draft" | "active" | "archived",
      pricePaise:     rupeesToPaise(readString(fd, "price_rupees")),
      compareAtPaise: fd.get("compare_at_rupees") ? rupeesToPaise(readString(fd, "compare_at_rupees")) : null,
      stock:              initialStock,
      lowStockThreshold:  readInt(fd, "low_stock_threshold", 1),
      isRecommended:   fd.get("is_recommended") ? 1 : 0,
      recommendedRank: readInt(fd, "recommended_rank", 0),
      note:           readOptionalString(fd, "note"),
      seoTitle:       readOptionalString(fd, "seo_title"),
      seoDesc:        readOptionalString(fd, "seo_desc"),
    })
    .returning({ id: products.id });

  // Seed the stock history
  if (initialStock > 0) {
    await db.insert((await import("@/lib/db/schema")).stockEvents).values({
      productId:  result[0].id,
      kind:       "initial",
      change:     initialStock,
      stockAfter: initialStock,
      reason:     "Product created",
      createdBy:  (await requireAdmin()).email,
    });
  }

  revalidatePath("/admin/products");
  revalidateStorefront(slug);
  redirect(`/admin/products/${result[0].id}`);
}

export async function updateProduct(id: number, fd: FormData): Promise<void> {
  const session = await requireAdmin();
  const db = await getDb();

  try {
    const name     = readString(fd, "name");
    const slugRaw  = readString(fd, "slug");
    const category = readString(fd, "category");
    const categoryKind = (readString(fd, "category_kind") || "jewellery") as "jewellery" | "outfits";
    if (!name || !category) throw new Error("name and category are required");

    const newStock = readInt(fd, "stock", 0);
    const newSlug  = slugRaw ? slugify(slugRaw) : slugify(name);

    // Update everything EXCEPT stock; stock goes via setStock so it's audited.
    await db
      .update(products)
      .set({
        slug:           newSlug,
        name,
        category,
        categoryKind,
        kind:           readOptionalString(fd, "kind"),
        description:    readOptionalString(fd, "description"),
        status:         (readString(fd, "status") || "draft") as "draft" | "active" | "archived",
        pricePaise:     rupeesToPaise(readString(fd, "price_rupees")),
        compareAtPaise: fd.get("compare_at_rupees") ? rupeesToPaise(readString(fd, "compare_at_rupees")) : null,
        lowStockThreshold: readInt(fd, "low_stock_threshold", 1),
        isRecommended:   fd.get("is_recommended") ? 1 : 0,
        recommendedRank: readInt(fd, "recommended_rank", 0),
        note:           readOptionalString(fd, "note"),
        seoTitle:       readOptionalString(fd, "seo_title"),
        seoDesc:        readOptionalString(fd, "seo_desc"),
        updatedAt:      sql`(unixepoch())`,
      })
      .where(eq(products.id, id));

    // Stock audited separately. Tolerate audit failures — the main save already
    // succeeded and we don't want to surface a 500 for a side-effect.
    try {
      await setStock(db, {
        productId: id,
        newStock,
        kind:      "product_edit",
        reason:    "Stock set via product edit",
        createdBy: session.email,
      });
    } catch (err) {
      console.error("[updateProduct] stock audit failed:", err);
    }

    revalidatePath("/admin/products");
    revalidatePath(`/admin/products/${id}`);
    revalidateStorefront(newSlug);
  } catch (err) {
    // Server Actions swallow thrown errors in the browser — log here so
    // wrangler tail shows us what went wrong.
    console.error("[updateProduct] failed:", err);
    throw err;
  }

  // Explicit redirect so the client clearly knows the save committed and
  // the fresh data renders. Without this, a no-op visual change (same values)
  // looks indistinguishable from a silent failure.
  redirect(`/admin/products/${id}?saved=1`);
}

export async function deleteProduct(id: number): Promise<void> {
  await requireAdmin();
  const db = await getDb();

  const toDelete = await db.query.products.findFirst({ where: eq(products.id, id) });
  await db.delete(products).where(eq(products.id, id));
  revalidatePath("/admin/products");
  revalidateStorefront(toDelete?.slug);
  redirect("/admin/products");
}

export async function duplicateProduct(id: number): Promise<void> {
  await requireAdmin();
  const db = await getDb();

  const src = await db.query.products.findFirst({ where: eq(products.id, id) });
  if (!src) throw new Error("product not found");

  let suffix = 2;
  let candidate = `${src.slug}-copy`;
  while (await db.query.products.findFirst({ where: eq(products.slug, candidate) })) {
    candidate = `${src.slug}-copy-${suffix++}`;
  }

  const inserted = await db
    .insert(products)
    .values({
      slug:           candidate,
      name:           `${src.name} (copy)`,
      category:       src.category,
      kind:           src.kind,
      description:    src.description,
      status:         "draft",
      pricePaise:     src.pricePaise,
      compareAtPaise: src.compareAtPaise,
      stock:          0,
      note:           src.note,
      seoTitle:       src.seoTitle,
      seoDesc:        src.seoDesc,
    })
    .returning({ id: products.id });

  // Copy media associations (same asset references, same order)
  const srcMedia = await db.select().from(productMedia).where(eq(productMedia.productId, id));
  if (srcMedia.length) {
    await db.insert(productMedia).values(
      srcMedia.map((m) => ({
        productId: inserted[0].id,
        mediaId:   m.mediaId,
        sort:      m.sort,
        isPrimary: m.isPrimary,
      }))
    );
  }

  revalidatePath("/admin/products");
  revalidateStorefront(candidate);
  redirect(`/admin/products/${inserted[0].id}`);
}

// ─── media ────────────────────────────────────────────────────────

export async function attachMediaByUrl(productId: number, fd: FormData): Promise<void> {
  await requireAdmin();
  const db = await getDb();

  const url = readString(fd, "url");
  const alt = readOptionalString(fd, "alt");
  if (!url) throw new Error("URL is required");
  if (!/^https?:\/\//i.test(url)) throw new Error("URL must start with http:// or https://");

  await attachAssetByStorageKey(db, productId, url, alt, inferMime(url));

  revalidatePath(`/admin/products/${productId}`);
  const p = await db.query.products.findFirst({ where: eq(products.id, productId) });
  revalidateStorefront(p?.slug);
}

// Attach an already-uploaded R2 object to a product. Called from the drag-drop
// upload UI after /api/admin/media/upload returns a storage key.
export async function attachUploadedMedia(productId: number, storageKey: string, alt: string | null): Promise<void> {
  await requireAdmin();
  const db = await getDb();

  if (!storageKey) throw new Error("storageKey is required");

  await attachAssetByStorageKey(db, productId, storageKey, alt ?? null, "image/webp");

  revalidatePath(`/admin/products/${productId}`);
  const p = await db.query.products.findFirst({ where: eq(products.id, productId) });
  revalidateStorefront(p?.slug);
}

async function attachAssetByStorageKey(
  db: Awaited<ReturnType<typeof getDb>>,
  productId: number,
  storageKey: string,
  alt: string | null,
  mime: string
): Promise<void> {
  let assetId: number;
  const existing = await db.query.mediaAssets.findFirst({ where: eq(mediaAssets.storageKey, storageKey) });
  if (existing) {
    assetId = existing.id;
    if (alt && alt !== existing.alt) {
      await db.update(mediaAssets).set({ alt }).where(eq(mediaAssets.id, assetId));
    }
  } else {
    const inserted = await db
      .insert(mediaAssets)
      .values({ storageKey, mime, alt })
      .returning({ id: mediaAssets.id });
    assetId = inserted[0].id;
  }

  // Dedup per (product, media) — UNIQUE index would raise anyway, but a silent
  // short-circuit is kinder than an error.
  const already = await db.query.productMedia.findFirst({
    where: and(eq(productMedia.productId, productId), eq(productMedia.mediaId, assetId)),
  });
  if (already) return;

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
    mediaId:   assetId,
    sort:      Number(maxSort) + 1,
    isPrimary: Number(hasPrimary) === 0 ? 1 : 0,
  });
}

export async function detachMedia(productMediaId: number, productId: number): Promise<void> {
  await requireAdmin();
  const db = await getDb();

  const row = await db.query.productMedia.findFirst({ where: eq(productMedia.id, productMediaId) });
  if (!row) return;

  await db.delete(productMedia).where(eq(productMedia.id, productMediaId));

  // If we removed the primary, promote the lowest-sort remaining as primary
  if (row.isPrimary) {
    const next = await db.query.productMedia.findFirst({
      where: eq(productMedia.productId, productId),
      orderBy: (pm, { asc }) => [asc(pm.sort)],
    });
    if (next) {
      await db.update(productMedia).set({ isPrimary: 1 }).where(eq(productMedia.id, next.id));
    }
  }

  revalidatePath(`/admin/products/${productId}`);
  const p = await db.query.products.findFirst({ where: eq(products.id, productId) });
  revalidateStorefront(p?.slug);
}

export async function setPrimaryMedia(productMediaId: number, productId: number): Promise<void> {
  await requireAdmin();
  const db = await getDb();

  await db.update(productMedia).set({ isPrimary: 0 }).where(eq(productMedia.productId, productId));
  await db.update(productMedia).set({ isPrimary: 1 }).where(eq(productMedia.id, productMediaId));
  revalidatePath(`/admin/products/${productId}`);
  const p = await db.query.products.findFirst({ where: eq(products.id, productId) });
  revalidateStorefront(p?.slug);
}

// ─── variants ─────────────────────────────────────────────────────

export async function addVariant(productId: number, fd: FormData): Promise<void> {
  await requireAdmin();
  const db = await getDb();

  const colour = readOptionalString(fd, "colour");
  const size   = readOptionalString(fd, "size");
  if (!colour && !size) throw new Error("a variant needs at least colour or size");

  const [{ maxSort }] = await db
    .select({ maxSort: sql<number>`coalesce(max(${productVariants.sort}), 0)` })
    .from(productVariants)
    .where(eq(productVariants.productId, productId));

  await db.insert(productVariants).values({
    productId,
    colour,
    size,
    sku:        readOptionalString(fd, "sku"),
    pricePaise: fd.get("price_rupees") ? rupeesToPaise(readString(fd, "price_rupees")) : null,
    stock:      readInt(fd, "stock", 0),
    sort:       Number(maxSort) + 10,
  });

  revalidatePath(`/admin/products/${productId}`);
  const p = await db.query.products.findFirst({ where: eq(products.id, productId) });
  revalidateStorefront(p?.slug);
}

export async function updateVariant(variantId: number, productId: number, fd: FormData): Promise<void> {
  await requireAdmin();
  const db = await getDb();

  await db.update(productVariants).set({
    colour:     readOptionalString(fd, "colour"),
    size:       readOptionalString(fd, "size"),
    sku:        readOptionalString(fd, "sku"),
    pricePaise: fd.get("price_rupees") ? rupeesToPaise(readString(fd, "price_rupees")) : null,
    stock:      readInt(fd, "stock", 0),
  }).where(eq(productVariants.id, variantId));

  revalidatePath(`/admin/products/${productId}`);
  const p = await db.query.products.findFirst({ where: eq(products.id, productId) });
  revalidateStorefront(p?.slug);
}

export async function deleteVariant(variantId: number, productId: number): Promise<void> {
  await requireAdmin();
  const db = await getDb();
  await db.delete(productVariants).where(eq(productVariants.id, variantId));
  revalidatePath(`/admin/products/${productId}`);
  const p = await db.query.products.findFirst({ where: eq(products.id, productId) });
  revalidateStorefront(p?.slug);
}

// ─── bulk edit ────────────────────────────────────────────────────

export async function bulkUpdateProducts(fd: FormData): Promise<void> {
  await requireAdmin();
  const db = await getDb();

  const ids = fd.getAll("id").map((v) => Number.parseInt(String(v), 10)).filter(Number.isFinite);
  if (ids.length === 0) return;

  const newStatus   = readString(fd, "new_status");
  const newCategory = readString(fd, "new_category");

  const patch: Record<string, unknown> = { updatedAt: sql`(unixepoch())` };
  if (newStatus && ["draft", "active", "archived"].includes(newStatus)) patch.status = newStatus;
  if (newCategory) patch.category = newCategory;

  if (Object.keys(patch).length === 1) return; // only updatedAt — no-op

  // Drizzle's `in` operator
  const { inArray } = await import("drizzle-orm");
  await db.update(products).set(patch).where(inArray(products.id, ids));

  revalidatePath("/admin/products");
  revalidateStorefront();
}

export async function bulkDeleteProducts(fd: FormData): Promise<void> {
  await requireAdmin();
  const db = await getDb();

  const ids = fd.getAll("id").map((v) => Number.parseInt(String(v), 10)).filter(Number.isFinite);
  if (ids.length === 0) return;

  const { inArray } = await import("drizzle-orm");
  await db.delete(products).where(inArray(products.id, ids));

  revalidatePath("/admin/products");
  revalidateStorefront();
}

// Infer MIME from a file path / URL extension. Good enough for admin.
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
