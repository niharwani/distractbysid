import Link from "next/link";
import { desc } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import { discounts } from "@/lib/db/schema";
import { formatDateTime, formatINR } from "@/lib/orders/format";

const STATUS_COLOR: Record<string, string> = {
  active:   "#10b981",
  paused:   "#f59e0b",
  archived: "#6b7280",
};

const TYPE_LABEL: Record<string, string> = {
  percent:       "% off",
  flat:          "flat ₹",
  free_shipping: "free ship",
  bxgy:          "BXGY",
  tiered:        "tiered",
  freebie:       "freebie",
};

export default async function DiscountsListPage() {
  const db = await getDb();
  const rows = await db.select().from(discounts).orderBy(desc(discounts.createdAt));

  return (
    <>
      <header className="admin-topbar">
        <h1>Discounts</h1>
        <Link href="/admin/discounts/new" className="admin-btn admin-btn-primary">+ New discount</Link>
      </header>

      <div className="admin-content">
        <div className="admin-card" style={{ overflow: "hidden" }}>
          <table className="admin-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Code</th>
                <th>Type</th>
                <th>Scope</th>
                <th>Status</th>
                <th style={{ textAlign: "right" }}>Used</th>
                <th>Dates</th>
                <th style={{ width: 80 }}></th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr><td colSpan={8} style={{ padding: 40, textAlign: "center", color: "var(--admin-text-muted)" }}>No discounts yet.</td></tr>
              ) : rows.map((d) => (
                <tr key={d.id}>
                  <td>
                    <Link href={`/admin/discounts/${d.id}`} style={{ color: "var(--admin-text)", fontWeight: 500 }}>{d.name}</Link>
                    {d.description && <div style={{ fontSize: 11, color: "var(--admin-text-dim)" }}>{d.description}</div>}
                  </td>
                  <td>
                    {d.code ? <code style={{ fontSize: 11 }}>{d.code}</code> : <span style={{ color: "var(--admin-text-dim)", fontSize: 11 }}>auto</span>}
                  </td>
                  <td style={{ fontSize: 12 }}>{TYPE_LABEL[d.type] ?? d.type}</td>
                  <td style={{ fontSize: 12, color: "var(--admin-text-muted)" }}>{d.scope}</td>
                  <td>
                    <span className="admin-pill" style={{ color: STATUS_COLOR[d.status], borderColor: STATUS_COLOR[d.status] + "40" }}>
                      {d.status}
                    </span>
                  </td>
                  <td style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>
                    {d.usageCount}{d.usageLimitTotal != null ? ` / ${d.usageLimitTotal}` : ""}
                  </td>
                  <td style={{ fontSize: 11, color: "var(--admin-text-muted)" }}>
                    {d.startsAt ? formatDateTime(d.startsAt) : "always"} → {d.endsAt ? formatDateTime(d.endsAt) : "∞"}
                  </td>
                  <td>
                    <Link href={`/admin/discounts/${d.id}`} className="admin-btn admin-btn-ghost" style={{ height: 24, padding: "0 8px", fontSize: 11 }}>Edit</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p style={{ fontSize: 12, color: "var(--admin-text-dim)", marginTop: 12 }}>
          Automatic discounts apply themselves when the cart matches. Code discounts activate only when the customer enters the code at checkout.
          Stackable discounts combine; non-stackable discounts use the biggest applicable one.
        </p>
      </div>
    </>
  );
}
