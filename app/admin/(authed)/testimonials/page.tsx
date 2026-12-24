import Link from "next/link";
import { asc } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import { requireAdmin } from "@/lib/auth/require-admin";
import { testimonials, products } from "@/lib/db/schema";
import { createTestimonial, deleteTestimonial, moveTestimonial, setTestimonialStatus } from "./actions";
import { ImageUploadInput } from "../_components/image-upload-input";

export const dynamic = "force-dynamic";

const STATUS_COLOUR: Record<string, string> = {
  draft:    "#f59e0b",
  active:   "#10b981",
  archived: "#6b7280",
};

export default async function TestimonialsPage() {
  await requireAdmin();
  const db = await getDb();

  const [rows, productRows] = await Promise.all([
    db.select().from(testimonials).orderBy(asc(testimonials.sort), asc(testimonials.createdAt)),
    db.select({ id: products.id, name: products.name }).from(products).orderBy(asc(products.name)),
  ]);

  return (
    <>
      <header className="admin-topbar">
        <h1>Testimonials</h1>
      </header>

      <div className="admin-content" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <div className="admin-card admin-card-pad">
          <h3 style={{ margin: "0 0 12px", fontSize: 14, fontWeight: 600, color: "var(--admin-text-muted)", textTransform: "uppercase", letterSpacing: "0.04em" }}>
            Add new
          </h3>
          <form action={createTestimonial} style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <div>
              <label className="admin-label">Author name *</label>
              <input name="author_name" className="admin-input" required placeholder="Priya" />
            </div>
            <div>
              <label className="admin-label">Instagram / handle (optional)</label>
              <input name="author_handle" className="admin-input" placeholder="@priya" />
            </div>
            <div style={{ gridColumn: "span 2" }}>
              <label className="admin-label">Testimonial body *</label>
              <textarea name="body" className="admin-input" required style={{ minHeight: 70, padding: 10 }} placeholder="This piece is everything I wanted and more…" />
            </div>
            <div>
              <label className="admin-label">Author photo (optional)</label>
              <ImageUploadInput name="author_image" prefix="misc" />
            </div>
            <div>
              <label className="admin-label">Scope</label>
              <select name="product_id" className="admin-input" defaultValue="">
                <option value="">Store-wide (shows on home + /testimonials)</option>
                {productRows.map((p) => (
                  <option key={p.id} value={p.id}>Product: {p.name}</option>
                ))}
              </select>
              <p style={{ margin: "4px 0 0", fontSize: 11, color: "var(--admin-text-dim)" }}>Product-scoped quotes render on that product&rsquo;s page.</p>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              <div>
                <label className="admin-label">Rating (1–5, optional)</label>
                <input name="rating" type="number" min={1} max={5} className="admin-input" />
              </div>
              <div>
                <label className="admin-label">Status</label>
                <select name="status" className="admin-input" defaultValue="active">
                  <option value="active">Active</option>
                  <option value="draft">Draft</option>
                  <option value="archived">Archived</option>
                </select>
              </div>
            </div>
            <div style={{ gridColumn: "span 2", display: "flex", justifyContent: "flex-end" }}>
              <button type="submit" className="admin-btn admin-btn-primary">Add testimonial</button>
            </div>
          </form>
        </div>

        <div className="admin-card">
          <div style={{ padding: "12px 16px", borderBottom: "1px solid var(--admin-border)" }}>
            <h2 style={{ margin: 0, fontSize: 14, fontWeight: 600, color: "var(--admin-text-muted)", textTransform: "uppercase", letterSpacing: "0.04em" }}>
              All testimonials ({rows.length})
            </h2>
          </div>

          {rows.length === 0 ? (
            <p style={{ padding: 20, margin: 0, fontSize: 13, color: "var(--admin-text-dim)" }}>None yet — add one above.</p>
          ) : (
            <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
              {rows.map((t, idx) => {
                const product = t.productId ? productRows.find((p) => p.id === t.productId) : null;
                return (
                  <li key={t.id} style={{ padding: 16, borderBottom: "1px solid var(--admin-border)", display: "flex", gap: 16 }}>
                    {t.authorImage ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img src={t.authorImage} alt="" style={{ width: 56, height: 56, objectFit: "cover", borderRadius: "50%", flexShrink: 0, background: "var(--admin-surface-2)" }} />
                    ) : (
                      <div style={{ width: 56, height: 56, borderRadius: "50%", background: "var(--admin-surface-2)", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--admin-text-dim)", fontSize: 13, flexShrink: 0 }}>
                        {t.authorName.slice(0, 1).toUpperCase()}
                      </div>
                    )}
                    <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 6 }}>
                      <div style={{ display: "flex", gap: 8, alignItems: "baseline", flexWrap: "wrap" }}>
                        <strong style={{ fontSize: 14 }}>{t.authorName}</strong>
                        {t.authorHandle && <span style={{ fontSize: 12, color: "var(--admin-text-dim)" }}>{t.authorHandle}</span>}
                        <span className="admin-pill" style={{ fontSize: 11, color: STATUS_COLOUR[t.status], borderColor: STATUS_COLOUR[t.status] + "40" }}>{t.status}</span>
                        {t.rating ? <span style={{ fontSize: 12, color: "var(--admin-text-dim)" }}>★ {t.rating}</span> : null}
                        {product && <span className="admin-pill" style={{ fontSize: 11 }}>for: {product.name}</span>}
                      </div>
                      <p style={{ margin: 0, fontSize: 13, color: "var(--admin-text-muted)", lineHeight: 1.5 }}>{t.body}</p>
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: 4, flexShrink: 0 }}>
                      <div style={{ display: "flex", gap: 4 }}>
                        <form action={moveTestimonial.bind(null, t.id, -1)}>
                          <button type="submit" className="admin-btn admin-btn-ghost" disabled={idx === 0} style={{ height: 24, padding: "0 6px", fontSize: 12 }} title="Up">↑</button>
                        </form>
                        <form action={moveTestimonial.bind(null, t.id, 1)}>
                          <button type="submit" className="admin-btn admin-btn-ghost" disabled={idx === rows.length - 1} style={{ height: 24, padding: "0 6px", fontSize: 12 }} title="Down">↓</button>
                        </form>
                      </div>
                      <Link href={`/admin/testimonials/${t.id}`} className="admin-btn admin-btn-ghost" style={{ height: 24, fontSize: 11 }}>Edit</Link>
                      {t.status !== "active" && (
                        <form action={setTestimonialStatus.bind(null, t.id, "active")}>
                          <button type="submit" className="admin-btn admin-btn-ghost" style={{ height: 24, fontSize: 11 }}>Activate</button>
                        </form>
                      )}
                      {t.status === "active" && (
                        <form action={setTestimonialStatus.bind(null, t.id, "archived")}>
                          <button type="submit" className="admin-btn admin-btn-ghost" style={{ height: 24, fontSize: 11 }}>Archive</button>
                        </form>
                      )}
                      <form action={deleteTestimonial.bind(null, t.id)}>
                        <button type="submit" className="admin-btn admin-btn-ghost" style={{ height: 24, fontSize: 11, color: "var(--admin-danger)" }}>Delete</button>
                      </form>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </>
  );
}
