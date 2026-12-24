import { and, desc, eq, like, or, sql } from "drizzle-orm";
import type { Db } from "../client";
import { mediaAssets, productMedia, products, type ProductStatus } from "../schema";

export interface ProductListRow {
  id: number;
  slug: string;
  name: string;
  category: string;
  kind: string | null;
  status: ProductStatus;
  pricePaise: number;
  stock: number;
  lowStockThreshold: number;
  note: string | null;
  updatedAt: number;
  primaryStorageKey: string | null;
}

export interface ListProductsParams {
  q?: string;
  category?: string;
  status?: ProductStatus;
  page?: number;
  pageSize?: number;
}

export async function listProducts(db: Db, params: ListProductsParams): Promise<{
  rows: ProductListRow[];
  total: number;
  page: number;
  pageSize: number;
}> {
  const page     = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(100, Math.max(5, params.pageSize ?? 20));
  const offset   = (page - 1) * pageSize;

  const filters = [];
  if (params.q) {
    const term = `%${params.q.toLowerCase()}%`;
    filters.push(or(like(sql`lower(${products.name})`, term), like(sql`lower(${products.slug})`, term)));
  }
  if (params.category) filters.push(eq(products.category, params.category));
  if (params.status)   filters.push(eq(products.status, params.status));

  const where = filters.length ? and(...filters) : undefined;

  // Count
  const [{ count }] = await db
    .select({ count: sql<number>`count(*)` })
    .from(products)
    .where(where);

  // Rows with primary media (LEFT JOIN on product_media.is_primary=1)
  const rows = await db
    .select({
      id:              products.id,
      slug:            products.slug,
      name:            products.name,
      category:        products.category,
      kind:            products.kind,
      status:          products.status,
      pricePaise:      products.pricePaise,
      stock:           products.stock,
      lowStockThreshold: products.lowStockThreshold,
      note:            products.note,
      updatedAt:       products.updatedAt,
      primaryStorageKey: mediaAssets.storageKey,
    })
    .from(products)
    .leftJoin(productMedia, and(eq(productMedia.productId, products.id), eq(productMedia.isPrimary, 1)))
    .leftJoin(mediaAssets, eq(mediaAssets.id, productMedia.mediaId))
    .where(where)
    .orderBy(desc(products.updatedAt))
    .limit(pageSize)
    .offset(offset);

  return { rows: rows as ProductListRow[], total: Number(count), page, pageSize };
}

export async function getProductById(db: Db, id: number) {
  // Explicit joins instead of drizzle relational `with`. Relations partially
  // defined → `with: { variants }` was returning undefined in prod and the
  // caller's `if (!row) notFound()` fired 404.
  const row = await db.query.products.findFirst({ where: eq(products.id, id) });
  if (!row) return undefined;

  const media = await db
    .select({
      id:        productMedia.id,
      productId: productMedia.productId,
      mediaId:   productMedia.mediaId,
      sort:      productMedia.sort,
      isPrimary: productMedia.isPrimary,
      asset: {
        id:         mediaAssets.id,
        storageKey: mediaAssets.storageKey,
        mime:       mediaAssets.mime,
        width:      mediaAssets.width,
        height:     mediaAssets.height,
        bytes:      mediaAssets.bytes,
        alt:        mediaAssets.alt,
        createdAt:  mediaAssets.createdAt,
      },
    })
    .from(productMedia)
    .innerJoin(mediaAssets, eq(mediaAssets.id, productMedia.mediaId))
    .where(eq(productMedia.productId, id))
    .orderBy(productMedia.sort);

  return { ...row, media };
}

export async function getProductBySlug(db: Db, slug: string) {
  return db.query.products.findFirst({
    where: eq(products.slug, slug),
    with: {
      media: { with: { asset: true }, orderBy: (pm, { asc }) => [asc(pm.sort)] },
    },
  });
}

// Helper — generate a URL-safe slug from a name.
export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 80);
}
