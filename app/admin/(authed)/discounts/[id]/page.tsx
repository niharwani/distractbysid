import Link from "next/link";
import { notFound } from "next/navigation";
import { eq, desc } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import { discountUsages, discounts } from "@/lib/db/schema";
import { DiscountForm } from "../_components/form";
import { DiscountHeaderActions } from "./_components/header-actions";
import { formatDateTime, formatINR } from "@/lib/orders/format";
import { updateDiscount } from "../actions";

export default async function EditDiscountPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: idStr } = await params;
  const id = Number.parseInt(idStr, 10);
  if (!Number.isFinite(id)) notFound();

  const db = await getDb();
  const d = await db.query.discounts.findFirst({ where: eq(discounts.id, id) });
  if (!d) notFound();

  const usages = await db
    .select()
    .from(discountUsages)
    .where(eq(discountUsages.discountId, id))
    .orderBy(desc(discountUsages.createdAt))
    .limit(50);

  const updateBound = updateDiscount.bind(null, id);

  return (
    <>
      <header className="admin-topbar">
        <h1>{d.name}</h1>
        <div style={{ display: "flex", gap: 8 }}>
          <Link href="/admin/discounts" className="admin-btn admin-btn-ghost">← Back</Link>
          <DiscountHeaderActions id={id} currentStatus={d.status} />
        </div>
      </header>

      <div className="admin-content" style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) 320px", gap: 16, alignItems: "start" }}>
        <DiscountForm initial={d} action={updateBound} submitLabel="Save changes" />

        <aside className="admin-card admin-card-pad">
          <h3 style={{ margin: "0 0 10px", fontSize: 12, fontWeight: 600, color: "var(--admin-text-muted)", textTransform: "uppercase", letterSpacing: "0.04em" }}>Usage</h3>
          <div style={{ fontSize: 13, display: "flex", flexDirection: "column", gap: 4, marginBottom: 14 }}>
            <div><strong>{d.usageCount}</strong> redemptions</div>
            {d.usageLimitTotal != null && <div style={{ color: "var(--admin-text-muted)" }}>Cap: {d.usageLimitTotal}</div>}
          </div>

          {usages.length === 0 ? (
            <p style={{ fontSize: 12, color: "var(--admin-text-dim)" }}>No redemptions yet.</p>
          ) : (
            <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: 6, maxHeight: 400, overflow: "auto" }}>
              {usages.map((u) => (
                <li key={u.id} style={{ fontSize: 12, padding: 6, background: "var(--admin-surface-2)", borderRadius: 3 }}>
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <span style={{ color: "var(--admin-text)" }}>{u.customerEmail ?? "—"}</span>
                    <span style={{ color: "var(--admin-success)" }}>−{formatINR(u.discountAppliedPaise)}</span>
                  </div>
                  <div style={{ fontSize: 10, color: "var(--admin-text-dim)" }}>
                    {u.orderId ? <Link href={`/admin/orders/${u.orderId}`}>Order #{u.orderId}</Link> : "no order"} · {formatDateTime(u.createdAt)}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </aside>
      </div>
    </>
  );
}
