import Link from "next/link";
import { getDb } from "@/lib/db/client";
import {
  getDashboardStats,
  getOrdersPerDay,
  getTopCategories,
  getTopProducts,
  getRecentOrders,
  getLowStockProducts,
} from "@/lib/dashboard/queries";
import { formatINR, STATUS_COLOR, STATUS_LABEL } from "@/lib/orders/format";
import { HBarChart, KpiCard, Section } from "./_components/dashboard-ui";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  const db = await getDb();
  const [stats, perDay, categories, topProducts, recentOrders, lowStock] = await Promise.all([
    getDashboardStats(db),
    getOrdersPerDay(db, 14),
    getTopCategories(db, 6),
    getTopProducts(db, 6),
    getRecentOrders(db, 8),
    getLowStockProducts(db, 6),
  ]);

  const perDayRows = perDay.map((d) => ({
    key: d.dateIso,
    label: d.dateLabel,
    value: d.count,
    valueLabel: d.count === 0 ? "—" : String(d.count),
    suffix: d.revenuePaise > 0 ? formatINR(d.revenuePaise) : undefined,
  }));

  const categoryRows = categories.map((c) => ({
    key: c.category,
    label: <span style={{ textTransform: "capitalize" }}>{c.category}</span>,
    value: c.revenuePaise,
    valueLabel: formatINR(c.revenuePaise),
    suffix: <>· {c.orders} order{c.orders === 1 ? "" : "s"}</>,
  }));

  const productRows = topProducts.map((p) => ({
    key: p.slug,
    label: (
      <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
        {p.img && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={p.img} alt="" style={{ width: 18, height: 18, borderRadius: 2, objectFit: "cover", flexShrink: 0 }} />
        )}
        <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.name}</span>
      </span>
    ),
    value: p.revenuePaise,
    valueLabel: formatINR(p.revenuePaise),
    suffix: <>· {p.unitsSold}×</>,
    href: p.productId ? `/admin/products/${p.productId}` : undefined,
  }));

  return (
    <>
      <header className="admin-topbar">
        <h1>Dashboard</h1>
      </header>

      <div className="admin-content" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        {/* ─── Top KPIs ─────────────────────────────── */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 12 }}>
          <KpiCard
            label="Revenue · today"
            value={formatINR(stats.revenue.today)}
            sub={<>{stats.orders.today} order{stats.orders.today === 1 ? "" : "s"}</>}
            tint="rose"
          />
          <KpiCard
            label="Revenue · last 7 days"
            value={formatINR(stats.revenue.week)}
            sub={<>{stats.orders.week} order{stats.orders.week === 1 ? "" : "s"}</>}
          />
          <KpiCard
            label="Revenue · last 30 days"
            value={formatINR(stats.revenue.month)}
            sub={<>{stats.orders.month} order{stats.orders.month === 1 ? "" : "s"}</>}
          />
          <KpiCard
            label="Lifetime"
            value={formatINR(stats.revenue.lifetime)}
            sub={<>{stats.orders.lifetime} orders · AOV {formatINR(stats.aov)}</>}
            tint="moss"
          />
        </div>

        {/* ─── Alert strip ─────────────────────────────── */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(6, 1fr)", gap: 10 }}>
          <AlertStat label="Pending payment"     count={stats.pending.pendingPayment} color="var(--admin-warn)"    href="/admin/orders?status=pending_payment" />
          <AlertStat label="To fulfil"           count={stats.pending.processing}     color="var(--admin-info)"    href="/admin/orders?status=paid" />
          <AlertStat label="Shipped"             count={stats.pending.shipped}        color="#8b5cf6"              href="/admin/orders?status=shipped" />
          <AlertStat label="Out of stock"        count={stats.alerts.outOfStock}      color="var(--admin-danger)"  href="/admin/inventory?filter=out" />
          <AlertStat label="Low stock"           count={stats.alerts.lowStock}        color="var(--admin-warn)"    href="/admin/inventory?filter=low" />
          <AlertStat label="Abandoned leads"     count={stats.alerts.abandonedLeads}  color="var(--admin-text-muted)" href="#" />
        </div>

        {/* ─── Charts row ─────────────────────────────── */}
        <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: 12 }}>
          <Section
            title="Orders — last 14 days"
            right={<Link href="/admin/orders" style={{ fontSize: 11, letterSpacing: "0.1em", color: "var(--admin-primary)" }}>ALL ORDERS →</Link>}
          >
            <HBarChart rows={perDayRows} emptyLabel="No orders yet." />
          </Section>
          <Section title="Top categories">
            <HBarChart rows={categoryRows} color="var(--admin-success)" emptyLabel="No sales yet." />
          </Section>
        </div>

        {/* ─── Top products + recent orders ─────────────────────────────── */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          <Section
            title="Top products by revenue"
            right={<Link href="/admin/products" style={{ fontSize: 11, letterSpacing: "0.1em", color: "var(--admin-primary)" }}>ALL PRODUCTS →</Link>}
          >
            <HBarChart rows={productRows} emptyLabel="No sales yet." />
          </Section>
          <Section
            title="Recent orders"
            right={<Link href="/admin/orders" style={{ fontSize: 11, letterSpacing: "0.1em", color: "var(--admin-primary)" }}>SEE ALL →</Link>}
          >
            {recentOrders.length === 0 ? (
              <p style={{ fontSize: 12, color: "var(--admin-text-dim)", textAlign: "center", padding: "20px 0" }}>No orders yet.</p>
            ) : (
              <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: 2 }}>
                {recentOrders.map((o) => (
                  <li key={o.id}>
                    <Link href={`/admin/orders/${o.id}`} style={{ display: "grid", gridTemplateColumns: "80px 1fr auto auto", alignItems: "center", gap: 10, padding: "8px 6px", borderRadius: 3, color: "var(--admin-text)" }}>
                      <span style={{ fontSize: 11, color: "var(--admin-text-muted)" }}>{o.number}</span>
                      <span style={{ fontSize: 13, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{o.customerName}</span>
                      <span className="admin-pill" style={{ fontSize: 10, color: STATUS_COLOR[o.status as keyof typeof STATUS_COLOR], borderColor: STATUS_COLOR[o.status as keyof typeof STATUS_COLOR] + "40" }}>
                        {STATUS_LABEL[o.status as keyof typeof STATUS_LABEL] ?? o.status}
                      </span>
                      <span style={{ fontSize: 12, fontVariantNumeric: "tabular-nums", textAlign: "right" }}>{formatINR(o.totalPaise)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Section>
        </div>

        {/* ─── Low stock ─────────────────────────────── */}
        <Section
          title="Needs attention — low or out of stock"
          right={<Link href="/admin/inventory" style={{ fontSize: 11, letterSpacing: "0.1em", color: "var(--admin-primary)" }}>INVENTORY →</Link>}
        >
          {lowStock.length === 0 ? (
            <p style={{ fontSize: 12, color: "var(--admin-text-dim)", textAlign: "center", padding: "20px 0" }}>All stocked up.</p>
          ) : (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: 10 }}>
              {lowStock.map((p) => {
                const state = p.stock === 0
                  ? { color: "var(--admin-danger)", label: "out" }
                  : { color: "var(--admin-warn)",   label: "low" };
                return (
                  <Link key={p.id} href={`/admin/inventory/${p.id}`} style={{ display: "flex", gap: 10, alignItems: "center", padding: 8, border: "1px solid var(--admin-border)", borderRadius: "var(--admin-radius-sm)", color: "var(--admin-text)" }}>
                    <div style={{ width: 40, height: 40, background: "var(--admin-surface-2)", borderRadius: 3, overflow: "hidden" }}>
                      {p.img && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={p.img} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                      )}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 13, fontWeight: 500, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.name}</div>
                      <div style={{ fontSize: 11, color: "var(--admin-text-dim)", textTransform: "capitalize" }}>{p.category}</div>
                    </div>
                    <span style={{ fontSize: 12, color: state.color, fontWeight: 500 }}>
                      {p.stock} <span className="admin-pill" style={{ marginLeft: 4, fontSize: 10, color: state.color, borderColor: state.color + "40" }}>{state.label}</span>
                    </span>
                  </Link>
                );
              })}
            </div>
          )}
        </Section>

        {/* ─── Catalogue snapshot ─────────────────────────────── */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 10 }}>
          <AlertStat label="Active products"  count={stats.catalogue.active}   color="var(--admin-success)"    href="/admin/products?status=active" />
          <AlertStat label="Draft products"   count={stats.catalogue.draft}    color="var(--admin-text-muted)" href="/admin/products?status=draft" />
          <AlertStat label="Draft posts"      count={stats.alerts.draftPosts}  color="var(--admin-text-muted)" href="/admin/blog" />
          <AlertStat label="Archived"         count={stats.catalogue.archived} color="var(--admin-text-muted)" href="/admin/products?status=archived" />
        </div>
      </div>
    </>
  );
}

function AlertStat({ label, count, color, href }: { label: string; count: number; color: string; href: string }) {
  return (
    <Link href={href} className="admin-card" style={{ padding: "10px 12px", display: "flex", justifyContent: "space-between", alignItems: "center", textDecoration: "none", color: "var(--admin-text)" }}>
      <span style={{ fontSize: 11, color: "var(--admin-text-dim)", textTransform: "uppercase", letterSpacing: "0.04em" }}>{label}</span>
      <span style={{ fontSize: 18, fontWeight: 600, color, fontVariantNumeric: "tabular-nums" }}>{count}</span>
    </Link>
  );
}
