import { getDb } from "@/lib/db/client";
import { listCategories } from "@/lib/db/queries/categories";
import { ProductForm } from "../_components/product-form";
import { createProduct } from "../actions";

export const dynamic = "force-dynamic";

export default async function NewProductPage() {
  const db = await getDb();
  const categories = await listCategories(db);

  return (
    <>
      <header className="admin-topbar">
        <h1>New product</h1>
      </header>
      <div className="admin-content">
        <ProductForm mode="create" action={createProduct} categories={categories} />
      </div>
    </>
  );
}
