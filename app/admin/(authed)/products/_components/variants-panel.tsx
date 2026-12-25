import type { ProductVariant } from "@/lib/db/schema";
import { addVariant, deleteVariant, updateVariant } from "../actions";

function paiseToRupees(p: number | null): string {
  if (p == null) return "";
  return (p / 100).toFixed(2);
}

export function VariantsPanel({ productId, variants }: { productId: number; variants: ProductVariant[] }) {
  return (
    <aside className="admin-card admin-card-pad" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <div>
        <h3 style={{ margin: 0, fontSize: 14, fontWeight: 600, color: "var(--admin-text-muted)", textTransform: "uppercase", letterSpacing: "0.04em" }}>
          Variants
        </h3>
        <p style={{ margin: "4px 0 0", fontSize: 11, color: "var(--admin-text-dim)" }}>
          Colour + size options. When variants exist, each one has its own stock; the product-level stock on the main form becomes a fallback.
        </p>
      </div>

      {variants.length === 0 ? (
        <p style={{ fontSize: 13, color: "var(--admin-text-muted)", margin: 0 }}>No variants yet. Add one below.</p>
      ) : (
        <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: 10 }}>
          {variants.map((v) => (
            <li key={v.id} style={{ padding: 10, border: "1px solid var(--admin-border)", borderRadius: "var(--admin-radius-sm)", display: "flex", flexDirection: "column", gap: 6 }}>
              <form action={updateVariant.bind(null, v.id, productId)} style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
                <label style={{ fontSize: 11, color: "var(--admin-text-dim)" }}>
                  Colour
                  <input name="colour" defaultValue={v.colour ?? ""} className="admin-input" placeholder="moss / rose" />
                </label>
                <label style={{ fontSize: 11, color: "var(--admin-text-dim)" }}>
                  Size
                  <input name="size" defaultValue={v.size ?? ""} className="admin-input" placeholder="XS / S / M / L" />
                </label>
                <label style={{ fontSize: 11, color: "var(--admin-text-dim)" }}>
                  SKU (optional)
                  <input name="sku" defaultValue={v.sku ?? ""} className="admin-input" />
                </label>
                <label style={{ fontSize: 11, color: "var(--admin-text-dim)" }}>
                  Price override (₹)
                  <input name="price_rupees" type="text" inputMode="decimal" pattern="[0-9]*[.,]?[0-9]*" defaultValue={paiseToRupees(v.pricePaise)} className="admin-input" placeholder="base" />
                </label>
                <label style={{ fontSize: 11, color: "var(--admin-text-dim)", gridColumn: "span 2" }}>
                  Stock
                  <input name="stock" type="number" min={0} defaultValue={String(v.stock)} className="admin-input" />
                </label>
                <div style={{ display: "flex", gap: 6, justifyContent: "flex-end", gridColumn: "span 2" }}>
                  <button type="submit" className="admin-btn admin-btn-ghost" style={{ height: 26, fontSize: 11 }}>Save</button>
                </div>
              </form>
              <form action={deleteVariant.bind(null, v.id, productId)} style={{ display: "flex", justifyContent: "flex-end" }}>
                <button type="submit" className="admin-btn admin-btn-ghost" style={{ height: 24, fontSize: 11, color: "var(--admin-danger)" }}>Delete</button>
              </form>
            </li>
          ))}
        </ul>
      )}

      <form action={addVariant.bind(null, productId)} style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6, borderTop: "1px solid var(--admin-border)", paddingTop: 12 }}>
        <label style={{ fontSize: 11, color: "var(--admin-text-dim)" }}>
          Colour
          <input name="colour" className="admin-input" placeholder="moss" />
        </label>
        <label style={{ fontSize: 11, color: "var(--admin-text-dim)" }}>
          Size
          <input name="size" className="admin-input" placeholder="S" />
        </label>
        <label style={{ fontSize: 11, color: "var(--admin-text-dim)" }}>
          Stock
          <input name="stock" type="number" min={0} defaultValue="0" className="admin-input" />
        </label>
        <label style={{ fontSize: 11, color: "var(--admin-text-dim)" }}>
          Price override (₹)
          <input name="price_rupees" type="text" inputMode="decimal" pattern="[0-9]*[.,]?[0-9]*" className="admin-input" placeholder="use base" />
        </label>
        <button type="submit" className="admin-btn admin-btn-primary" style={{ gridColumn: "span 2", marginTop: 4 }}>Add variant</button>
      </form>
    </aside>
  );
}
