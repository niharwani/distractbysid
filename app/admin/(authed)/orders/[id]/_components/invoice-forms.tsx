import Link from "next/link";
import { eq, desc } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import { invoices } from "@/lib/db/schema";
import { DEFAULT_GST_RATE_BPS } from "@/lib/invoices/company";
import { formatDateTime, formatINR } from "@/lib/orders/format";
import { issueGstInvoiceAction, uploadInternationalInvoiceAction } from "../../../invoices/actions";

export async function InvoiceSection({ orderId, country }: { orderId: number; country: string }) {
  const db = await getDb();
  const existing = await db
    .select()
    .from(invoices)
    .where(eq(invoices.orderId, orderId))
    .orderBy(desc(invoices.issuedAt));

  const isInternational = country.toUpperCase() !== "IN";

  const issueBound  = issueGstInvoiceAction.bind(null, orderId);
  const uploadBound = uploadInternationalInvoiceAction.bind(null, orderId);

  return (
    <div className="admin-card admin-card-pad">
      <h3 style={{ margin: "0 0 12px", fontSize: 14, fontWeight: 600, color: "var(--admin-text-muted)", textTransform: "uppercase", letterSpacing: "0.04em" }}>
        Invoices
      </h3>

      {/* Existing invoices */}
      {existing.length > 0 && (
        <ul style={{ listStyle: "none", padding: 0, margin: "0 0 14px", display: "flex", flexDirection: "column", gap: 6 }}>
          {existing.map((inv) => (
            <li key={inv.id} style={{ display: "grid", gridTemplateColumns: "1fr auto auto", alignItems: "center", gap: 10, padding: "6px 8px", borderRadius: "var(--admin-radius-sm)", background: "var(--admin-surface-2)", border: "1px solid var(--admin-border)" }}>
              <div style={{ minWidth: 0 }}>
                <Link href={`/admin/invoices/${inv.id}`} style={{ fontSize: 12, fontWeight: 500 }}>{inv.invoiceNumber}</Link>
                <div style={{ fontSize: 10, color: "var(--admin-text-dim)" }}>
                  {inv.kind === "domestic_gst" ? "GST" : "INTL"} · {formatDateTime(inv.issuedAt)} · {inv.currency === "INR" ? formatINR(inv.totalPaise) : `${inv.currency} ${(inv.totalPaise / 100).toFixed(2)}`}
                </div>
              </div>
              <span style={{ fontSize: 10, color: inv.sendCount > 0 ? "var(--admin-success)" : "var(--admin-text-dim)" }}>
                {inv.sendCount > 0 ? `sent ${inv.sendCount}×` : "not sent"}
              </span>
              <Link href={`/admin/invoices/${inv.id}`} className="admin-btn admin-btn-ghost" style={{ height: 22, padding: "0 6px", fontSize: 10 }}>Open</Link>
            </li>
          ))}
        </ul>
      )}

      {/* Issue a new one */}
      {isInternational ? (
        <form action={uploadBound} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <div style={{ fontSize: 11, color: "var(--admin-text-muted)", marginBottom: 4 }}>
            Upload an international invoice PDF (hosted URL for now; R2 upload lands with Phase 4b).
          </div>
          <label className="admin-label" style={{ margin: 0 }}>PDF URL</label>
          <input name="pdf_url" className="admin-input" placeholder="https://..." required style={{ height: 30, fontSize: 12 }} />
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
            <div>
              <label className="admin-label" style={{ margin: 0 }}>Currency</label>
              <input name="currency" className="admin-input" defaultValue="USD" required style={{ height: 30, fontSize: 12 }} />
            </div>
            <div>
              <label className="admin-label" style={{ margin: 0 }}>Amount</label>
              <input name="amount" className="admin-input" type="text" inputMode="decimal" pattern="[0-9]*[.,]?[0-9]*" required style={{ height: 30, fontSize: 12 }} />
            </div>
          </div>
          <label className="admin-label" style={{ margin: 0 }}>Invoice number (optional)</label>
          <input name="invoice_number" className="admin-input" placeholder="auto if blank" style={{ height: 30, fontSize: 12 }} />
          <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: "var(--admin-text-muted)" }}>
            <input type="checkbox" name="auto_send" defaultChecked /> Auto-email to customer
          </label>
          <button type="submit" className="admin-btn admin-btn-primary" style={{ height: 30, fontSize: 12 }}>Upload international invoice</button>
        </form>
      ) : (
        <form action={issueBound} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <div style={{ fontSize: 11, color: "var(--admin-text-muted)", marginBottom: 4 }}>
            Generate a GST invoice from the current order snapshot. PDF regenerates on demand.
          </div>
          <label className="admin-label" style={{ margin: 0 }}>GST rate</label>
          <select name="gst_rate_bps" className="admin-input" defaultValue={String(DEFAULT_GST_RATE_BPS)} style={{ height: 30, fontSize: 12 }}>
            <option value="0">0% (zero-rated)</option>
            <option value="300">3%</option>
            <option value="500">5%</option>
            <option value="1200">12%</option>
            <option value="1800">18%</option>
          </select>
          <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: "var(--admin-text-muted)" }}>
            <input type="checkbox" name="auto_send" /> Auto-email to customer (attaches PDF)
          </label>
          <button type="submit" className="admin-btn admin-btn-primary" style={{ height: 30, fontSize: 12 }}>Issue GST invoice</button>
        </form>
      )}
    </div>
  );
}
