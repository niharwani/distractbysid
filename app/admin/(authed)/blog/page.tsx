import Link from "next/link";
import { desc } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import { blogPosts } from "@/lib/db/schema";
import { formatDateTime } from "@/lib/orders/format";

const STATUS_COLOR: Record<string, string> = {
  draft:     "#9ca3af",
  published: "#10b981",
};

export default async function BlogListPage() {
  const db = await getDb();
  const posts = await db.select().from(blogPosts).orderBy(desc(blogPosts.updatedAt));

  const now = Math.floor(Date.now() / 1000);

  return (
    <>
      <header className="admin-topbar">
        <h1>Blog</h1>
        <Link href="/admin/blog/new" className="admin-btn admin-btn-primary">+ New post</Link>
      </header>

      <div className="admin-content">
        <div className="admin-card" style={{ overflow: "hidden" }}>
          <table className="admin-table">
            <thead>
              <tr>
                <th>Post</th>
                <th>Status</th>
                <th>Published</th>
                <th>Updated</th>
                <th style={{ width: 80 }}></th>
              </tr>
            </thead>
            <tbody>
              {posts.length === 0 ? (
                <tr><td colSpan={5} style={{ padding: 40, textAlign: "center", color: "var(--admin-text-muted)" }}>No posts yet. Write the first one.</td></tr>
              ) : posts.map((p) => {
                const scheduled = p.status === "published" && p.publishedAt != null && p.publishedAt > now;
                return (
                  <tr key={p.id}>
                    <td>
                      <Link href={`/admin/blog/${p.id}`} style={{ color: "var(--admin-text)", fontWeight: 500 }}>{p.title}</Link>
                      {p.excerpt && <div style={{ fontSize: 11, color: "var(--admin-text-dim)", maxWidth: 480, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.excerpt}</div>}
                    </td>
                    <td>
                      <span className="admin-pill" style={{ color: STATUS_COLOR[p.status], borderColor: STATUS_COLOR[p.status] + "40" }}>
                        {p.status}
                      </span>
                      {scheduled && <span className="admin-pill" style={{ marginLeft: 6, fontSize: 10, color: "var(--admin-info)", borderColor: "var(--admin-info)40" }}>scheduled</span>}
                    </td>
                    <td style={{ fontSize: 12, color: "var(--admin-text-muted)" }}>{p.publishedAt ? formatDateTime(p.publishedAt) : "—"}</td>
                    <td style={{ fontSize: 12, color: "var(--admin-text-muted)" }}>{formatDateTime(p.updatedAt)}</td>
                    <td>
                      <Link href={`/admin/blog/${p.id}`} className="admin-btn admin-btn-ghost" style={{ height: 24, padding: "0 8px", fontSize: 11 }}>Edit</Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
