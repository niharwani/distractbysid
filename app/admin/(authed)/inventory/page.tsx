import Link from "next/link";
import { and, desc, eq, inArray, like, or, sql } from "drizzle-orm";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getDb } from "@/lib/db/client";
import { mediaAssets, productMedia, products } from "@/lib/db/schema";
import { resolveMediaUrlSync } from "@/lib/media/url";

interface PageProps {
  searchParams: Promise<{ q?: string; cat?: string; filter?: string; page?: string }>;
}

const CATEGORIES = ["bangles", "cuffs", "necklaces", "earrings", "bags", "bundles", "outfits"] as const;
const FILTERS = [
  { v: "",         label: "all" },
  { v: "low",      label: "low stock" },
  { v: "out",      label: "out of stock" },
  { v: "healthy",  label: "healthy stock" },
] as const;

export default async function InventoryListPage({ searchParams }: PageProps) {
  const sp = await searchParams;
  const q      = sp.q?.trim() || undefined;
  const cat    = sp.cat || undefined;
  const filter = (sp.filter as typeof FILTERS[number]["v"]) || "";
  const page   = Number.parseInt(sp.page ?? "1", 10) || 1;
  const pageSize = 25;

  const db = await getDb();
  const { env } = await getCloudflareContext({ async: true });
  const r2PublicUrl = env.R2_PUBLIC_URL ?? "";

  const filters = [];
  if (q) {
    const term = `%${q.toLowerCase()}%`;
    filters.push(or(like(sql`lower(${products.name})`, term), like(sql`lower(${products.slug})`, term)));
  }
  if (cat) filters.push(eq(products.category, cat));
  if (filter === "low")     filters.push(sql`${products.stock} > 0 AND ${products.stock} <= ${products.lowStockThreshold}`);
  if (filter === "out")     filters.push(eq(products.stock, 0));
  if (filter === "healthy") filters.push(sql`${products.stock} > ${products.lowStockThreshold}`);

  const where = filters.length ? and(...filters) : undefined;

  const [{ count }] = await db.select({ count: sql<number>`count(*)` }).from(products).where(where);
  const totalPages = Math.max(1, Math.ceil(Number(count) / pageSize));

  const rows = await db
    .select({
      id:         products.id,
      slug:       products.slug,
      name:       products.name,
      category:   products.category,
      stock:      products.stock,
      threshold:  products.lowStockThreshold,
      status:     products.status,
      storageKey: mediaAssets.storageKey,
    })
    .from(products)
    .leftJoin(productMedia, and(eq(productMedia.productId, products.id), eq(productMedia.isPrimary, 1)))
    .leftJoin(mediaAssets, eq(mediaAssets.id, productMedia.mediaId))
    .where(where)
    .orderBy(desc(sql`CASE WHEN ${products.stock} = 0 THEN 2 WHEN ${products.stock} <= ${products.lowStockThreshold} THEN 1 ELSE 0 END`), products.name)
    .limit(pageSize)
    .offset((page - 1) * pageSize);

  // Pull alert counts for the summary row
  const [alerts] = await db
    .select({
      low: sql<number>`SUM(CASE WHEN ${products.stock} > 0 AND ${products.stock} <= ${products.lowStockThreshold} THEN 1 ELSE 0 END)`,
      out: sql<number>`SUM(CASE WHEN ${products.stock} = 0 THEN 1 ELSE 0 END)`,
    })
    .from(products);

  const qs = new URLSearchParams();
  if (q) qs.set("q", q);
  if (cat) qs.set("cat", cat);
  if (filter) qs.set("filter", filter);

  return (
    <>
      <header className="admin-topbar">
        <h1>Inventory</h1>
      </header>

      <div className="admin-content" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10 }}>
          <AlertCard label="Out of stock" count={Number(alerts.out)} color="var(--admin-danger)" href="/admin/inventory?filter=out" />
          <AlertCard label="Low stock"    count={Number(alerts.low)} color="var(--admin-warn)"    href="/admin/inventory?filter=low" />
          <AlertCard label="Healthy"      count={Number(count) - Number(alerts.out) - Number(alerts.low)} color="var(--admin-success)" href="/admin/inventory?filter=healthy" />
        </div>

        <form method="get" className="admin-card admin-card-pad" style={{ display: "grid", gridTemplateColumns: "1fr 160px 160px auto", gap: 10, alignItems: "end" }}>
          <div>
            <label className="admin-label" htmlFor="q">Search</label>
            <input id="q" name="q" className="admin-input" placeholder="name or slug" defaultValue={q ?? ""} />
          </div>
          <div>
            <label className="admin-label" htmlFor="cat">Category</label>
            <select id="cat" name="cat" className="admin-input" defaultValue={cat ?? ""}>
              <option value="">all</option>
              {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label className="admin-label" htmlFor="filter">Filter</label>
            <select id="filter" name="filter" className="admin-input" defaultValue={filter}>
              {FILTERS.map((f) => <option key={f.v} value={f.v}>{f.label}</option>)}
            </select>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button type="submit" className="admin-btn">Filter</button>
            <Link href="/admin/inventory" className="admin-btn admin-btn-ghost">Reset</Link>
          </div>
        </form>

        <div className="admin-card" style={{ overflow: "hidden" }}>
          <table className="admin-table">
            <thead>
              <tr>
                <th style={{ width: 64 }}></th>
                <th>Product</th>
                <th>Category</th>
                <th style={{ textAlign: "right" }}>Stock</th>
                <th style={{ textAlign: "right" }}>Threshold</th>
                <th>State</th>
                <th style={{ width: 90 }}></th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr><td colSpan={7} style={{ padding: 40, textAlign: "center", color: "var(--admin-text-muted)" }}>Nothing to show.</td></tr>
              ) : rows.map((p) => {
                const state =
                  p.stock === 0                     ? { label: "out",     color: "var(--admin-danger)"  } :
                  p.stock <= p.threshold            ? { label: "low",     color: "var(--admin-warn)"    } :
                                                      { label: "healthy", color: "var(--admin-success)" };
                return (
                  <tr key={p.id}>
                    <td>
                      <div style={{ width: 40, height: 40, borderRadius: 4, background: "var(--admin-surface-2)", overflow: "hidden" }}>
                        {p.storageKey && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={resolveMediaUrlSync(p.storageKey, r2PublicUrl)} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                        )}
                      </div>
                    </td>
                    <td>
                      <Link href={`/admin/inventory/${p.id}`} style={{ color: "var(--admin-text)", fontWeight: 500 }}>{p.name}</Link>
                      <div style={{ fontSize: 11, color: "var(--admin-text-dim)" }}>{p.slug}</div>
                    </td>
                    <td style={{ textTransform: "capitalize" }}>{p.category}</td>
                    <td style={{ textAlign: "right", fontVariantNumeric: "tabular-nums", fontWeight: 500, color: state.color }}>{p.stock}</td>
                    <td style={{ textAlign: "right", fontVariantNumeric: "tabular-nums", color: "var(--admin-text-muted)" }}>{p.threshold}</td>
                    <td>
                      <span className="admin-pill" style={{ color: state.color, borderColor: state.color + "40" }}>{state.label}</span>
                    </td>
                    <td>
                      <Link href={`/admin/inventory/${p.id}`} className="admin-btn admin-btn-ghost" style={{ height: 24, padding: "0 8px", fontSize: 11 }}>Adjust</Link>
                    </td>
                  </tr>
                );
              })}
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

function AlertCard({ label, count, color, href }: { label: string; count: number; color: string; href: string }) {
  return (
    <Link href={href} className="admin-card" style={{ padding: "14px 16px", display: "flex", alignItems: "center", justifyContent: "space-between", textDecoration: "none" }}>
      <div>
        <div style={{ fontSize: 11, color: "var(--admin-text-dim)", textTransform: "uppercase", letterSpacing: "0.04em" }}>{label}</div>
        <div style={{ fontSize: 24, fontWeight: 600, color, marginTop: 2, fontVariantNumeric: "tabular-nums" }}>{count}</div>
      </div>
    </Link>
  );
}

function PageLink({ qs, page, disabled, children }: { qs: URLSearchParams; page: number; disabled?: boolean; children: React.ReactNode }) {
  if (disabled) return <span className="admin-btn admin-btn-ghost" style={{ opacity: 0.4, cursor: "not-allowed" }}>{children}</span>;
  const next = new URLSearchParams(qs);
  next.set("page", String(page));
  return <Link href={`/admin/inventory?${next.toString()}`} className="admin-btn admin-btn-ghost">{children}</Link>;
}
