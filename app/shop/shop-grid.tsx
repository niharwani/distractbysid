"use client";

import { useMemo, useState } from "react";
import { ProductCard } from "@/components/product-card";
import type { StoreProduct } from "@/lib/db/queries/storefront";
import type { Category } from "@/lib/db/schema";

const SORTS = ["Recommended first", "Newest first", "Price, low to high", "Price, high to low"] as const;

function parsePrice(label: string): number {
  const m = label.match(/[\d,]+/);
  return m ? Number(m[0].replace(/,/g, "")) : 0;
}

type Kind = "all" | "jewellery" | "outfits";

export function ShopGrid({ products, categories }: { products: StoreProduct[]; categories: Category[] }) {
  const [kind, setKind]   = useState<Kind>("all");
  const [cat, setCat]     = useState<string>("all");    // category slug or "all"
  const [sort, setSort]   = useState<(typeof SORTS)[number]>("Recommended first");

  // Categories visible for the chosen kind — flat "all" merges both.
  const visibleCats = useMemo(() => {
    if (kind === "all") return categories;
    return categories.filter((c) => c.kind === kind);
  }, [categories, kind]);

  const items = useMemo(() => {
    let out = products;
    if (kind !== "all") out = out.filter((p) => p.categoryKind === kind);
    if (cat !== "all")  out = out.filter((p) => p.category === cat);

    const sorted = [...out];
    if (sort === "Newest first")          sorted.reverse();  // server already orders recommended-first newest-descending
    if (sort === "Price, low to high")    sorted.sort((a, b) => parsePrice(a.priceLabel) - parsePrice(b.priceLabel));
    if (sort === "Price, high to low")    sorted.sort((a, b) => parsePrice(b.priceLabel) - parsePrice(a.priceLabel));
    // "Recommended first" relies on the incoming server order — no-op.
    return sorted;
  }, [kind, cat, sort, products]);

  return (
    <>
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 16,
          margin: "48px 0 24px",
          padding: "20px 0",
          borderTop: "1px solid var(--hairline)",
          borderBottom: "1px solid var(--hairline)",
        }}
      >
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          <button className={`chip ${kind === "all" ? "on" : ""}`} onClick={() => { setKind("all"); setCat("all"); }}>ALL</button>
          <button className={`chip ${kind === "jewellery" ? "on" : ""}`} onClick={() => { setKind("jewellery"); setCat("all"); }}>JEWELLERY</button>
          <button className={`chip ${kind === "outfits" ? "on" : ""}`} onClick={() => { setKind("outfits"); setCat("all"); }}>OUTFITS</button>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 12, fontSize: 14, color: "var(--ink-muted)" }}>
          <span className="hand" style={{ fontSize: 22, color: "var(--moss)" }}>{items.length} treasures</span>
          <label htmlFor="sort">Sort</label>
          <select
            id="sort"
            value={sort}
            onChange={(e) => setSort(e.target.value as (typeof SORTS)[number])}
            style={{
              fontFamily: "inherit",
              fontSize: 14,
              minHeight: 44,
              padding: "0 12px",
              border: "1px solid var(--border-strong)",
              borderRadius: 2,
              background: "var(--paper)",
              color: "var(--ink)",
            }}
          >
            {SORTS.map((s) => <option key={s}>{s}</option>)}
          </select>
        </div>
      </div>

      {visibleCats.length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 32 }}>
          <button className={`chip ${cat === "all" ? "on" : ""}`} onClick={() => setCat("all")}>ALL CATEGORIES</button>
          {visibleCats.map((c) => (
            <button key={c.id} className={`chip ${c.slug === cat ? "on" : ""}`} onClick={() => setCat(c.slug)}>
              {c.name.toUpperCase()}
            </button>
          ))}
        </div>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: "40px 28px" }}>
        {items.map((p, i) => (
          <ProductCard
            key={p.slug}
            product={p}
            mat={i % 2 ? "var(--surface-pistachio)" : "var(--surface-blush)"}
          />
        ))}
      </div>
    </>
  );
}
