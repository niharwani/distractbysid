import Link from "next/link";
import { notFound } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import { requireAdmin } from "@/lib/auth/require-admin";
import { testimonials, products } from "@/lib/db/schema";
import { updateTestimonial } from "../actions";
import { ImageUploadInput } from "../../_components/image-upload-input";

export const dynamic = "force-dynamic";

export default async function EditTestimonialPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id: idStr } = await params;
  const id = Number.parseInt(idStr, 10);
  if (!Number.isFinite(id)) notFound();

  const db = await getDb();
  const [row, productRows] = await Promise.all([
    db.query.testimonials.findFirst({ where: eq(testimonials.id, id) }),
    db.select({ id: products.id, name: products.name }).from(products).orderBy(asc(products.name)),
  ]);
  if (!row) notFound();

  const updateBound = updateTestimonial.bind(null, id);

  return (
    <>
      <header className="admin-topbar">
        <h1>Edit testimonial</h1>
        <Link href="/admin/testimonials" className="admin-btn admin-btn-ghost">← Back</Link>
      </header>

      <div className="admin-content">
        <form action={updateBound} className="admin-card admin-card-pad" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          <div>
            <label className="admin-label">Author name *</label>
            <input name="author_name" className="admin-input" required defaultValue={row.authorName} />
          </div>
          <div>
            <label className="admin-label">Handle (optional)</label>
            <input name="author_handle" className="admin-input" defaultValue={row.authorHandle ?? ""} />
          </div>
          <div style={{ gridColumn: "span 2" }}>
            <label className="admin-label">Body *</label>
            <textarea name="body" className="admin-input" required style={{ minHeight: 90, padding: 10 }} defaultValue={row.body} />
          </div>
          <div>
            <label className="admin-label">Author photo</label>
            <ImageUploadInput name="author_image" prefix="misc" defaultValue={row.authorImage ?? ""} />
          </div>
          <div>
            <label className="admin-label">Scope</label>
            <select name="product_id" className="admin-input" defaultValue={row.productId ? String(row.productId) : ""}>
              <option value="">Store-wide</option>
              {productRows.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
            <div>
              <label className="admin-label">Rating</label>
              <input name="rating" type="number" min={1} max={5} className="admin-input" defaultValue={row.rating ?? ""} />
            </div>
            <div>
              <label className="admin-label">Status</label>
              <select name="status" className="admin-input" defaultValue={row.status}>
                <option value="active">Active</option>
                <option value="draft">Draft</option>
                <option value="archived">Archived</option>
              </select>
            </div>
          </div>
          <div style={{ gridColumn: "span 2", display: "flex", justifyContent: "flex-end" }}>
            <button type="submit" className="admin-btn admin-btn-primary">Save</button>
          </div>
        </form>
      </div>
    </>
  );
}
