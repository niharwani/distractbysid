import type { TenetsContent } from "@/lib/home-blocks/types";

export function TenetsBlock({ data }: { data: TenetsContent }) {
  return (
    <section className="band blush">
      <div
        style={{
          maxWidth: 1240,
          margin: "0 auto",
          padding: "80px 32px",
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
          gap: 48,
          textAlign: "center",
        }}
      >
        {data.tenets.map((t) => (
          <div key={t.title}>
            <div className="display" style={{ fontSize: 30, marginBottom: 10 }}>{t.title}</div>
            <p style={{ margin: 0, fontSize: 15, lineHeight: "25px", color: "var(--ink-muted)" }}>{t.body}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
