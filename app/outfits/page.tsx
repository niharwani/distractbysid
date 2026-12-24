export const dynamic = "force-dynamic";

import { AnnouncementBar } from "@/components/announcement-bar";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { OutfitsCurl } from "@/components/ornaments";
import { getDb } from "@/lib/db/client";
import { listStoreProducts } from "@/lib/db/queries/storefront";
import { listCategories } from "@/lib/db/queries/categories";
import { OutfitsGrid } from "./outfits-grid";

export default async function OutfitsPage() {
  const db = await getDb();
  const [outfits, categories] = await Promise.all([
    listStoreProducts(db, { categoryKind: "outfits" }),
    listCategories(db, "outfits"),
  ]);

  return (
    <>
      <AnnouncementBar />
      <SiteHeader active="outfits" />

      <section style={{ position: "relative", maxWidth: 1240, margin: "0 auto", padding: "72px 32px 56px", textAlign: "center" }}>
        <OutfitsCurl />
        <p className="display" style={{ fontStyle: "italic", fontSize: 26, color: "var(--moss)", margin: "0 0 12px" }}>
          the wardrobe in the woods
        </p>
        <h1 className="display" style={{ fontWeight: 300, fontSize: 80, lineHeight: "84px", margin: 0 }}>
          outfits
        </h1>
        <p style={{ fontSize: 17, lineHeight: "28px", color: "var(--ink-muted)", margin: "20px auto 0", maxWidth: 560 }}>
          Vintage pieces, each styled with jewellery from the drawer. Buy the outfit on its own, or the whole look in one go.
        </p>
      </section>

      <OutfitsGrid outfits={outfits} categories={categories} />

      <section className="band blush">
        <div style={{ maxWidth: 880, margin: "0 auto", padding: "80px 32px", textAlign: "center" }}>
          <h2 className="display" style={{ fontWeight: 400, fontSize: 44, lineHeight: "50px", margin: "0 0 16px" }}>
            a note on fit
          </h2>
          <p style={{ fontSize: 16, lineHeight: "27px", color: "var(--ink-muted)", margin: 0 }}>
            Vintage sizes run differently from today&apos;s. Every outfit lists its measurements flat — bust, waist and length in inches. Not sure? Message us on Instagram before you buy.
          </p>
        </div>
      </section>

      <SiteFooter />
    </>
  );
}
