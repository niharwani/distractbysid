import { asc, eq } from "drizzle-orm";
import type { Db } from "../client";
import { categories, type Category, type CategoryKind } from "../schema";

export async function listCategories(db: Db, kind?: CategoryKind): Promise<Category[]> {
  if (kind) {
    return db.select().from(categories).where(eq(categories.kind, kind)).orderBy(asc(categories.sort), asc(categories.name));
  }
  return db.select().from(categories).orderBy(asc(categories.kind), asc(categories.sort), asc(categories.name));
}

// Slug → category row. Used by the storefront to resolve category labels.
export async function getCategoryBySlug(db: Db, slug: string): Promise<Category | undefined> {
  return db.query.categories.findFirst({ where: eq(categories.slug, slug) });
}

export function slugifyCategory(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}
