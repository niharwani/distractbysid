import type { TestimonialsContent } from "@/lib/home-blocks/types";
import type { Testimonial } from "@/lib/db/schema";
import { getDb } from "@/lib/db/client";
import { listActiveStoreTestimonials } from "@/lib/db/queries/testimonials";

export async function TestimonialsBlock({ data }: { data: TestimonialsContent }) {
  const db = await getDb();
  const quotes = await listActiveStoreTestimonials(db, Math.max(1, Math.min(12, data.limit || 6)));
  if (quotes.length === 0) return null;

  return (
    <section className="band blush">
      <div style={{ maxWidth: 1240, margin: "0 auto", padding: "80px 32px" }}>
        <div style={{ textAlign: "center", marginBottom: 56 }}>
          <p className="hand" style={{ fontSize: 22, color: "var(--rose)", margin: 0 }}>{data.eyebrow}</p>
          <h2 className="display" style={{ fontWeight: 300, fontSize: 48, lineHeight: "52px", margin: "4px 0 0" }}
              dangerouslySetInnerHTML={{ __html: data.title }} />
        </div>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
            gap: 24,
          }}
        >
          {quotes.map((q) => (
            <QuoteCard key={q.id} q={q} />
          ))}
        </div>
      </div>
    </section>
  );
}

function QuoteCard({ q }: { q: Testimonial }) {
  return (
    <figure
      style={{
        margin: 0,
        background: "var(--surface-ivory, #fbf5ee)",
        padding: "28px 28px 24px",
        border: "1px solid var(--hairline)",
        display: "flex",
        flexDirection: "column",
        gap: 16,
      }}
    >
      {q.rating ? (
        <div aria-label={`${q.rating} out of 5`} style={{ color: "var(--rose)", letterSpacing: 2 }}>
          {"★".repeat(q.rating)}<span style={{ color: "var(--hairline)" }}>{"★".repeat(Math.max(0, 5 - q.rating))}</span>
        </div>
      ) : null}
      <blockquote style={{ margin: 0, fontSize: 16, lineHeight: "26px", color: "var(--ink)", fontStyle: "italic" }}>
        &ldquo;{q.body}&rdquo;
      </blockquote>
      <figcaption style={{ display: "flex", alignItems: "center", gap: 12 }}>
        {q.authorImage ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img src={q.authorImage} alt="" style={{ width: 40, height: 40, borderRadius: "50%", objectFit: "cover" }} />
        ) : (
          <div style={{ width: 40, height: 40, borderRadius: "50%", background: "var(--surface-blush)", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--rose)", fontWeight: 500 }}>
            {q.authorName.slice(0, 1).toUpperCase()}
          </div>
        )}
        <div style={{ display: "flex", flexDirection: "column", lineHeight: 1.2 }}>
          <span style={{ fontSize: 14, fontWeight: 500, color: "var(--ink)" }}>{q.authorName}</span>
          {q.authorHandle && <span style={{ fontSize: 12, color: "var(--ink-muted)" }}>{q.authorHandle}</span>}
        </div>
      </figcaption>
    </figure>
  );
}
