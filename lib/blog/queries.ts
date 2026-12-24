import { and, desc, eq, inArray, lte, or, sql } from "drizzle-orm";
import type { Db } from "../db/client";
import { blogPostTags, blogPosts, blogTags, type BlogPost, type BlogTag } from "../db/schema";

// Public-visible filter: must be `published` AND publish time ≤ now.
// Letting the publish time be in the future lets admins "schedule" without a cron.
function visibleFilter() {
  const now = Math.floor(Date.now() / 1000);
  return and(eq(blogPosts.status, "published"), lte(blogPosts.publishedAt, now));
}

export interface PublishedPostCard {
  id: number;
  slug: string;
  title: string;
  excerpt: string | null;
  coverUrl: string | null;
  coverAlt: string | null;
  authorName: string | null;
  publishedAt: number;
  readingMinutes: number | null;
  tags: { slug: string; name: string }[];
}

export async function listPublishedPosts(db: Db, opts: { limit?: number; tagSlug?: string } = {}): Promise<PublishedPostCard[]> {
  let postIdsLimit: number[] | null = null;
  if (opts.tagSlug) {
    const tag = await db.query.blogTags.findFirst({ where: eq(blogTags.slug, opts.tagSlug) });
    if (!tag) return [];
    const ids = await db.select({ postId: blogPostTags.postId }).from(blogPostTags).where(eq(blogPostTags.tagId, tag.id));
    postIdsLimit = ids.map((x) => x.postId);
    if (postIdsLimit.length === 0) return [];
  }

  const where = postIdsLimit
    ? and(visibleFilter(), inArray(blogPosts.id, postIdsLimit))
    : visibleFilter();

  const q = db
    .select()
    .from(blogPosts)
    .where(where)
    .orderBy(desc(blogPosts.publishedAt));

  const rows = opts.limit ? await q.limit(opts.limit) : await q;
  if (rows.length === 0) return [];

  // Tag join in one go
  const tagRows = await db
    .select({
      postId: blogPostTags.postId,
      slug:   blogTags.slug,
      name:   blogTags.name,
    })
    .from(blogPostTags)
    .innerJoin(blogTags, eq(blogTags.id, blogPostTags.tagId))
    .where(inArray(blogPostTags.postId, rows.map((r) => r.id)));

  const tagsByPost = new Map<number, { slug: string; name: string }[]>();
  for (const t of tagRows) {
    if (!tagsByPost.has(t.postId)) tagsByPost.set(t.postId, []);
    tagsByPost.get(t.postId)!.push({ slug: t.slug, name: t.name });
  }

  return rows.map((p) => ({
    id:             p.id,
    slug:           p.slug,
    title:          p.title,
    excerpt:        p.excerpt,
    coverUrl:       p.coverUrl,
    coverAlt:       p.coverAlt,
    authorName:     p.authorName,
    publishedAt:    p.publishedAt ?? p.createdAt,
    readingMinutes: p.readingMinutes,
    tags:           tagsByPost.get(p.id) ?? [],
  }));
}

export interface FullPost extends BlogPost {
  tags: BlogTag[];
}

export async function getPublishedPostBySlug(db: Db, slug: string): Promise<FullPost | null> {
  const post = await db.query.blogPosts.findFirst({
    where: and(eq(blogPosts.slug, slug), visibleFilter()!),
  });
  if (!post) return null;
  const tagRows = await db
    .select()
    .from(blogTags)
    .innerJoin(blogPostTags, eq(blogPostTags.tagId, blogTags.id))
    .where(eq(blogPostTags.postId, post.id));
  return { ...post, tags: tagRows.map((r) => r.blog_tags) };
}

// Admin side — includes drafts
export async function getPostById(db: Db, id: number): Promise<FullPost | null> {
  const post = await db.query.blogPosts.findFirst({ where: eq(blogPosts.id, id) });
  if (!post) return null;
  const tagRows = await db
    .select()
    .from(blogTags)
    .innerJoin(blogPostTags, eq(blogPostTags.tagId, blogTags.id))
    .where(eq(blogPostTags.postId, post.id));
  return { ...post, tags: tagRows.map((r) => r.blog_tags) };
}

export async function listAllTags(db: Db): Promise<BlogTag[]> {
  return db.select().from(blogTags).orderBy(blogTags.name);
}

export async function listRecentPosts(db: Db, excludeId: number, limit = 3): Promise<PublishedPostCard[]> {
  const rows = await db
    .select()
    .from(blogPosts)
    .where(and(visibleFilter(), sql`${blogPosts.id} != ${excludeId}`))
    .orderBy(desc(blogPosts.publishedAt))
    .limit(limit);
  if (rows.length === 0) return [];
  return rows.map((p) => ({
    id:             p.id,
    slug:           p.slug,
    title:          p.title,
    excerpt:        p.excerpt,
    coverUrl:       p.coverUrl,
    coverAlt:       p.coverAlt,
    authorName:     p.authorName,
    publishedAt:    p.publishedAt ?? p.createdAt,
    readingMinutes: p.readingMinutes,
    tags:           [],
  }));
}

// Utility — estimate reading time from an HTML body.
export function estimateReadingMinutes(html: string): number {
  const text = html.replace(/<[^>]+>/g, " ");
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 220));
}
