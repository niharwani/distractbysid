import { and, asc, desc, eq, inArray, ne, or, sql } from "drizzle-orm";
import type { Db } from "../client";
import { mediaAssets, productMedia, products, productVariants } from "../schema";
import { resolveMediaUrlSync } from "@/lib/media/url";
import { getCloudflareContext } from "@opennextjs/cloudflare";

// Display-ready product shape used by storefront components.
// Keep in sync with components/product-card.tsx.
export interface StoreProduct {
  slug: string;
  name: string;
  category: string;
  categoryKind: "jewellery" | "outfits";
  kind: string;
  priceLabel: string;     // "₹ 2,450"
  img: string;            // resolved absolute URL (static path OR R2 full URL)
  note: "just in" | "last one!" | "sold" | "";
}

export interface StoreVariant {
  id: number;
  colour: string | null;
  size:   string | null;
  pricePaise: number;
  stock: number;
  isAvailable: boolean;
}

export interface StoreProductDetail extends StoreProduct {
  id: number;
  description: string | null;
  gallery: string[];
  pricePaise: number;
  stock: number;
  variants: StoreVariant[];
}

function formatINR(paise: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(paise / 100);
}

function normalizeNote(raw: string | null, stock: number): StoreProduct["note"] {
  if (raw === "sold" || stock <= 0) return "sold";
  if (raw === "just in" || raw === "last one!") return raw;
  return "";
}

interface CardRow {
  slug: string;
  name: string;
  category: string;
  categoryKind: "jewellery" | "outfits";
  kind: string | null;
  pricePaise: number;
  stock: number;
  note: string | null;
  storageKey: string | null;
}

function toCard(r: CardRow, r2PublicUrl: string): StoreProduct {
  return {
    slug:       r.slug,
    name:       r.name,
    category:   r.category,
    categoryKind: r.categoryKind,
    kind:       r.kind ?? "",
    priceLabel: formatINR(r.pricePaise),
    img:        r.storageKey ? resolveMediaUrlSync(r.storageKey, r2PublicUrl) : "",
    note:       normalizeNote(r.note, r.stock),
  };
}

interface ListOpts {
  category?: string;
  categoryKind?: "jewellery" | "outfits";
  note?: "just in" | "last one!";
  limit?: number;
  sort?: "newest" | "price-asc" | "price-desc" | "recommended";
}

export async function listStoreProducts(db: Db, opts: ListOpts = {}): Promise<StoreProduct[]> {
  const { env } = await getCloudflareContext({ async: true });

  const filters = [eq(products.status, "active")];
  if (opts.category) filters.push(eq(products.category, opts.category));
  if (opts.categoryKind) filters.push(eq(products.categoryKind, opts.categoryKind));
  if (opts.note) {
    filters.push(eq(products.note, opts.note));
  }

  // Default: recommended first (ordered by rank asc), then newest.
  const orderBy =
    opts.sort === "price-asc"  ? [asc(products.pricePaise)]  :
    opts.sort === "price-desc" ? [desc(products.pricePaise)] :
    opts.sort === "newest"     ? [desc(products.updatedAt)]   :
    /* default recommended */    [desc(products.isRecommended), asc(products.recommendedRank), desc(products.updatedAt)];

  const q = db
    .select({
      slug:         products.slug,
      name:         products.name,
      category:     products.category,
      categoryKind: products.categoryKind,
      kind:         products.kind,
      pricePaise:   products.pricePaise,
      stock:        products.stock,
      note:         products.note,
      storageKey:   mediaAssets.storageKey,
    })
    .from(products)
    .leftJoin(productMedia, and(eq(productMedia.productId, products.id), eq(productMedia.isPrimary, 1)))
    .leftJoin(mediaAssets, eq(mediaAssets.id, productMedia.mediaId))
    .where(and(...filters))
    .orderBy(...orderBy);

  const rows = opts.limit ? await q.limit(opts.limit) : await q;
  return rows.map((r) => toCard(r as CardRow, env.R2_PUBLIC_URL));
}

// "just in" + "last one!" badges, newest first — used by home page
export async function listFreshPicks(db: Db, limit = 4): Promise<StoreProduct[]> {
  const { env } = await getCloudflareContext({ async: true });

  const rows = await db
    .select({
      slug:         products.slug,
      name:         products.name,
      category:     products.category,
      categoryKind: products.categoryKind,
      kind:         products.kind,
      pricePaise:   products.pricePaise,
      stock:        products.stock,
      note:         products.note,
      storageKey:   mediaAssets.storageKey,
    })
    .from(products)
    .leftJoin(productMedia, and(eq(productMedia.productId, products.id), eq(productMedia.isPrimary, 1)))
    .leftJoin(mediaAssets, eq(mediaAssets.id, productMedia.mediaId))
    .where(
      and(
        eq(products.status, "active"),
        or(eq(products.note, "just in"), eq(products.note, "last one!"))
      )
    )
    .orderBy(desc(products.updatedAt))
    .limit(limit);

  return rows.map((r) => toCard(r as CardRow, env.R2_PUBLIC_URL));
}

export async function getStoreProduct(db: Db, slug: string): Promise<StoreProductDetail | null> {
  const { env } = await getCloudflareContext({ async: true });

  const row = await db.query.products.findFirst({
    where: and(eq(products.slug, slug), eq(products.status, "active")),
    with: {
      media: {
        with: { asset: true },
        orderBy: (pm, { asc: a, desc: d }) => [d(pm.isPrimary), a(pm.sort)],
      },
    },
  });
  if (!row) return null;

  const gallery = row.media
    .map((m) => (m.asset ? resolveMediaUrlSync(m.asset.storageKey, env.R2_PUBLIC_URL) : ""))
    .filter(Boolean);

  const variantRows = await db
    .select()
    .from(productVariants)
    .where(eq(productVariants.productId, row.id))
    .orderBy(asc(productVariants.sort), asc(productVariants.id));

  const variants: StoreVariant[] = variantRows.map((v) => ({
    id:         v.id,
    colour:     v.colour,
    size:       v.size,
    pricePaise: v.pricePaise ?? row.pricePaise,
    stock:      v.stock,
    isAvailable: v.stock > 0,
  }));

  return {
    id:          row.id,
    slug:        row.slug,
    name:        row.name,
    category:    row.category,
    categoryKind: row.categoryKind,
    kind:        row.kind ?? "",
    priceLabel:  formatINR(row.pricePaise),
    img:         gallery[0] ?? "",
    note:        normalizeNote(row.note, row.stock),
    description: row.description,
    gallery,
    pricePaise:  row.pricePaise,
    stock:       row.stock,
    variants,
  };
}

export async function listRelated(db: Db, product: StoreProductDetail, limit = 4): Promise<StoreProduct[]> {
  const { env } = await getCloudflareContext({ async: true });

  const rows = await db
    .select({
      slug:         products.slug,
      name:         products.name,
      category:     products.category,
      categoryKind: products.categoryKind,
      kind:         products.kind,
      pricePaise:   products.pricePaise,
      stock:        products.stock,
      note:         products.note,
      storageKey:   mediaAssets.storageKey,
    })
    .from(products)
    .leftJoin(productMedia, and(eq(productMedia.productId, products.id), eq(productMedia.isPrimary, 1)))
    .leftJoin(mediaAssets, eq(mediaAssets.id, productMedia.mediaId))
    .where(
      and(
        eq(products.status, "active"),
        ne(products.slug, product.slug),
        eq(products.category, product.category)
      )
    )
    .orderBy(desc(products.updatedAt))
    .limit(limit);

  const formatted = rows.map((r) => toCard(r as CardRow, env.R2_PUBLIC_URL));

  if (formatted.length < limit) {
    const need = limit - formatted.length;
    const haveSlugs = [product.slug, ...formatted.map((f) => f.slug)];
    const extras = await db
      .select({
        slug:         products.slug,
        name:         products.name,
        category:     products.category,
        categoryKind: products.categoryKind,
        kind:         products.kind,
        pricePaise:   products.pricePaise,
        stock:        products.stock,
        note:         products.note,
        storageKey:   mediaAssets.storageKey,
      })
      .from(products)
      .leftJoin(productMedia, and(eq(productMedia.productId, products.id), eq(productMedia.isPrimary, 1)))
      .leftJoin(mediaAssets, eq(mediaAssets.id, productMedia.mediaId))
      .where(and(eq(products.status, "active"), sql`${products.slug} NOT IN ${haveSlugs}`))
      .orderBy(desc(products.updatedAt))
      .limit(need);

    formatted.push(...extras.map((r) => toCard(r as CardRow, env.R2_PUBLIC_URL)));
  }

  return formatted;
}

export async function listDistinctCategories(db: Db): Promise<string[]> {
  const rows = await db
    .selectDistinct({ category: products.category })
    .from(products)
    .where(eq(products.status, "active"));
  return rows.map((r) => r.category);
}

// Unused but kept for forward compat with shop page filters.
export { inArray };
