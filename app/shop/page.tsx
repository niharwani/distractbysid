// Force dynamic rendering — reads products from D1 per request.
export const dynamic = "force-dynamic";

import { AnnouncementBar } from "@/components/announcement-bar";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { ShopVine } from "@/components/ornaments";
import { getDb } from "@/lib/db/client";
import { listStoreProducts } from "@/lib/db/queries/storefront";
import { listCategories } from "@/lib/db/queries/categories";
import { ShopGrid } from "./shop-grid";

// Server Component — fetches all active products once, hands off to the client
// grid for snappy in-browser filter/sort. Fine for catalogues up to a few
// hundred; past that we'd switch to URL-param filters + server-side pagination.
export default async function ShopPage() {
  const db = await getDb();
  const [products, categories] = await Promise.all([
    listStoreProducts(db),
    listCategories(db),
  ]);

  return (
    <>
      <AnnouncementBar />
      <SiteHeader active="shop" />

      <main style={{ maxWidth: 1240, margin: "0 auto", padding: "64px 32px 96px" }}>
        <div style={{ position: "relative", textAlign: "center" }}>
          <ShopVine style={{ position: "absolute", right: 0, top: -20 }} />
          <p className="eyebrow">every piece, one of one</p>
          <h1 className="display" style={{ fontWeight: 300, fontSize: 72, lineHeight: "76px", margin: "10px 0 0" }}>
            the drawer
          </h1>
          <p style={{ fontSize: 16, lineHeight: "27px", color: "var(--ink-muted)", margin: "16px auto 0", maxWidth: 520 }}>
            If you love it, don&apos;t wait — it won&apos;t come back.
          </p>
        </div>

        <ShopGrid products={products} categories={categories} />
      </main>

      <SiteFooter />
    </>
  );
}
