import Link from "next/link";
import { ProductCard } from "@/components/product-card";
import { getDb } from "@/lib/db/client";
import { listFreshPicks } from "@/lib/db/queries/storefront";
import type { FreshlyPickedContent } from "@/lib/home-blocks/types";

export async function FreshlyPickedBlock({ data }: { data: FreshlyPickedContent }) {
  const db = await getDb();
  const items = await listFreshPicks(db, data.limit || 4);
  if (items.length === 0) return null;

  return (
    <section className="band pistachio">
      <div style={{ maxWidth: 1240, margin: "0 auto", padding: "96px 32px" }}>
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "flex-end", gap: 16, marginBottom: 48 }}>
          <div>
            <p className="eyebrow moss">{data.eyebrow}</p>
            <h2 className="display" style={{ fontWeight: 400, fontSize: 52, lineHeight: "56px", margin: "8px 0 0" }}>
              {data.title}
            </h2>
          </div>
          {data.view_all_label && (
            <Link
              href={data.view_all_href || "/shop"}
              style={{ color: "var(--moss)", fontSize: 12, fontWeight: 500, letterSpacing: "0.22em", borderBottom: "1px solid var(--moss)", paddingBottom: 4 }}
            >
              {data.view_all_label}
            </Link>
          )}
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(250px, 1fr))", gap: 28 }}>
          {items.map((p) => (
            <ProductCard key={p.slug} product={p} mat="var(--paper)" noteBg="blush" />
          ))}
        </div>
      </div>
    </section>
  );
}
