import { desc, isNull, isNotNull } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import { requireAdmin } from "@/lib/auth/require-admin";
import { checkoutLeads } from "@/lib/db/schema";
import { formatINR } from "@/lib/orders/format";
import { deleteLead, sendRecoveryEmail } from "./actions";

export const dynamic = "force-dynamic";

interface LeadItem {
  name?: string;
  qty?: number;
  unit?: number;
}

function parseItems(raw: string | null): LeadItem[] {
  if (!raw) return [];
  try { return JSON.parse(raw) as LeadItem[]; } catch { return []; }
}

function relative(unix: number): string {
  const now  = Math.floor(Date.now() / 1000);
  const diff = now - unix;
  if (diff < 60)      return `${diff}s ago`;
  if (diff < 3600)    return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400)   return `${Math.floor(diff / 3600)}h ago`;
  if (diff < 86400 * 30) return `${Math.floor(diff / 86400)}d ago`;
  return new Date(unix * 1000).toLocaleDateString("en-IN");
}

export default async function LeadsPage() {
  await requireAdmin();
  const db = await getDb();

  const [open, converted] = await Promise.all([
    db.select().from(checkoutLeads).where(isNull(checkoutLeads.convertedOrderId)).orderBy(desc(checkoutLeads.lastSeenAt)).limit(100),
    db.select().from(checkoutLeads).where(isNotNull(checkoutLeads.convertedOrderId)).orderBy(desc(checkoutLeads.createdAt)).limit(25),
  ]);

  return (
    <>
      <header className="admin-topbar">
        <h1>Checkout leads</h1>
      </header>
      <div className="admin-content" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <div className="admin-card admin-card-pad">
          <p style={{ margin: 0, color: "var(--admin-text-muted)", fontSize: 13, lineHeight: 1.5 }}>
            Captured when a shopper enters their email on the <code>/bag</code> details step but doesn&rsquo;t complete the order.
            Open leads can be nudged with a recovery email — the send is one-shot per click, and we log it to the audit trail.
          </p>
        </div>

        <section className="admin-card">
          <div style={{ padding: "12px 16px", borderBottom: "1px solid var(--admin-border)", display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
            <h2 style={{ margin: 0, fontSize: 14, fontWeight: 600, color: "var(--admin-text-muted)", textTransform: "uppercase", letterSpacing: "0.04em" }}>
              Open ({open.length})
            </h2>
            <span style={{ fontSize: 11, color: "var(--admin-text-dim)" }}>Most recent first</span>
          </div>

          {open.length === 0 ? (
            <p style={{ padding: 20, margin: 0, fontSize: 13, color: "var(--admin-text-dim)" }}>No open leads — everyone who entered their email completed the order.</p>
          ) : (
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Email</th>
                  <th>Name</th>
                  <th>Pieces</th>
                  <th style={{ textAlign: "right" }}>Subtotal</th>
                  <th>Captured</th>
                  <th>Last seen</th>
                  <th>Recovery sent</th>
                  <th style={{ width: 220 }}></th>
                </tr>
              </thead>
              <tbody>
                {open.map((lead) => {
                  const items = parseItems(lead.cartItems);
                  const pieces = items.reduce((n, i) => n + (i.qty ?? 0), 0);
                  const sentStr = lead.recoverySentAt ? relative(lead.recoverySentAt) : "—";
                  return (
                    <tr key={lead.id}>
                      <td style={{ fontSize: 13 }}>{lead.email}</td>
                      <td style={{ fontSize: 13, color: "var(--admin-text-muted)" }}>{lead.name ?? "—"}</td>
                      <td style={{ fontSize: 12, color: "var(--admin-text-muted)", maxWidth: 240, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={items.map((i) => i.name).join(", ")}>
                        {pieces} · {items.slice(0, 2).map((i) => i.name).join(", ")}{items.length > 2 ? " +" + (items.length - 2) : ""}
                      </td>
                      <td style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{formatINR(lead.cartSubtotalPaise)}</td>
                      <td style={{ fontSize: 12, color: "var(--admin-text-dim)" }}>{relative(lead.createdAt)}</td>
                      <td style={{ fontSize: 12, color: "var(--admin-text-dim)" }}>{relative(lead.lastSeenAt)}</td>
                      <td style={{ fontSize: 12, color: lead.recoverySentAt ? "var(--admin-success)" : "var(--admin-text-dim)" }}>{sentStr}</td>
                      <td style={{ textAlign: "right" }}>
                        <form action={sendRecoveryEmail.bind(null, lead.id)} style={{ display: "inline" }}>
                          <button type="submit" className="admin-btn" style={{ marginRight: 6 }}>
                            {lead.recoverySentAt ? "Resend" : "Send recovery"}
                          </button>
                        </form>
                        <form action={deleteLead.bind(null, lead.id)} style={{ display: "inline" }}>
                          <button type="submit" className="admin-btn admin-btn-ghost" style={{ color: "var(--admin-danger)" }}>Delete</button>
                        </form>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </section>

        {converted.length > 0 && (
          <section className="admin-card">
            <div style={{ padding: "12px 16px", borderBottom: "1px solid var(--admin-border)" }}>
              <h2 style={{ margin: 0, fontSize: 14, fontWeight: 600, color: "var(--admin-text-muted)", textTransform: "uppercase", letterSpacing: "0.04em" }}>
                Recently converted
              </h2>
            </div>
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Email</th>
                  <th>Captured</th>
                  <th style={{ textAlign: "right" }}>Subtotal</th>
                  <th>→ Order</th>
                </tr>
              </thead>
              <tbody>
                {converted.map((lead) => (
                  <tr key={lead.id}>
                    <td style={{ fontSize: 13 }}>{lead.email}</td>
                    <td style={{ fontSize: 12, color: "var(--admin-text-dim)" }}>{relative(lead.createdAt)}</td>
                    <td style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{formatINR(lead.cartSubtotalPaise)}</td>
                    <td style={{ fontSize: 12 }}>#{lead.convertedOrderId}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}
      </div>
    </>
  );
}
