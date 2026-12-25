import Link from "next/link";
import { notFound } from "next/navigation";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getDb } from "@/lib/db/client";
import { getOrderById } from "@/lib/orders/queries";
import { ORDER_STATUSES, STATUS_COLOR, STATUS_LABEL, formatDateTime, formatINR } from "@/lib/orders/format";
import { resolveMediaUrlSync } from "@/lib/media/url";
import { OrderActions } from "./_components/actions";
import { InvoiceSection } from "./_components/invoice-forms";

export default async function AdminOrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: idStr } = await params;
  const id = Number.parseInt(idStr, 10);
  if (!Number.isFinite(id)) notFound();

  const db = await getDb();
  const order = await getOrderById(db, id);
  if (!order) notFound();
  const { env } = await getCloudflareContext({ async: true });
  const r2PublicUrl = env.R2_PUBLIC_URL ?? "";

  return (
    <>
      <header className="admin-topbar">
        <h1>{order.number}</h1>
        <Link href="/admin/orders" className="admin-btn admin-btn-ghost">← Back</Link>
      </header>

      <div className="admin-content" style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) 360px", gap: 16, alignItems: "start" }}>
        {/* Left column — line items + timeline */}
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div className="admin-card" style={{ overflow: "hidden" }}>
            <table className="admin-table">
              <thead>
                <tr>
                  <th style={{ width: 56 }}></th>
                  <th>Item</th>
                  <th style={{ textAlign: "right" }}>Qty</th>
                  <th style={{ textAlign: "right" }}>Unit</th>
                  <th style={{ textAlign: "right" }}>Subtotal</th>
                </tr>
              </thead>
              <tbody>
                {order.items.map((it) => (
                  <tr key={it.id}>
                    <td>
                      <div style={{ width: 44, height: 44, borderRadius: 4, background: "var(--admin-surface-2)", overflow: "hidden" }}>
                        {it.imageSnapshot && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={resolveMediaUrlSync(it.imageSnapshot, r2PublicUrl)} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                        )}
                      </div>
                    </td>
                    <td>
                      {it.productId ? (
                        <Link href={`/admin/products/${it.productId}`} style={{ color: "var(--admin-text)", fontWeight: 500 }}>{it.nameSnapshot}</Link>
                      ) : (
                        <span>{it.nameSnapshot}</span>
                      )}
                      <div style={{ fontSize: 11, color: "var(--admin-text-dim)" }}>{it.categorySnapshot}{it.kindSnapshot ? ` · ${it.kindSnapshot}` : ""}</div>
                    </td>
                    <td style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{it.qty}</td>
                    <td style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{formatINR(it.unitPricePaise)}</td>
                    <td style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{formatINR(it.subtotalPaise)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr><td colSpan={4} style={{ textAlign: "right", color: "var(--admin-text-muted)" }}>Subtotal</td><td style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{formatINR(order.subtotalPaise)}</td></tr>
                <tr><td colSpan={4} style={{ textAlign: "right", color: "var(--admin-text-muted)" }}>Shipping</td><td style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{formatINR(order.shippingPaise)}</td></tr>
                {order.discountPaise > 0 && (
                  <tr><td colSpan={4} style={{ textAlign: "right", color: "var(--admin-text-muted)" }}>Discount</td><td style={{ textAlign: "right", fontVariantNumeric: "tabular-nums", color: "var(--admin-success)" }}>−{formatINR(order.discountPaise)}</td></tr>
                )}
                <tr><td colSpan={4} style={{ textAlign: "right", fontWeight: 600 }}>Total</td><td style={{ textAlign: "right", fontVariantNumeric: "tabular-nums", fontWeight: 600 }}>{formatINR(order.totalPaise)}</td></tr>
              </tfoot>
            </table>
          </div>

          <div className="admin-card admin-card-pad">
            <h3 style={{ margin: "0 0 12px", fontSize: 14, fontWeight: 600, color: "var(--admin-text-muted)", textTransform: "uppercase", letterSpacing: "0.04em" }}>Timeline</h3>
            <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: 10 }}>
              {order.events.map((e) => (
                <li key={e.id} style={{ display: "flex", gap: 10, fontSize: 13 }}>
                  <span style={{ color: "var(--admin-text-dim)", fontSize: 11, width: 130, flexShrink: 0 }}>
                    {formatDateTime(e.createdAt)}
                  </span>
                  <span style={{ flex: 1 }}>
                    <strong>{e.kind}</strong> — {e.message}
                    {e.createdBy && <span style={{ color: "var(--admin-text-dim)" }}> · {e.createdBy}</span>}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Right column — status + customer + actions */}
        <aside style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div className="admin-card admin-card-pad">
            <h3 style={{ margin: "0 0 12px", fontSize: 14, fontWeight: 600, color: "var(--admin-text-muted)", textTransform: "uppercase", letterSpacing: "0.04em" }}>Status</h3>
            <div style={{ marginBottom: 12 }}>
              <span className="admin-pill" style={{ color: STATUS_COLOR[order.status], borderColor: STATUS_COLOR[order.status] + "40", fontSize: 12 }}>
                {STATUS_LABEL[order.status]}
              </span>
            </div>
            <OrderActions order={order} />
          </div>

          <div className="admin-card admin-card-pad">
            <h3 style={{ margin: "0 0 12px", fontSize: 14, fontWeight: 600, color: "var(--admin-text-muted)", textTransform: "uppercase", letterSpacing: "0.04em" }}>Customer</h3>
            <div style={{ fontSize: 13, display: "flex", flexDirection: "column", gap: 4 }}>
              <div><strong>{order.customerName}</strong></div>
              <div><a href={`mailto:${order.customerEmail}`}>{order.customerEmail}</a></div>
              {order.customerPhone && <div>{order.customerPhone}</div>}
            </div>
          </div>

          <div className="admin-card admin-card-pad">
            <h3 style={{ margin: "0 0 12px", fontSize: 14, fontWeight: 600, color: "var(--admin-text-muted)", textTransform: "uppercase", letterSpacing: "0.04em" }}>Shipping address</h3>
            <div style={{ fontSize: 13, lineHeight: "20px" }}>
              {order.shipLine1}<br />
              {order.shipLine2 && <>{order.shipLine2}<br /></>}
              {order.shipCity}{order.shipState ? `, ${order.shipState}` : ""}<br />
              {order.shipPincode}, {order.shipCountry}
            </div>
            {order.trackingNumber && (
              <div style={{ marginTop: 12, fontSize: 12, color: "var(--admin-text-muted)", lineHeight: 1.5 }}>
                {order.trackingCourier && <>Courier: <strong style={{ color: "var(--admin-text)" }}>{order.trackingCourier}</strong><br/></>}
                AWB: <strong style={{ color: "var(--admin-text)" }}>{order.trackingNumber}</strong>
                {order.trackingUrl && <><br/><a href={order.trackingUrl} target="_blank" rel="noopener" style={{ color: "var(--admin-primary)" }}>Track parcel →</a></>}
              </div>
            )}
          </div>

          <InvoiceSection orderId={order.id} country={order.shipCountry} />

          <div className="admin-card admin-card-pad">
            <h3 style={{ margin: "0 0 12px", fontSize: 14, fontWeight: 600, color: "var(--admin-text-muted)", textTransform: "uppercase", letterSpacing: "0.04em" }}>Payment</h3>
            <div style={{ fontSize: 13, display: "flex", flexDirection: "column", gap: 4 }}>
              <div>Provider: <strong>{order.paymentProvider ?? "—"}</strong></div>
              <div>Reference: <code style={{ fontSize: 11 }}>{order.paymentRef ?? "—"}</code></div>
              {order.paidAt && <div>Paid: {formatDateTime(order.paidAt)}</div>}
            </div>
          </div>
        </aside>
      </div>
    </>
  );
}
