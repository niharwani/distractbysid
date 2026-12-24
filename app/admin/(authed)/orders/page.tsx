import Link from "next/link";
import { getDb } from "@/lib/db/client";
import { listOrders } from "@/lib/orders/queries";
import { ORDER_STATUSES, STATUS_COLOR, STATUS_LABEL, formatDateTime, formatINR } from "@/lib/orders/format";
import type { OrderStatus } from "@/lib/db/schema";

interface PageProps {
  searchParams: Promise<{ q?: string; status?: string; page?: string }>;
}

export default async function AdminOrdersPage({ searchParams }: PageProps) {
  const sp = await searchParams;
  const q      = sp.q?.trim() || undefined;
  const status = (ORDER_STATUSES.includes(sp.status as OrderStatus) ? sp.status : undefined) as OrderStatus | undefined;
  const page   = Number.parseInt(sp.page ?? "1", 10) || 1;

  const db = await getDb();
  const { rows, total, pageSize } = await listOrders(db, { q, status, page });
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const qs = new URLSearchParams();
  if (q) qs.set("q", q);
  if (status) qs.set("status", status);

  return (
    <>
      <header className="admin-topbar">
        <h1>Orders</h1>
      </header>

      <div className="admin-content" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <form method="get" className="admin-card admin-card-pad" style={{ display: "grid", gridTemplateColumns: "1fr 180px auto", gap: 10, alignItems: "end" }}>
          <div>
            <label className="admin-label" htmlFor="q">Search</label>
            <input id="q" name="q" className="admin-input" placeholder="order number, email, or name" defaultValue={q ?? ""} />
          </div>
          <div>
            <label className="admin-label" htmlFor="status">Status</label>
            <select id="status" name="status" className="admin-input" defaultValue={status ?? ""}>
              <option value="">all</option>
              {ORDER_STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
            </select>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button type="submit" className="admin-btn">Filter</button>
            <Link href="/admin/orders" className="admin-btn admin-btn-ghost">Reset</Link>
          </div>
        </form>

        <div className="admin-card" style={{ overflow: "hidden" }}>
          <table className="admin-table">
            <thead>
              <tr>
                <th>Order</th>
                <th>When</th>
                <th>Customer</th>
                <th>Status</th>
                <th style={{ textAlign: "right" }}>Items</th>
                <th style={{ textAlign: "right" }}>Total</th>
                <th style={{ width: 80 }}></th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr><td colSpan={7} style={{ padding: 40, textAlign: "center", color: "var(--admin-text-muted)" }}>No orders found.</td></tr>
              ) : rows.map((o) => (
                <tr key={o.id}>
                  <td>
                    <Link href={`/admin/orders/${o.id}`} style={{ color: "var(--admin-text)", fontWeight: 500 }}>{o.number}</Link>
                  </td>
                  <td style={{ fontSize: 12, color: "var(--admin-text-muted)" }}>{formatDateTime(o.createdAt)}</td>
                  <td>
                    <div>{o.customerName}</div>
                    <div style={{ fontSize: 11, color: "var(--admin-text-dim)" }}>{o.customerEmail}</div>
                  </td>
                  <td>
                    <span className="admin-pill" style={{ color: STATUS_COLOR[o.status], borderColor: STATUS_COLOR[o.status] + "40" }}>
                      {STATUS_LABEL[o.status]}
                    </span>
                  </td>
                  <td style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{o.itemCount}</td>
                  <td style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{formatINR(o.totalPaise)}</td>
                  <td>
                    <Link href={`/admin/orders/${o.id}`} className="admin-btn admin-btn-ghost" style={{ height: 28, padding: "0 8px", fontSize: 12 }}>Open</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div style={{ display: "flex", gap: 8, justifyContent: "center", alignItems: "center", fontSize: 13, color: "var(--admin-text-muted)" }}>
            <PageLink qs={qs} page={page - 1} disabled={page <= 1}>← Prev</PageLink>
            <span>Page {page} of {totalPages}</span>
            <PageLink qs={qs} page={page + 1} disabled={page >= totalPages}>Next →</PageLink>
          </div>
        )}
      </div>
    </>
  );
}

function PageLink({ qs, page, disabled, children }: { qs: URLSearchParams; page: number; disabled?: boolean; children: React.ReactNode }) {
  if (disabled) return <span className="admin-btn admin-btn-ghost" style={{ opacity: 0.4, cursor: "not-allowed" }}>{children}</span>;
  const next = new URLSearchParams(qs);
  next.set("page", String(page));
  return <Link href={`/admin/orders?${next.toString()}`} className="admin-btn admin-btn-ghost">{children}</Link>;
}
