// Force dynamic rendering — product data comes from D1 per request.
export const dynamic = "force-dynamic";

import Link from "next/link";
import { notFound } from "next/navigation";
import { AnnouncementBar } from "@/components/announcement-bar";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { Divider } from "@/components/ornaments";
import { getDb } from "@/lib/db/client";
import { getStoreProduct, listRelated } from "@/lib/db/queries/storefront";
import { listActiveProductTestimonials } from "@/lib/db/queries/testimonials";
import { ProductDetailStage } from "./product-stage";
import { ProductTestimonials } from "./product-testimonials";

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;

  const db = await getDb();
  const product = await getStoreProduct(db, slug);
  if (!product) notFound();

  const [related, testimonials] = await Promise.all([
    listRelated(db, product, 4),
    listActiveProductTestimonials(db, product.id, 6),
  ]);
  const mats = ["var(--surface-pistachio)", "var(--surface-blush)", "var(--surface-pistachio)", "var(--surface-blush)"];

  return (
    <>
      <AnnouncementBar />
      <SiteHeader />

      <main style={{ maxWidth: 1240, margin: "0 auto", padding: "40px 32px 96px" }}>
        <p className="label-sm" style={{ color: "var(--ink-muted)", margin: "0 0 32px" }}>
          <Link href="/shop" style={{ color: "var(--ink-muted)" }}>SHOP</Link> / {product.category.toUpperCase()} / {product.name.toUpperCase()}
        </p>

        <ProductDetailStage product={product} productId={product.id} />

        {testimonials.length > 0 && <ProductTestimonials testimonials={testimonials} />}

        {/* You might also love */}
        {related.length > 0 && (
          <section style={{ marginTop: 112 }}>
            <div style={{ textAlign: "center", marginBottom: 40 }}>
              <Divider />
              <h2 className="display" style={{ fontWeight: 400, fontSize: 44, lineHeight: "50px", margin: "12px 0 0" }}>
                you might also love
              </h2>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))", gap: 28 }}>
              {related.map((p, i) => (
                <Link
                  key={p.slug}
                  href={`/product/${p.slug}`}
                  className="card"
                  style={{ background: mats[i % mats.length], padding: "14px 14px 18px" }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.img} alt={p.name} />
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "baseline", marginTop: 14 }}>
                    <span className="display" style={{ fontSize: 22 }}>{p.name}</span>
                    <span style={{ fontSize: 14, whiteSpace: "nowrap" }}>{p.priceLabel}</span>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}
      </main>

      <SiteFooter />
    </>
  );
}
