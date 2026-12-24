"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { StoreProduct } from "@/lib/db/queries/storefront";
import type { Category } from "@/lib/db/schema";

const MATS = ["var(--surface-blush)", "var(--surface-pistachio)", "var(--surface-blush)", "var(--surface-pistachio)"];

export function OutfitsGrid({ outfits, categories }: { outfits: StoreProduct[]; categories: Category[] }) {
  const [cat, setCat] = useState<string>("all");

  const looks = useMemo(() => {
    if (cat === "all") return outfits;
    return outfits.filter((o) => o.category === cat);
  }, [outfits, cat]);

  return (
    <>
      {categories.length > 0 && (
        <div style={{ maxWidth: 1240, margin: "0 auto", padding: "0 32px 48px", display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 10 }}>
          <button
            className={`chip ${cat === "all" ? "on-moss" : ""}`}
            onClick={() => setCat("all")}
            style={{ padding: "0 24px" }}
          >
            ALL
          </button>
          {categories.map((c) => (
            <button
              key={c.id}
              className={`chip ${cat === c.slug ? "on-moss" : ""}`}
              onClick={() => setCat(c.slug)}
              style={{ padding: "0 24px" }}
            >
              {c.name.toUpperCase()}
            </button>
          ))}
        </div>
      )}

      {looks.length === 0 ? (
        <section style={{ maxWidth: 1240, margin: "0 auto", padding: "0 32px 96px", textAlign: "center" }}>
          <p style={{ fontSize: 16, color: "var(--ink-muted)", lineHeight: "27px", maxWidth: 480, margin: "0 auto" }}>
            No outfits in the garden just yet. Follow along on Instagram — we&rsquo;ll let you know when the next drop lands.
          </p>
        </section>
      ) : (
        <section
          style={{
            maxWidth: 1240,
            margin: "0 auto",
            padding: "0 32px 96px",
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(340px, 1fr))",
            gap: "40px 32px",
          }}
        >
          {looks.map((l, i) => {
            const faded = l.note === "sold";
            return (
              <Link
                key={l.slug}
                href={`/product/${l.slug}`}
                style={{ display: "flex", flexDirection: "column", textDecoration: "none", color: "inherit" }}
              >
                <div className="arch-frame" style={{ position: "relative", background: MATS[i % MATS.length], padding: 8 }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={l.img}
                    alt={l.name}
                    className="arch"
                    style={{
                      width: "100%",
                      aspectRatio: "3 / 4",
                      objectFit: "cover",
                      display: "block",
                      opacity: faded ? 0.55 : 1,
                    }}
                  />
                  {l.note && (
                    <span
                      className="hand"
                      style={{
                        position: "absolute",
                        top: 28,
                        left: -8,
                        fontSize: 24,
                        color: l.note === "sold" ? "var(--sold)" : "var(--rose)",
                        transform: "rotate(-6deg)",
                        background: "var(--paper)",
                        padding: "0 8px",
                      }}
                    >
                      {l.note}
                    </span>
                  )}
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12, marginTop: 18 }}>
                  <h2 className="display" style={{ fontWeight: 400, fontSize: 30, lineHeight: "34px", margin: 0 }}>
                    {l.name}
                  </h2>
                  <span style={{ fontSize: 15, letterSpacing: "0.04em", whiteSpace: "nowrap" }}>
                    {l.note === "sold" ? "sold" : l.priceLabel}
                  </span>
                </div>
                <p style={{ fontSize: 14, color: "var(--ink-muted)", margin: "6px 0 0" }}>
                  {l.category}{l.kind ? ` · ${l.kind}` : ""}
                </p>
              </Link>
            );
          })}
        </section>
      )}
    </>
  );
}
