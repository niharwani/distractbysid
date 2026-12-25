import Link from "next/link";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getDb } from "@/lib/db/client";
import { listProducts } from "@/lib/db/queries/products";
import type { ProductStatus } from "@/lib/db/schema";
import { ProductsTable } from "./_components/products-table";

interface PageProps {
  searchParams: Promise<{
    q?: string;
    cat?: string;
    status?: string;
    page?: string;
  }>;
}

const CATEGORIES = ["bangles", "cuffs", "necklaces", "earrings", "bags", "bundles", "outfits"] as const;
const STATUSES: ProductStatus[] = ["draft", "active", "archived"];

export default async function ProductsListPage({ searchParams }: PageProps) {
  const sp = await searchParams;
  const q        = sp.q?.trim() || undefined;
  const category = sp.cat || undefined;
  const status   = (sp.status as ProductStatus) || undefined;
  const page     = Number.parseInt(sp.page ?? "1", 10) || 1;

  const db = await getDb();
  const { env } = await getCloudflareContext({ async: true });
  const { rows, total, pageSize } = await listProducts(db, { q, category, status, page });

  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const qs = new URLSearchParams();
  if (q) qs.set("q", q);
  if (category) qs.set("cat", category);
  if (status) qs.set("status", status);

  return (
    <>
      <header className="admin-topbar">
        <h1>Products</h1>
        <div style={{ display: "flex", gap: 8 }}>
          <a href="/admin/products/export" className="admin-btn">Export XLSX</a>
          <Link href="/admin/bulk-upload" className="admin-btn">Bulk upload</Link>
          <Link href="/admin/products/new" className="admin-btn admin-btn-primary">+ New product</Link>
        </div>
      </header>

      <div className="admin-content">
        <form method="get" className="admin-card admin-card-pad" style={{ marginBottom: 16, display: "grid", gridTemplateColumns: "1fr 160px 140px auto", gap: 10, alignItems: "end" }}>
          <div>
            <label className="admin-label" htmlFor="q">Search</label>
            <input id="q" name="q" className="admin-input" placeholder="name or slug" defaultValue={q ?? ""} />
          </div>
          <div>
            <label className="admin-label" htmlFor="cat">Category</label>
            <select id="cat" name="cat" className="admin-input" defaultValue={category ?? ""}>
              <option value="">all</option>
              {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label className="admin-label" htmlFor="status">Status</label>
            <select id="status" name="status" className="admin-input" defaultValue={status ?? ""}>
              <option value="">all</option>
              {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button type="submit" className="admin-btn">Filter</button>
            <Link href="/admin/products" className="admin-btn admin-btn-ghost">Reset</Link>
          </div>
        </form>

        <ProductsTable rows={rows} r2PublicUrl={env.R2_PUBLIC_URL ?? ""} />

        {totalPages > 1 && (
          <div style={{ display: "flex", gap: 8, justifyContent: "center", alignItems: "center", marginTop: 16, fontSize: 13, color: "var(--admin-text-muted)" }}>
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
  return <Link href={`/admin/products?${next.toString()}`} className="admin-btn admin-btn-ghost">{children}</Link>;
}
