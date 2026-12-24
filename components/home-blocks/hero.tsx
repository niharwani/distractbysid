import Link from "next/link";
import { VineLeft, VineRight } from "@/components/ornaments";
import type { HeroContent } from "@/lib/home-blocks/types";

export function HeroBlock({ data }: { data: HeroContent }) {
  return (
    <section style={{ position: "relative", maxWidth: 1240, margin: "0 auto", padding: "72px 32px 96px", textAlign: "center" }}>
      <VineLeft style={{ position: "absolute", left: -40, top: 20 }} />
      <VineRight style={{ position: "absolute", right: -40, top: 20 }} />
      <p className="display" style={{ fontStyle: "italic", fontSize: 26, color: "var(--rose)", margin: "0 0 16px" }}>
        {data.eyebrow}
      </p>
      <h1
        className="display"
        style={{ fontWeight: 300, fontSize: 88, lineHeight: "88px", letterSpacing: "-0.01em", margin: "0 auto", maxWidth: 900 }}
      >
        {data.title_lead}{" "}
        <em style={{ fontWeight: 400, color: "var(--moss)" }}>{data.title_em}</em>{" "}
        {data.title_trail}
      </h1>
      <p style={{ fontSize: 17, lineHeight: "28px", color: "var(--ink-muted)", margin: "28px auto 40px", maxWidth: 540 }}>
        {data.body}
      </p>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 16, justifyContent: "center" }}>
        {data.cta_primary_label && (
          <Link href={data.cta_primary_href || "#"} className="btn btn-primary">{data.cta_primary_label}</Link>
        )}
        {data.cta_secondary_label && (
          <Link href={data.cta_secondary_href || "#"} className="btn btn-outline">{data.cta_secondary_label}</Link>
        )}
      </div>

      {data.images.length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", alignItems: "flex-end", gap: 32, marginTop: 72 }}>
          {data.images.map((h, i) => (
            <figure key={i} style={{ margin: 0, flex: `0 1 ${h.size}px`, position: "relative" }}>
              <div className="arch-frame" style={{ background: h.tone === "rose" ? "var(--surface-blush)" : "transparent" }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={h.src}
                  alt=""
                  className="arch"
                  style={{ width: "100%", aspectRatio: "3 / 4", objectFit: "cover", display: "block" }}
                />
              </div>
              <figcaption className="hand" style={{ fontSize: 24, color: h.tone === "rose" ? "var(--rose)" : "var(--moss)", marginTop: 10 }}>
                {h.caption}
              </figcaption>
            </figure>
          ))}
        </div>
      )}
    </section>
  );
}
