"use server";

import { revalidatePath } from "next/cache";
import { eq, sql } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import { categories, type CategoryKind } from "@/lib/db/schema";
import { requireAdmin } from "@/lib/auth/require-admin";
import { slugifyCategory } from "@/lib/db/queries/categories";

function s(fd: FormData, key: string): string {
  const v = fd.get(key);
  return typeof v === "string" ? v.trim() : "";
}

function revalidate(kind: CategoryKind) {
  revalidatePath("/admin/categories");
  revalidatePath(`/admin/categories/${kind}`);
  revalidatePath("/shop");
}

export async function createCategory(kind: CategoryKind, fd: FormData): Promise<void> {
  await requireAdmin();
  const db = await getDb();

  const name = s(fd, "name");
  if (!name) throw new Error("name is required");
  const slug = s(fd, "slug") || slugifyCategory(name);

  // Place new category at the end of the list for its kind.
  const [{ maxSort }] = await db
    .select({ maxSort: sql<number>`coalesce(max(${categories.sort}), 0)` })
    .from(categories)
    .where(eq(categories.kind, kind));

  await db.insert(categories).values({ slug, name, kind, sort: Number(maxSort) + 10 });
  revalidate(kind);
}

export async function updateCategory(id: number, kind: CategoryKind, fd: FormData): Promise<void> {
  await requireAdmin();
  const db = await getDb();

  const name = s(fd, "name");
  if (!name) throw new Error("name is required");
  const slug = s(fd, "slug") || slugifyCategory(name);

  await db.update(categories).set({
    name,
    slug,
    updatedAt: sql`(unixepoch())`,
  }).where(eq(categories.id, id));

  revalidate(kind);
}

export async function deleteCategory(id: number, kind: CategoryKind): Promise<void> {
  await requireAdmin();
  const db = await getDb();
  await db.delete(categories).where(eq(categories.id, id));
  revalidate(kind);
}

export async function moveCategory(id: number, kind: CategoryKind, direction: -1 | 1): Promise<void> {
  await requireAdmin();
  const db = await getDb();

  const all = await db
    .select()
    .from(categories)
    .where(eq(categories.kind, kind))
    .orderBy(categories.sort, categories.name);

  const idx = all.findIndex((c) => c.id === id);
  if (idx === -1) return;
  const swapIdx = idx + direction;
  if (swapIdx < 0 || swapIdx >= all.length) return;

  const a = all[idx], b = all[swapIdx];
  await db.update(categories).set({ sort: b.sort, updatedAt: sql`(unixepoch())` }).where(eq(categories.id, a.id));
  await db.update(categories).set({ sort: a.sort, updatedAt: sql`(unixepoch())` }).where(eq(categories.id, b.id));

  revalidate(kind);
}
