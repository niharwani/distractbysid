import Link from "next/link";
import { Dress } from "@/components/ornaments";
import type { OutfitsTeaserContent } from "@/lib/home-blocks/types";

export function OutfitsTeaserBlock({ data }: { data: OutfitsTeaserContent }) {
  return (
    <section style={{ maxWidth: 1240, margin: "0 auto", padding: "96px 32px", display: "flex", flexWrap: "wrap", gap: 64, alignItems: "center" }}>
      <div style={{ flex: "1 1 380px", minWidth: 0 }}>
        <p className="hand" style={{ fontSize: 28, color: "var(--rose)", margin: "0 0 4px" }}>{data.tagline}</p>
        <h2 className="display" style={{ fontWeight: 400, fontSize: 64, lineHeight: "64px", margin: 0 }}>
          {data.title_lead} <em style={{ color: "var(--moss)" }}>{data.title_em}</em>
        </h2>
        <p style={{ fontSize: 17, lineHeight: "28px", color: "var(--ink-muted)", margin: "24px 0 36px", maxWidth: 440 }}>
          {data.body}
        </p>
        {data.cta_label && (
          <Link href={data.cta_href || "/outfits"} className="btn btn-moss">{data.cta_label}</Link>
        )}
      </div>
      <div
        style={{
          flex: "1 1 520px",
          minWidth: 0,
          display: "grid",
          gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
          gap: 20,
          alignItems: "end",
        }}
      >
        {data.placeholders.map((l, i) => (
          <Link
            key={i}
            href={data.cta_href || "/outfits"}
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: 12,
              background: l.bg,
              borderRadius: "999px 999px 0 0",
              height: `${l.height}px`,
              color: "var(--ink-muted)",
              fontSize: 13,
            }}
          >
            <Dress fill={l.fill} />
            <span>[outfit photo]</span>
          </Link>
        ))}
      </div>
    </section>
  );
}
