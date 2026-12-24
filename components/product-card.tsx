import Link from "next/link";
import type { StoreProduct } from "@/lib/db/queries/storefront";

function noteColor(note: StoreProduct["note"]): string {
  if (note === "sold") return "var(--sold)";
  if (note === "just in") return "var(--moss)";
  return "var(--rose)";
}

export function ProductCard({
  product,
  mat,
  noteBg = "paper",
}: {
  product: StoreProduct;
  mat?: string;                     // card background
  noteBg?: "paper" | "blush";
}) {
  const faded = product.note === "sold";
  const price = product.note === "sold" ? "sold" : product.priceLabel;

  return (
    <Link href={`/product/${product.slug}`} className="card" style={{ background: mat ?? "transparent" }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={product.img}
        alt={product.name}
        style={{ opacity: faded ? 0.55 : 1 }}
      />
      {product.note && (
        <span
          className={`note-chip ${noteBg === "blush" ? "on-blush" : ""}`}
          style={{ color: noteColor(product.note) }}
        >
          {product.note}
        </span>
      )}
      <div className="name display">{product.name}</div>
      <div className="meta">
        <span className="kind">{product.category} · {product.kind}</span>
        <span className="price">{price}</span>
      </div>
    </Link>
  );
}
