import { notFound } from "next/navigation";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { asc, eq } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import { getProductById } from "@/lib/db/queries/products";
import { listCategories } from "@/lib/db/queries/categories";
import { productVariants } from "@/lib/db/schema";
import { ProductForm } from "../_components/product-form";
import { MediaGallery } from "../_components/media-gallery";
import { VariantsPanel } from "../_components/variants-panel";
import { ProductHeaderActions } from "../_components/header-actions";
import { updateProduct } from "../actions";

export default async function EditProductPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string }> }) {
  const { id: idStr } = await params;
  const sp = await searchParams;
  const id = Number.parseInt(idStr, 10);
  if (!Number.isFinite(id)) notFound();

  const db = await getDb();
  const product = await getProductById(db, id);
  if (!product) notFound();

  const [categories, variants, { env }] = await Promise.all([
    listCategories(db),
    db.select().from(productVariants).where(eq(productVariants.productId, id)).orderBy(asc(productVariants.sort), asc(productVariants.id)),
    getCloudflareContext({ async: true }),
  ]);
  const updateBound = updateProduct.bind(null, id);

  return (
    <>
      <header className="admin-topbar">
        <h1>{product.name}</h1>
        <ProductHeaderActions productId={id} />
      </header>
      <div className="admin-content" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {sp.saved === "1" && (
          <div className="admin-alert" style={{ borderColor: "var(--admin-success)", background: "rgba(16,185,129,0.06)", color: "var(--admin-success)" }}>
            Saved.
          </div>
        )}
        <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) 360px", gap: 16, alignItems: "start" }}>
          <ProductForm mode="edit" action={updateBound} initial={product} categories={categories} />
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <MediaGallery productId={id} media={product.media} r2PublicUrl={env.R2_PUBLIC_URL} />
            <VariantsPanel productId={id} variants={variants} />
          </div>
        </div>
      </div>
    </>
  );
}
