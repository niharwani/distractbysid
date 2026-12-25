import type { Category, Product } from "@/lib/db/schema";
import { KindCategoryPicker } from "./kind-category-picker";

const NOTES    = ["", "just in", "last one!", "sold"] as const;
const STATUSES = ["draft", "active", "archived"] as const;

function paiseToRupees(p: number | null | undefined): string {
  if (p == null) return "";
  return (p / 100).toFixed(2);
}

export function ProductForm({
  mode,
  action,
  initial,
  categories,
}: {
  mode: "create" | "edit";
  action: (fd: FormData) => Promise<void>;
  initial?: Product;
  categories: Category[];
}) {
  return (
    <form action={action} className="admin-card admin-card-pad" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <section>
        <h3 style={{ margin: "0 0 12px", fontSize: 14, fontWeight: 600, color: "var(--admin-text-muted)", textTransform: "uppercase", letterSpacing: "0.04em" }}>Basics</h3>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          <Field label="Name" required>
            <input name="name" className="admin-input" required defaultValue={initial?.name ?? ""} />
          </Field>
          <Field label="Slug (optional — derived from name)">
            <input name="slug" className="admin-input" placeholder="auto-generated" defaultValue={initial?.slug ?? ""} />
          </Field>
          <KindCategoryPicker
            categories={categories}
            initialKind={initial?.categoryKind}
            initialCategorySlug={initial?.category}
          />
          <Field label="Kind (display label, e.g. 'set of 3')">
            <input name="kind" className="admin-input" defaultValue={initial?.kind ?? ""} />
          </Field>
        </div>
        <Field label="Description" style={{ marginTop: 12 }}>
          <textarea name="description" className="admin-input" style={{ height: 100, padding: 10 }} defaultValue={initial?.description ?? ""} />
        </Field>
      </section>

      <section>
        <h3 style={{ margin: "0 0 12px", fontSize: 14, fontWeight: 600, color: "var(--admin-text-muted)", textTransform: "uppercase", letterSpacing: "0.04em" }}>Pricing &amp; stock</h3>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          <Field label="Price (₹)">
            <input name="price_rupees" type="text" inputMode="decimal" pattern="[0-9]*[.,]?[0-9]*" className="admin-input" defaultValue={paiseToRupees(initial?.pricePaise)} />
          </Field>
          <Field label="Compare-at (₹)">
            <input name="compare_at_rupees" type="text" inputMode="decimal" pattern="[0-9]*[.,]?[0-9]*" className="admin-input" defaultValue={paiseToRupees(initial?.compareAtPaise)} />
          </Field>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginTop: 12 }}>
          <Field label="Stock" hint="Only used when the product has no variants. Variants override this with their own stock.">
            <input name="stock" type="number" min="0" className="admin-input" defaultValue={String(initial?.stock ?? 0)} />
          </Field>
          <Field label="Low-stock threshold" hint="Flag the product as low-stock when stock ≤ this number. Default 1.">
            <input name="low_stock_threshold" type="number" min="0" className="admin-input" defaultValue={String(initial?.lowStockThreshold ?? 1)} />
          </Field>
        </div>
      </section>

      <section>
        <h3 style={{ margin: "0 0 12px", fontSize: 14, fontWeight: 600, color: "var(--admin-text-muted)", textTransform: "uppercase", letterSpacing: "0.04em" }}>Visibility &amp; placement</h3>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          <Field label="Status">
            <select name="status" className="admin-input" defaultValue={initial?.status ?? "draft"}>
              {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </Field>
          <Field label="Note (card badge)">
            <select name="note" className="admin-input" defaultValue={initial?.note ?? ""}>
              {NOTES.map((n) => <option key={n} value={n}>{n || "(none)"}</option>)}
            </select>
          </Field>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginTop: 12 }}>
          <Field label="Recommended" hint="Recommended products sort to the top of /shop.">
            <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13, color: "var(--admin-text-muted)", padding: "7px 0" }}>
              <input name="is_recommended" type="checkbox" value="1" defaultChecked={(initial?.isRecommended ?? 0) === 1} />
              Show at top of shop
            </label>
          </Field>
          <Field label="Rank among recommended" hint="Lower numbers come first. Tie-breaker: newest first.">
            <input name="recommended_rank" type="number" min="0" className="admin-input" defaultValue={String(initial?.recommendedRank ?? 0)} />
          </Field>
        </div>
      </section>

      <section>
        <h3 style={{ margin: "0 0 12px", fontSize: 14, fontWeight: 600, color: "var(--admin-text-muted)", textTransform: "uppercase", letterSpacing: "0.04em" }}>SEO</h3>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          <Field label="SEO title">
            <input name="seo_title" className="admin-input" defaultValue={initial?.seoTitle ?? ""} />
          </Field>
          <Field label="SEO description">
            <input name="seo_desc" className="admin-input" defaultValue={initial?.seoDesc ?? ""} />
          </Field>
        </div>
      </section>

      <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, paddingTop: 8, borderTop: "1px solid var(--admin-border)" }}>
        <button type="submit" className="admin-btn admin-btn-primary">
          {mode === "create" ? "Create product" : "Save changes"}
        </button>
      </div>
    </form>
  );
}

function Field({ label, children, required, hint, style }: { label: string; required?: boolean; hint?: string; children: React.ReactNode; style?: React.CSSProperties }) {
  return (
    <div style={style}>
      <label className="admin-label">
        {label} {required ? <span style={{ color: "var(--admin-danger)" }}>*</span> : null}
      </label>
      {children}
      {hint && <p style={{ margin: "4px 0 0", fontSize: 11, color: "var(--admin-text-dim)" }}>{hint}</p>}
    </div>
  );
}
