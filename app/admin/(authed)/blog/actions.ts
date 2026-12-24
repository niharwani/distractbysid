"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { eq, inArray, sql } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import { blogPostTags, blogPosts, blogTags } from "@/lib/db/schema";
import { requireAdmin } from "@/lib/auth/require-admin";
import { estimateReadingMinutes } from "@/lib/blog/queries";
import { slugify } from "@/lib/db/queries/products";

function s(fd: FormData, key: string): string {
  const v = fd.get(key);
  return typeof v === "string" ? v.trim() : "";
}
function sn(fd: FormData, key: string): string | null {
  return s(fd, key) || null;
}

function parsePublishedAt(fd: FormData): number | null {
  const raw = s(fd, "published_at");
  if (!raw) return null;
  const t = new Date(raw);
  return Number.isFinite(t.getTime()) ? Math.floor(t.getTime() / 1000) : null;
}

// Tags input is a comma-separated string. We upsert each tag then replace
// the post's tag set in blog_post_tags.
async function syncTags(postId: number, raw: string) {
  const db = await getDb();
  const names = raw.split(",").map((x) => x.trim()).filter(Boolean);
  const slugs = names.map((n) => slugify(n)).filter(Boolean);

  // Upsert tags (ignore duplicates via UNIQUE on slug)
  const tagIds: number[] = [];
  for (let i = 0; i < names.length; i++) {
    const slug = slugs[i];
    if (!slug) continue;
    const existing = await db.query.blogTags.findFirst({ where: eq(blogTags.slug, slug) });
    if (existing) {
      tagIds.push(existing.id);
    } else {
      const [inserted] = await db.insert(blogTags).values({ slug, name: names[i] }).returning({ id: blogTags.id });
      tagIds.push(inserted.id);
    }
  }

  // Replace tag set
  await db.delete(blogPostTags).where(eq(blogPostTags.postId, postId));
  if (tagIds.length) {
    await db.insert(blogPostTags).values(tagIds.map((tagId) => ({ postId, tagId })));
  }
}

function patchFromForm(fd: FormData) {
  const title     = s(fd, "title");
  const slugRaw   = s(fd, "slug");
  const status    = (s(fd, "status") || "draft") as "draft" | "published";
  const bodyHtml  = s(fd, "body_html");
  const bodyJson  = sn(fd, "body_json");

  return {
    slug:            slugRaw ? slugify(slugRaw) : slugify(title),
    title,
    excerpt:         sn(fd, "excerpt"),
    bodyHtml,
    bodyJson,
    coverUrl:        sn(fd, "cover_url"),
    coverAlt:        sn(fd, "cover_alt"),
    authorName:      sn(fd, "author_name"),
    readingMinutes:  bodyHtml ? estimateReadingMinutes(bodyHtml) : null,
    status,
    publishedAt:     parsePublishedAt(fd),
    seoTitle:        sn(fd, "seo_title"),
    seoDesc:         sn(fd, "seo_desc"),
  };
}

export async function createPost(fd: FormData): Promise<void> {
  await requireAdmin();
  const db = await getDb();
  const patch = patchFromForm(fd);
  if (!patch.title) throw new Error("title is required");

  // If published with no publish date, stamp with now
  if (patch.status === "published" && !patch.publishedAt) {
    patch.publishedAt = Math.floor(Date.now() / 1000);
  }

  const [inserted] = await db.insert(blogPosts).values(patch).returning({ id: blogPosts.id });
  await syncTags(inserted.id, s(fd, "tags"));

  revalidatePath("/admin/blog");
  revalidatePath("/blog");
  revalidatePath(`/blog/${patch.slug}`);
  redirect(`/admin/blog/${inserted.id}`);
}

export async function updatePost(id: number, fd: FormData): Promise<void> {
  await requireAdmin();
  const db = await getDb();
  const patch = patchFromForm(fd);
  if (!patch.title) throw new Error("title is required");

  if (patch.status === "published" && !patch.publishedAt) {
    patch.publishedAt = Math.floor(Date.now() / 1000);
  }

  await db
    .update(blogPosts)
    .set({ ...patch, updatedAt: sql`(unixepoch())` })
    .where(eq(blogPosts.id, id));

  await syncTags(id, s(fd, "tags"));

  revalidatePath("/admin/blog");
  revalidatePath(`/admin/blog/${id}`);
  revalidatePath("/blog");
  revalidatePath(`/blog/${patch.slug}`);
}

export async function deletePost(id: number): Promise<void> {
  await requireAdmin();
  const db = await getDb();
  const post = await db.query.blogPosts.findFirst({ where: eq(blogPosts.id, id) });
  await db.delete(blogPosts).where(eq(blogPosts.id, id));
  revalidatePath("/admin/blog");
  revalidatePath("/blog");
  if (post) revalidatePath(`/blog/${post.slug}`);
  redirect("/admin/blog");
}
