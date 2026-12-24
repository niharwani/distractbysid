import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import { invoices } from "@/lib/db/schema";
import { formatDateTime, formatINR } from "@/lib/orders/format";
import type { InvoiceItemSnapshot, InvoiceShipAddressSnapshot } from "@/lib/invoices/types";
import { InvoiceActions } from "./_components/actions";

function money(paise: number, currency: string): string {
  if (currency === "INR") return formatINR(paise);
  return `${currency} ${(paise / 100).toFixed(2)}`;
}

export default async function InvoiceDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: idStr } = await params;
  const id = Number.parseInt(idStr, 10);
  if (!Number.isFinite(id)) notFound();

  const db = await getDb();
  const inv = await db.query.invoices.findFirst({ where: eq(invoices.id, id) });
  if (!inv) notFound();

  const ship  = JSON.parse(inv.shipAddressJson) as InvoiceShipAddressSnapshot;
  const items = JSON.parse(inv.itemsJson) as InvoiceItemSnapshot[];

  const pdfHref =
    inv.kind === "domestic_gst"
      ? `/admin/invoices/pdf/${inv.id}`
      : inv.externalPdfKey ?? null;

  return (
    <>
      <header className="admin-topbar">
        <h1>{inv.invoiceNumber}</h1>
        <div style={{ display: "flex", gap: 8 }}>
          <Link href="/admin/invoices" className="admin-btn admin-btn-ghost">← Back</Link>
          {pdfHref && <a href={pdfHref} target="_blank" rel="noopener" className="admin-btn">View PDF</a>}
          <InvoiceActions invoiceId={inv.id} canSend={!!inv.customerEmail} />
        </div>
      </header>

      <div className="admin-content" style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) 320px", gap: 16, alignItems: "start" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div className="admin-card admin-card-pad" style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 16 }}>
            <Stat label="Kind"      value={inv.kind === "domestic_gst" ? "Domestic GST" : "International"} />
            <Stat label="Issued"    value={formatDateTime(inv.issuedAt)} />
            <Stat label="Currency"  value={inv.currency} />
            <Stat label="Order"     value={<Link href={`/admin/orders/${inv.orderId}`}>#{inv.orderId}</Link>} />
          </div>

          <div className="admin-card" style={{ overflow: "hidden" }}>
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Item</th>
                  <th style={{ textAlign: "right" }}>Qty</th>
                  <th style={{ textAlign: "right" }}>Unit</th>
                  <th style={{ textAlign: "right" }}>Amount</th>
                </tr>
              </thead>
              <tbody>
                {items.map((it, i) => (
                  <tr key={i}>
                    <td>
                      <div style={{ fontWeight: 500 }}>{it.name}</div>
                      {(it.category || it.kind) && (
                        <div style={{ fontSize: 11, color: "var(--admin-text-dim)" }}>
                          {[it.category, it.kind].filter(Boolean).join(" · ")}
                        </div>
                      )}
                    </td>
                    <td style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{it.qty}</td>
                    <td style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{money(it.unit_price_paise, inv.currency)}</td>
                    <td style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{money(it.subtotal_paise, inv.currency)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr><td colSpan={3} style={{ textAlign: "right", color: "var(--admin-text-muted)" }}>Subtotal</td><td style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{money(inv.subtotalPaise, inv.currency)}</td></tr>
                {inv.shippingPaise > 0 && (
                  <tr><td colSpan={3} style={{ textAlign: "right", color: "var(--admin-text-muted)" }}>Shipping</td><td style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{money(inv.shippingPaise, inv.currency)}</td></tr>
                )}
                {inv.discountPaise > 0 && (
                  <tr><td colSpan={3} style={{ textAlign: "right", color: "var(--admin-text-muted)" }}>Discount</td><td style={{ textAlign: "right", fontVariantNumeric: "tabular-nums", color: "var(--admin-success)" }}>−{money(inv.discountPaise, inv.currency)}</td></tr>
                )}
                {inv.isInterstate && inv.igstPaise > 0 && (
                  <tr><td colSpan={3} style={{ textAlign: "right", color: "var(--admin-text-muted)" }}>IGST ({(inv.gstRateBps / 100).toFixed(2)}%)</td><td style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{money(inv.igstPaise, inv.currency)}</td></tr>
                )}
                {!inv.isInterstate && (inv.cgstPaise > 0 || inv.sgstPaise > 0) && (
                  <>
                    <tr><td colSpan={3} style={{ textAlign: "right", color: "var(--admin-text-muted)" }}>CGST ({(inv.gstRateBps / 200).toFixed(2)}%)</td><td style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{money(inv.cgstPaise, inv.currency)}</td></tr>
                    <tr><td colSpan={3} style={{ textAlign: "right", color: "var(--admin-text-muted)" }}>SGST ({(inv.gstRateBps / 200).toFixed(2)}%)</td><td style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{money(inv.sgstPaise, inv.currency)}</td></tr>
                  </>
                )}
                <tr><td colSpan={3} style={{ textAlign: "right", fontWeight: 600 }}>Total</td><td style={{ textAlign: "right", fontVariantNumeric: "tabular-nums", fontWeight: 600 }}>{money(inv.totalPaise, inv.currency)}</td></tr>
              </tfoot>
            </table>
          </div>
        </div>

        <aside style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div className="admin-card admin-card-pad">
            <h3 style={{ margin: "0 0 10px", fontSize: 12, fontWeight: 600, color: "var(--admin-text-muted)", textTransform: "uppercase", letterSpacing: "0.04em" }}>Customer</h3>
            <div style={{ fontSize: 13, display: "flex", flexDirection: "column", gap: 4 }}>
              <div style={{ fontWeight: 500 }}>{inv.customerName}</div>
              <a href={`mailto:${inv.customerEmail}`} style={{ fontSize: 12 }}>{inv.customerEmail}</a>
              {inv.customerPhone && <div style={{ fontSize: 12 }}>{inv.customerPhone}</div>}
            </div>
          </div>

          <div className="admin-card admin-card-pad">
            <h3 style={{ margin: "0 0 10px", fontSize: 12, fontWeight: 600, color: "var(--admin-text-muted)", textTransform: "uppercase", letterSpacing: "0.04em" }}>Ship to</h3>
            <div style={{ fontSize: 13, lineHeight: "20px" }}>
              {ship.line1}<br />
              {ship.line2 && <>{ship.line2}<br /></>}
              {ship.city}{ship.state ? `, ${ship.state}` : ""}<br />
              {ship.pincode}, {ship.country}
            </div>
          </div>

          <div className="admin-card admin-card-pad">
            <h3 style={{ margin: "0 0 10px", fontSize: 12, fontWeight: 600, color: "var(--admin-text-muted)", textTransform: "uppercase", letterSpacing: "0.04em" }}>Email status</h3>
            <div style={{ fontSize: 13, display: "flex", flexDirection: "column", gap: 4 }}>
              <div>Sent: <strong>{inv.sendCount}×</strong></div>
              {inv.lastSentAt && <div style={{ fontSize: 12, color: "var(--admin-text-muted)" }}>Last sent: {formatDateTime(inv.lastSentAt)}</div>}
              {inv.lastSentTo && <div style={{ fontSize: 12, color: "var(--admin-text-muted)" }}>To: {inv.lastSentTo}</div>}
              {inv.lastSendError && <div style={{ fontSize: 12, color: "var(--admin-danger)" }}>Last error: {inv.lastSendError}</div>}
            </div>
          </div>

          {inv.notes && (
            <div className="admin-card admin-card-pad">
              <h3 style={{ margin: "0 0 10px", fontSize: 12, fontWeight: 600, color: "var(--admin-text-muted)", textTransform: "uppercase", letterSpacing: "0.04em" }}>Notes</h3>
              <div style={{ fontSize: 13, whiteSpace: "pre-wrap" }}>{inv.notes}</div>
            </div>
          )}
        </aside>
      </div>
    </>
  );
}

function Stat({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <div style={{ fontSize: 11, color: "var(--admin-text-dim)", textTransform: "uppercase", letterSpacing: "0.04em" }}>{label}</div>
      <div style={{ fontSize: 14, marginTop: 4 }}>{value}</div>
    </div>
  );
}
