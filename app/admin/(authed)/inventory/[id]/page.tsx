import Link from "next/link";
import { notFound } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import { products, stockEvents } from "@/lib/db/schema";
import { formatDateTime } from "@/lib/orders/format";
import { AdjustControls } from "./_components/adjust-controls";

const KIND_LABEL: Record<string, string> = {
  order_reserve: "Order placed",
  order_release: "Order cancelled / refunded",
  admin_adjust:  "Admin adjustment",
  bulk_update:   "Bulk upload",
  product_edit:  "Product edit",
  initial:       "Initial stock",
};
const KIND_COLOR: Record<string, string> = {
  order_reserve: "#dc2626",
  order_release: "#10b981",
  admin_adjust:  "#3b82f6",
  bulk_update:   "#8b5cf6",
  product_edit:  "#6b7280",
  initial:       "#10b981",
};

export default async function InventoryProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: idStr } = await params;
  const id = Number.parseInt(idStr, 10);
  if (!Number.isFinite(id)) notFound();

  const db = await getDb();
  const product = await db.query.products.findFirst({ where: eq(products.id, id) });
  if (!product) notFound();

  const events = await db
    .select()
    .from(stockEvents)
    .where(eq(stockEvents.productId, id))
    .orderBy(desc(stockEvents.createdAt))
    .limit(100);

  const stockState =
    product.stock === 0                        ? { label: "out",     color: "var(--admin-danger)"  } :
    product.stock <= product.lowStockThreshold ? { label: "low",     color: "var(--admin-warn)"    } :
                                                 { label: "healthy", color: "var(--admin-success)" };

  return (
    <>
      <header className="admin-topbar">
        <h1>{product.name}</h1>
        <div style={{ display: "flex", gap: 8 }}>
          <Link href="/admin/inventory" className="admin-btn admin-btn-ghost">← Back</Link>
          <Link href={`/admin/products/${product.id}`} className="admin-btn">Open product</Link>
        </div>
      </header>

      <div className="admin-content" style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) 320px", gap: 16, alignItems: "start" }}>
        <div className="admin-card admin-card-pad">
          <h3 style={{ margin: "0 0 12px", fontSize: 14, fontWeight: 600, color: "var(--admin-text-muted)", textTransform: "uppercase", letterSpacing: "0.04em" }}>Stock history</h3>
          {events.length === 0 ? (
            <p style={{ fontSize: 13, color: "var(--admin-text-muted)" }}>No stock events yet.</p>
          ) : (
            <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: 8 }}>
              {events.map((e) => (
                <li key={e.id} style={{ display: "grid", gridTemplateColumns: "150px auto 1fr 60px", gap: 12, alignItems: "center", fontSize: 13, padding: "8px 10px", borderBottom: "1px solid var(--admin-border)" }}>
                  <span style={{ fontSize: 11, color: "var(--admin-text-dim)" }}>{formatDateTime(e.createdAt)}</span>
                  <span className="admin-pill" style={{ fontSize: 10, color: KIND_COLOR[e.kind], borderColor: KIND_COLOR[e.kind] + "40" }}>
                    {KIND_LABEL[e.kind] ?? e.kind}
                  </span>
                  <span style={{ fontSize: 12, color: "var(--admin-text-muted)" }}>
                    {e.reason ?? ""}
                    {e.orderId && <> · <Link href={`/admin/orders/${e.orderId}`}>order #{e.orderId}</Link></>}
                    {e.createdBy && <> · {e.createdBy}</>}
                  </span>
                  <span style={{
                    textAlign: "right",
                    fontVariantNumeric: "tabular-nums",
                    fontWeight: 500,
                    color: e.change > 0 ? "var(--admin-success)" : e.change < 0 ? "var(--admin-danger)" : "var(--admin-text-muted)",
                  }}>
                    {e.change > 0 ? "+" : ""}{e.change}
                    <span style={{ color: "var(--admin-text-dim)", fontSize: 11, fontWeight: 400 }}> → {e.stockAfter}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <aside style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div className="admin-card admin-card-pad">
            <h3 style={{ margin: "0 0 10px", fontSize: 12, fontWeight: 600, color: "var(--admin-text-muted)", textTransform: "uppercase", letterSpacing: "0.04em" }}>Current stock</h3>
            <div style={{ display: "flex", alignItems: "baseline", gap: 10 }}>
              <span style={{ fontSize: 36, fontWeight: 600, color: stockState.color, fontVariantNumeric: "tabular-nums" }}>{product.stock}</span>
              <span className="admin-pill" style={{ color: stockState.color, borderColor: stockState.color + "40" }}>{stockState.label}</span>
            </div>
            <div style={{ fontSize: 11, color: "var(--admin-text-dim)", marginTop: 6 }}>
              Low-stock threshold: {product.lowStockThreshold}
            </div>
          </div>

          <AdjustControls productId={id} />
        </aside>
      </div>
    </>
  );
}
