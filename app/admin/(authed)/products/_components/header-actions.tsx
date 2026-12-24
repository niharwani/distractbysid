"use client";

import { useTransition } from "react";
import { deleteProduct, duplicateProduct } from "../actions";

export function ProductHeaderActions({ productId }: { productId: number }) {
  const [pending, startTransition] = useTransition();

  return (
    <div style={{ display: "flex", gap: 8 }}>
      <button
        type="button"
        className="admin-btn"
        disabled={pending}
        onClick={() => startTransition(() => duplicateProduct(productId))}
      >
        Duplicate
      </button>
      <button
        type="button"
        className="admin-btn"
        disabled={pending}
        style={{ color: "var(--admin-danger)", borderColor: "var(--admin-danger)" }}
        onClick={() => {
          if (!confirm("Delete this product? Media stays in the library.")) return;
          startTransition(() => deleteProduct(productId));
        }}
      >
        Delete
      </button>
    </div>
  );
}
