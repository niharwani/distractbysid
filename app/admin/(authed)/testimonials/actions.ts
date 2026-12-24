"use server";

import { revalidatePath } from "next/cache";
import { eq, sql } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import { testimonials } from "@/lib/db/schema";
import { requireAdmin } from "@/lib/auth/require-admin";

function s(fd: FormData, key: string): string {
  const v = fd.get(key);
  return typeof v === "string" ? v.trim() : "";
}
function sOrNull(fd: FormData, key: string): string | null {
  const v = s(fd, key);
  return v ? v : null;
}
function intOrNull(fd: FormData, key: string): number | null {
  const v = s(fd, key);
  if (!v) return null;
  const n = Number.parseInt(v, 10);
  return Number.isFinite(n) ? n : null;
}

function revalidate() {
  revalidatePath("/admin/testimonials");
  revalidatePath("/");
}

export async function createTestimonial(fd: FormData): Promise<void> {
  await requireAdmin();
  const db = await getDb();

  const authorName = s(fd, "author_name");
  const body       = s(fd, "body");
  if (!authorName || !body) throw new Error("author and body are required");

  const [{ maxSort }] = await db
    .select({ maxSort: sql<number>`coalesce(max(${testimonials.sort}), 0)` })
    .from(testimonials);

  await db.insert(testimonials).values({
    authorName,
    authorHandle: sOrNull(fd, "author_handle"),
    authorImage:  sOrNull(fd, "author_image"),
    body,
    rating:       intOrNull(fd, "rating"),
    productId:    intOrNull(fd, "product_id"),
    status:       (s(fd, "status") || "active") as "draft" | "active" | "archived",
    sort:         Number(maxSort) + 10,
  });

  revalidate();
}

export async function updateTestimonial(id: number, fd: FormData): Promise<void> {
  await requireAdmin();
  const db = await getDb();

  await db.update(testimonials).set({
    authorName:   s(fd, "author_name"),
    authorHandle: sOrNull(fd, "author_handle"),
    authorImage:  sOrNull(fd, "author_image"),
    body:         s(fd, "body"),
    rating:       intOrNull(fd, "rating"),
    productId:    intOrNull(fd, "product_id"),
    status:       (s(fd, "status") || "active") as "draft" | "active" | "archived",
    updatedAt:    sql`(unixepoch())`,
  }).where(eq(testimonials.id, id));

  revalidate();
}

export async function setTestimonialStatus(id: number, status: "draft" | "active" | "archived"): Promise<void> {
  await requireAdmin();
  const db = await getDb();
  await db.update(testimonials).set({ status, updatedAt: sql`(unixepoch())` }).where(eq(testimonials.id, id));
  revalidate();
}

export async function deleteTestimonial(id: number): Promise<void> {
  await requireAdmin();
  const db = await getDb();
  await db.delete(testimonials).where(eq(testimonials.id, id));
  revalidate();
}

export async function moveTestimonial(id: number, direction: -1 | 1): Promise<void> {
  await requireAdmin();
  const db = await getDb();

  const all = await db.select().from(testimonials).orderBy(testimonials.sort, testimonials.createdAt);
  const idx = all.findIndex((t) => t.id === id);
  if (idx === -1) return;
  const swapIdx = idx + direction;
  if (swapIdx < 0 || swapIdx >= all.length) return;

  const a = all[idx], b = all[swapIdx];
  await db.update(testimonials).set({ sort: b.sort, updatedAt: sql`(unixepoch())` }).where(eq(testimonials.id, a.id));
  await db.update(testimonials).set({ sort: a.sort, updatedAt: sql`(unixepoch())` }).where(eq(testimonials.id, b.id));
  revalidate();
}
