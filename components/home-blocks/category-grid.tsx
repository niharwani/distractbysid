import Link from "next/link";
import type { CategoryGridContent } from "@/lib/home-blocks/types";

export function CategoryGridBlock({ data }: { data: CategoryGridContent }) {
  return (
    <section style={{ maxWidth: 1240, margin: "0 auto", padding: "0 32px 96px" }}>
      <div style={{ textAlign: "center", marginBottom: 48 }}>
        <p className="eyebrow">{data.eyebrow}</p>
        <h2 className="display" style={{ fontWeight: 400, fontSize: 52, lineHeight: "56px", margin: "8px 0 0" }}>
          {data.title}
        </h2>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(170px, 1fr))", gap: 28 }}>
        {data.categories.map((c) => (
          <Link
            key={c.name}
            href={c.href}
            style={{ display: "block", textAlign: "center", color: "var(--ink)" }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={c.img}
              alt=""
              className="arch"
              style={{
                width: "100%",
                aspectRatio: "3 / 4",
                objectFit: "cover",
                display: "block",
                border: `8px solid ${c.mat}`,
              }}
            />
            <div className="display" style={{ fontSize: 26, marginTop: 14 }}>{c.name}</div>
          </Link>
        ))}
      </div>
    </section>
  );
}
