import Link from "next/link";
import { desc, eq, sql } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import { invoices, orders } from "@/lib/db/schema";
import { formatDateTime, formatINR } from "@/lib/orders/format";

export default async function InvoicesListPage() {
  const db = await getDb();
  const rows = await db
    .select({
      id:            invoices.id,
      invoiceNumber: invoices.invoiceNumber,
      kind:          invoices.kind,
      orderId:       invoices.orderId,
      orderNumber:   orders.number,
      customerName:  invoices.customerName,
      customerEmail: invoices.customerEmail,
      totalPaise:    invoices.totalPaise,
      currency:      invoices.currency,
      issuedAt:      invoices.issuedAt,
      sendCount:     invoices.sendCount,
      lastSentAt:    invoices.lastSentAt,
    })
    .from(invoices)
    .leftJoin(orders, eq(orders.id, invoices.orderId))
    .orderBy(desc(invoices.issuedAt))
    .limit(100);

  return (
    <>
      <header className="admin-topbar">
        <h1>Invoices</h1>
      </header>

      <div className="admin-content">
        <div className="admin-card" style={{ overflow: "hidden" }}>
          <table className="admin-table">
            <thead>
              <tr>
                <th>Invoice</th>
                <th>Kind</th>
                <th>Order</th>
                <th>Customer</th>
                <th>Issued</th>
                <th style={{ textAlign: "right" }}>Total</th>
                <th>Sent</th>
                <th style={{ width: 120 }}></th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr><td colSpan={8} style={{ padding: 40, textAlign: "center", color: "var(--admin-text-muted)" }}>No invoices yet.</td></tr>
              ) : rows.map((r) => (
                <tr key={r.id}>
                  <td>
                    <Link href={`/admin/invoices/${r.id}`} style={{ color: "var(--admin-text)", fontWeight: 500 }}>{r.invoiceNumber}</Link>
                  </td>
                  <td>
                    <span className="admin-pill" style={{ fontSize: 11, color: r.kind === "domestic_gst" ? "var(--admin-primary)" : "#3b82f6", borderColor: (r.kind === "domestic_gst" ? "var(--admin-primary)" : "#3b82f6") + "40" }}>
                      {r.kind === "domestic_gst" ? "GST" : "INTL"}
                    </span>
                  </td>
                  <td>
                    <Link href={`/admin/orders/${r.orderId}`} style={{ color: "var(--admin-text-muted)" }}>{r.orderNumber ?? `#${r.orderId}`}</Link>
                  </td>
                  <td>
                    <div>{r.customerName}</div>
                    <div style={{ fontSize: 11, color: "var(--admin-text-dim)" }}>{r.customerEmail}</div>
                  </td>
                  <td style={{ fontSize: 12, color: "var(--admin-text-muted)" }}>{formatDateTime(r.issuedAt)}</td>
                  <td style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>
                    {r.currency === "INR" ? formatINR(r.totalPaise) : `${r.currency} ${(r.totalPaise / 100).toFixed(2)}`}
                  </td>
                  <td style={{ fontSize: 12 }}>
                    {r.sendCount > 0 ? (
                      <span style={{ color: "var(--admin-success)" }}>✓ {r.sendCount}×</span>
                    ) : (
                      <span style={{ color: "var(--admin-text-dim)" }}>—</span>
                    )}
                  </td>
                  <td>
                    <Link href={`/admin/invoices/${r.id}`} className="admin-btn admin-btn-ghost" style={{ height: 24, padding: "0 8px", fontSize: 11 }}>Open</Link>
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
