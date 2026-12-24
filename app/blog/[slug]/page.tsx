export const dynamic = "force-dynamic";

import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import "../blog.css";
import { AnnouncementBar } from "@/components/announcement-bar";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { Divider } from "@/components/ornaments";
import { getDb } from "@/lib/db/client";
import { getPublishedPostBySlug, listRecentPosts } from "@/lib/blog/queries";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const db = await getDb();
  const post = await getPublishedPostBySlug(db, slug);
  if (!post) return { title: "Not found" };
  return {
    title:       post.seoTitle ?? `${post.title} — distrac.t`,
    description: post.seoDesc  ?? post.excerpt ?? undefined,
    openGraph: {
      title:       post.seoTitle ?? post.title,
      description: post.seoDesc  ?? post.excerpt ?? undefined,
      type:        "article",
      images:      post.coverUrl ? [{ url: post.coverUrl }] : undefined,
    },
  };
}

function fmtDate(unix: number): string {
  return new Date(unix * 1000).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
}

export default async function BlogPostPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const db = await getDb();
  const post = await getPublishedPostBySlug(db, slug);
  if (!post) notFound();

  const related = await listRecentPosts(db, post.id, 3);
  const publishedAt = post.publishedAt ?? post.createdAt;

  return (
    <>
      <AnnouncementBar />
      <SiteHeader />

      <main style={{ maxWidth: 760, margin: "0 auto", padding: "56px 32px 96px" }}>
        <p className="label-sm" style={{ color: "var(--ink-muted)", marginBottom: 32 }}>
          <Link href="/blog" style={{ color: "var(--ink-muted)" }}>JOURNAL</Link>
        </p>

        {post.tags.length > 0 && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 14 }}>
            {post.tags.map((t) => (
              <Link
                key={t.slug}
                href={`/blog?tag=${t.slug}`}
                style={{ fontSize: 11, letterSpacing: "0.22em", color: "var(--moss)", textTransform: "uppercase" }}
              >
                #{t.name}
              </Link>
            ))}
          </div>
        )}

        <h1 className="display" style={{ fontWeight: 300, fontSize: 56, lineHeight: "60px", margin: "0 0 20px" }}>
          {post.title}
        </h1>

        <div style={{ fontSize: 13, color: "var(--ink-muted)", letterSpacing: "0.04em", marginBottom: 36 }}>
          {fmtDate(publishedAt)}
          {post.readingMinutes && <> · {post.readingMinutes} min read</>}
          {post.authorName && <> · by {post.authorName}</>}
        </div>

        {post.coverUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={post.coverUrl}
            alt={post.coverAlt ?? ""}
            className="arch"
            style={{ width: "100%", aspectRatio: "16 / 9", objectFit: "cover", display: "block", border: "10px solid var(--surface-blush)", marginBottom: 40 }}
          />
        )}

        <article
          className="blog-body"
          dangerouslySetInnerHTML={{ __html: post.bodyHtml }}
        />

        {related.length > 0 && (
          <section style={{ marginTop: 96 }}>
            <div style={{ textAlign: "center", marginBottom: 32 }}>
              <Divider />
              <h2 className="display" style={{ fontWeight: 400, fontSize: 36, lineHeight: "42px", margin: "12px 0 0" }}>
                keep reading
              </h2>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 24 }}>
              {related.map((r) => (
                <Link key={r.id} href={`/blog/${r.slug}`} style={{ display: "block", color: "var(--ink)" }}>
                  {r.coverUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={r.coverUrl} alt="" className="arch" style={{ width: "100%", aspectRatio: "4 / 3", objectFit: "cover", display: "block", border: "6px solid var(--surface-pistachio)" }} />
                  ) : (
                    <div style={{ aspectRatio: "4 / 3", background: "var(--surface-pistachio)", borderRadius: "999px 999px 0 0" }} />
                  )}
                  <h3 className="display" style={{ fontSize: 20, lineHeight: "24px", fontWeight: 400, margin: "12px 0 4px" }}>{r.title}</h3>
                  <div style={{ fontSize: 11, color: "var(--ink-muted)", letterSpacing: "0.04em" }}>{fmtDate(r.publishedAt)}</div>
                </Link>
              ))}
            </div>
          </section>
        )}
      </main>

      <SiteFooter />
    </>
  );
}
