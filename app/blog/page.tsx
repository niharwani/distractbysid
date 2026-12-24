export const dynamic = "force-dynamic";

import Link from "next/link";
import { AnnouncementBar } from "@/components/announcement-bar";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { getDb } from "@/lib/db/client";
import { listPublishedPosts } from "@/lib/blog/queries";

export const metadata = {
  title: "Journal — distrac.t",
  description: "Notes from the garden — stories behind each one-of-one piece.",
};

function fmtDate(unix: number): string {
  return new Date(unix * 1000).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
}

export default async function BlogIndexPage({ searchParams }: { searchParams: Promise<{ tag?: string }> }) {
  const sp = await searchParams;
  const db = await getDb();
  const posts = await listPublishedPosts(db, { tagSlug: sp.tag });

  return (
    <>
      <AnnouncementBar />
      <SiteHeader />

      <main style={{ maxWidth: 1040, margin: "0 auto", padding: "64px 32px 96px" }}>
        <div style={{ textAlign: "center", marginBottom: 56 }}>
          <p className="display" style={{ fontStyle: "italic", fontSize: 26, color: "var(--moss)", margin: "0 0 12px" }}>
            notes from the garden
          </p>
          <h1 className="display" style={{ fontWeight: 300, fontSize: 72, lineHeight: "76px", margin: 0 }}>
            journal
          </h1>
          {sp.tag && (
            <p style={{ marginTop: 20, fontSize: 14, color: "var(--ink-muted)" }}>
              filtering by <strong>#{sp.tag}</strong> · <Link href="/blog">see all</Link>
            </p>
          )}
        </div>

        {posts.length === 0 ? (
          <p style={{ textAlign: "center", color: "var(--ink-muted)", fontSize: 16, lineHeight: "26px" }}>
            Nothing here yet. {sp.tag ? "Try another tag." : "Check back soon."}
          </p>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))", gap: 40 }}>
            {posts.map((p) => (
              <article key={p.id} style={{ display: "flex", flexDirection: "column" }}>
                <Link href={`/blog/${p.slug}`} style={{ display: "block", color: "var(--ink)" }}>
                  {p.coverUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={p.coverUrl} alt={p.coverAlt ?? ""} className="arch" style={{ width: "100%", aspectRatio: "4 / 3", objectFit: "cover", display: "block", border: "8px solid var(--surface-blush)" }} />
                  ) : (
                    <div style={{ aspectRatio: "4 / 3", background: "var(--surface-pistachio)", borderRadius: "999px 999px 0 0" }} />
                  )}
                </Link>
                <div style={{ marginTop: 18 }}>
                  {p.tags.length > 0 && (
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 6 }}>
                      {p.tags.map((t) => (
                        <Link
                          key={t.slug}
                          href={`/blog?tag=${t.slug}`}
                          style={{ fontSize: 10, letterSpacing: "0.18em", color: "var(--moss)", textTransform: "uppercase" }}
                        >
                          #{t.name}
                        </Link>
                      ))}
                    </div>
                  )}
                  <h2 className="display" style={{ fontWeight: 400, fontSize: 28, lineHeight: "32px", margin: 0 }}>
                    <Link href={`/blog/${p.slug}`} style={{ color: "var(--ink)" }}>{p.title}</Link>
                  </h2>
                  {p.excerpt && (
                    <p style={{ fontSize: 15, lineHeight: "24px", color: "var(--ink-muted)", margin: "10px 0 0" }}>{p.excerpt}</p>
                  )}
                  <div style={{ marginTop: 12, fontSize: 12, color: "var(--ink-muted)", letterSpacing: "0.04em" }}>
                    {fmtDate(p.publishedAt)}
                    {p.readingMinutes && <> · {p.readingMinutes} min read</>}
                    {p.authorName && <> · {p.authorName}</>}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </main>

      <SiteFooter />
    </>
  );
}
