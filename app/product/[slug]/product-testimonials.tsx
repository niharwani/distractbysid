import type { Testimonial } from "@/lib/db/schema";

export function ProductTestimonials({ testimonials }: { testimonials: Testimonial[] }) {
  return (
    <section style={{ marginTop: 96 }}>
      <div style={{ textAlign: "center", marginBottom: 32 }}>
        <p className="hand" style={{ fontSize: 22, color: "var(--rose)", margin: 0 }}>in their words</p>
        <h2 className="display" style={{ fontWeight: 400, fontSize: 38, lineHeight: "42px", margin: "4px 0 0" }}>
          what they&apos;re saying
        </h2>
      </div>
      <div style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
        gap: 20,
      }}>
        {testimonials.map((t) => (
          <figure key={t.id} style={{ margin: 0, background: "var(--surface-blush)", padding: 24, border: "1px solid var(--hairline)", display: "flex", flexDirection: "column", gap: 12 }}>
            {t.rating ? (
              <div aria-label={`${t.rating} / 5`} style={{ color: "var(--rose)", letterSpacing: 2 }}>
                {"★".repeat(t.rating)}<span style={{ color: "var(--hairline)" }}>{"★".repeat(Math.max(0, 5 - t.rating))}</span>
              </div>
            ) : null}
            <blockquote style={{ margin: 0, fontSize: 15, lineHeight: "25px", color: "var(--ink)", fontStyle: "italic" }}>
              &ldquo;{t.body}&rdquo;
            </blockquote>
            <figcaption style={{ display: "flex", alignItems: "center", gap: 10 }}>
              {t.authorImage ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img src={t.authorImage} alt="" style={{ width: 32, height: 32, borderRadius: "50%", objectFit: "cover" }} />
              ) : (
                <div style={{ width: 32, height: 32, borderRadius: "50%", background: "var(--paper)", border: "1px solid var(--hairline)", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--rose)", fontSize: 12, fontWeight: 500 }}>
                  {t.authorName.slice(0, 1).toUpperCase()}
                </div>
              )}
              <div style={{ display: "flex", flexDirection: "column", lineHeight: 1.2 }}>
                <span style={{ fontSize: 13, fontWeight: 500 }}>{t.authorName}</span>
                {t.authorHandle && <span style={{ fontSize: 11, color: "var(--ink-muted)" }}>{t.authorHandle}</span>}
              </div>
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}
