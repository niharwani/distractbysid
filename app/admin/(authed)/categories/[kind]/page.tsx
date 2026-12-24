import Link from "next/link";
import { notFound } from "next/navigation";
import { getDb } from "@/lib/db/client";
import { requireAdmin } from "@/lib/auth/require-admin";
import { listCategories } from "@/lib/db/queries/categories";
import type { CategoryKind } from "@/lib/db/schema";
import { createCategory, deleteCategory, moveCategory, updateCategory } from "../actions";

export const dynamic = "force-dynamic";

function isKind(v: string): v is CategoryKind {
  return v === "jewellery" || v === "outfits";
}

export default async function CategoriesKindPage({ params }: { params: Promise<{ kind: string }> }) {
  await requireAdmin();
  const { kind: kindParam } = await params;
  if (!isKind(kindParam)) notFound();
  const kind: CategoryKind = kindParam;

  const db = await getDb();
  const rows = await listCategories(db, kind);

  const other: CategoryKind = kind === "jewellery" ? "outfits" : "jewellery";

  return (
    <>
      <header className="admin-topbar">
        <h1>Categories</h1>
        <div style={{ display: "flex", gap: 8 }}>
          <Link
            href={`/admin/categories/jewellery`}
            className={`admin-btn ${kind === "jewellery" ? "admin-btn-primary" : "admin-btn-ghost"}`}
          >Jewellery</Link>
          <Link
            href={`/admin/categories/outfits`}
            className={`admin-btn ${kind === "outfits" ? "admin-btn-primary" : "admin-btn-ghost"}`}
          >Outfits</Link>
        </div>
      </header>

      <div className="admin-content" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <div className="admin-card admin-card-pad">
          <p style={{ margin: "0 0 12px", fontSize: 13, color: "var(--admin-text-muted)", lineHeight: 1.5 }}>
            Categories for <strong>{kind}</strong>. Products pick one category from this list.
            Need to switch? <Link href={`/admin/categories/${other}`} style={{ color: "var(--admin-primary)" }}>Go to {other}</Link>.
          </p>

          <form action={createCategory.bind(null, kind)} style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "end", borderTop: "1px solid var(--admin-border)", paddingTop: 12 }}>
            <div style={{ flex: "1 1 160px" }}>
              <label className="admin-label">Name</label>
              <input name="name" className="admin-input" required placeholder={kind === "jewellery" ? "e.g. Anklets" : "e.g. Dresses"} />
            </div>
            <div style={{ flex: "1 1 160px" }}>
              <label className="admin-label">Slug (auto if blank)</label>
              <input name="slug" className="admin-input" placeholder="auto-generated" />
            </div>
            <button type="submit" className="admin-btn admin-btn-primary">Add</button>
          </form>
        </div>

        <div className="admin-card" style={{ overflow: "hidden" }}>
          <table className="admin-table">
            <thead>
              <tr>
                <th style={{ width: 90 }}>Order</th>
                <th>Name &amp; slug</th>
                <th style={{ textAlign: "right", width: 160 }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && (
                <tr><td colSpan={3} style={{ padding: 20, color: "var(--admin-text-dim)", fontSize: 13 }}>No {kind} categories yet — add one above.</td></tr>
              )}
              {rows.map((c, idx) => (
                <tr key={c.id}>
                  <td>
                    <div style={{ display: "flex", gap: 4 }}>
                      <form action={moveCategory.bind(null, c.id, kind, -1)} style={{ display: "inline" }}>
                        <button type="submit" className="admin-btn admin-btn-ghost" disabled={idx === 0} style={{ height: 24, padding: "0 6px", fontSize: 12 }} title="Up">↑</button>
                      </form>
                      <form action={moveCategory.bind(null, c.id, kind, 1)} style={{ display: "inline" }}>
                        <button type="submit" className="admin-btn admin-btn-ghost" disabled={idx === rows.length - 1} style={{ height: 24, padding: "0 6px", fontSize: 12 }} title="Down">↓</button>
                      </form>
                    </div>
                  </td>
                  <td>
                    <form action={updateCategory.bind(null, c.id, kind)} style={{ display: "flex", gap: 6, alignItems: "center" }}>
                      <input name="name" defaultValue={c.name} className="admin-input" style={{ flex: 1 }} placeholder="Name" />
                      <input name="slug" defaultValue={c.slug} className="admin-input" style={{ flex: 1 }} placeholder="slug" />
                      <button type="submit" className="admin-btn admin-btn-ghost" style={{ height: 28 }}>Save</button>
                    </form>
                  </td>
                  <td style={{ textAlign: "right" }}>
                    <form action={deleteCategory.bind(null, c.id, kind)}>
                      <button
                        type="submit"
                        className="admin-btn admin-btn-ghost"
                        style={{ color: "var(--admin-danger)" }}
                      >Delete</button>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
