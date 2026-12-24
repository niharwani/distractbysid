"use client";

import { useTransition } from "react";
import { removeFromBag } from "@/lib/cart/actions";

export function BagItemControls({ productId, qty, variantId }: { productId: number; qty: number; variantId: number | null }) {
  const [pending, startTransition] = useTransition();

  return (
    <div style={{ display: "flex", gap: 14, alignItems: "center", marginTop: 6 }}>
      {qty > 1 && (
        <span style={{ fontSize: 13, color: "var(--ink-muted)" }}>qty {qty}</span>
      )}
      <button
        type="button"
        disabled={pending}
        onClick={() => startTransition(() => removeFromBag(productId, variantId))}
        style={{
          background: "none",
          border: 0,
          padding: "8px 0",
          fontSize: 11,
          letterSpacing: "0.18em",
          color: "var(--rose)",
          cursor: "pointer",
          textDecoration: "underline",
        }}
      >
        {pending ? "…" : "REMOVE"}
      </button>
    </div>
  );
}
