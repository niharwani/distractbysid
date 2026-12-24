"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { StoreProductDetail, StoreVariant } from "@/lib/db/queries/storefront";
import { addToBag } from "@/lib/cart/actions";

function fmtINR(paise: number): string {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(paise / 100);
}

export function ProductDetailStage({ product, productId }: { product: StoreProductDetail; productId: number }) {
  const router = useRouter();
  const gallery = product.gallery.length > 0 ? product.gallery : [product.img];
  const [pic, setPic] = useState(0);
  const [added, setAdded] = useState(false);
  const [pending, startTransition] = useTransition();

  const hasVariants = product.variants.length > 0;
  const colours = useMemo(() => uniq(product.variants.map((v) => v.colour).filter((x): x is string => !!x)), [product.variants]);
  const sizes   = useMemo(() => uniq(product.variants.map((v) => v.size).filter((x): x is string => !!x)),   [product.variants]);

  // Auto-pick a sane default — first available colour/size if present.
  const firstAvail = product.variants.find((v) => v.isAvailable);
  const [pickedColour, setPickedColour] = useState<string | null>(firstAvail?.colour ?? null);
  const [pickedSize,   setPickedSize]   = useState<string | null>(firstAvail?.size   ?? null);

  const activeVariant: StoreVariant | null = useMemo(() => {
    if (!hasVariants) return null;
    return product.variants.find((v) =>
      (colours.length === 0 || v.colour === pickedColour) &&
      (sizes.length   === 0 || v.size   === pickedSize)
    ) ?? null;
  }, [hasVariants, product.variants, pickedColour, pickedSize, colours.length, sizes.length]);

  const soldOut = hasVariants
    ? !activeVariant?.isAvailable
    : product.note === "sold" || product.stock <= 0;

  // Chosen price: variant override wins if a variant is active.
  const priceLabel = activeVariant ? fmtINR(activeVariant.pricePaise) : product.priceLabel;

  function handleAdd() {
    startTransition(async () => {
      await addToBag(productId, 1, activeVariant?.id ?? null);
      setAdded(true);
      router.refresh();
    });
  }

  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 64, alignItems: "flex-start" }}>
      {/* Gallery */}
      <div style={{ flex: "1 1 520px", minWidth: 0, display: "flex", gap: 16 }}>
        {gallery.length > 1 && (
          <div style={{ display: "flex", flexDirection: "column", gap: 12, flex: "0 0 84px" }}>
            {gallery.map((img, i) => (
              <button
                key={i}
                onClick={() => setPic(i)}
                aria-label={`Show photo ${i + 1}`}
                style={{
                  padding: 4,
                  border: `1px solid ${i === pic ? "var(--rose)" : "var(--hairline)"}`,
                  background: "var(--paper)",
                  cursor: "pointer",
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={img} alt="" style={{ width: "100%", aspectRatio: 1, objectFit: "cover", display: "block" }} />
              </button>
            ))}
          </div>
        )}
        <div
          className="arch-frame thick"
          style={{ flex: 1, minWidth: 0, background: "var(--surface-blush)", position: "relative" }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={gallery[pic]}
            alt={product.name}
            className="arch"
            style={{ width: "100%", aspectRatio: "4 / 5", objectFit: "cover", display: "block" }}
          />
          <span
            className="hand"
            style={{
              position: "absolute",
              bottom: -18,
              right: 24,
              fontSize: 28,
              color: "var(--rose)",
              background: "var(--paper)",
              padding: "0 10px",
              transform: "rotate(-4deg)",
            }}
          >
            only one, ever
          </span>
        </div>
      </div>

      {/* Details */}
      <div style={{ flex: "1 1 400px", minWidth: 0, display: "flex", flexDirection: "column", gap: 24, paddingTop: 24 }}>
        <div>
          <p className="display" style={{ fontStyle: "italic", fontSize: 22, color: "var(--moss)", margin: 0 }}>
            {product.category}
          </p>
          <h1 className="display" style={{ fontWeight: 400, fontSize: 52, lineHeight: "56px", margin: "8px 0 16px" }}>
            {product.name}
          </h1>
          <div style={{ fontSize: 20, letterSpacing: "0.04em" }}>
            {soldOut ? <span style={{ color: "var(--sold)" }}>sold</span> : priceLabel}
          </div>
        </div>

        {product.description && (
          <p style={{ fontSize: 16, lineHeight: "27px", margin: 0, whiteSpace: "pre-wrap" }}>
            {product.description}
          </p>
        )}

        {colours.length > 0 && (
          <VariantRow
            label="COLOUR"
            value={pickedColour}
            options={colours.map((c) => ({
              value: c,
              available: product.variants.some((v) => v.colour === c && (sizes.length === 0 || v.size === pickedSize) && v.isAvailable),
            }))}
            onPick={setPickedColour}
          />
        )}

        {sizes.length > 0 && (
          <VariantRow
            label="SIZE"
            value={pickedSize}
            options={sizes.map((s) => ({
              value: s,
              available: product.variants.some((v) => v.size === s && (colours.length === 0 || v.colour === pickedColour) && v.isAvailable),
            }))}
            onPick={setPickedSize}
          />
        )}

        {product.kind && (
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              padding: "14px 0",
              fontSize: 15,
              borderTop: "1px solid var(--hairline)",
              borderBottom: "1px solid var(--hairline)",
            }}
          >
            <span style={{ color: "var(--ink-muted)" }}>Pieces</span>
            <span>{product.kind}</span>
          </div>
        )}

        {soldOut ? (
          <button className="btn btn-outline btn-block" disabled>
            {hasVariants ? "OUT OF STOCK" : "SOLD — one of one"}
          </button>
        ) : !added ? (
          <button onClick={handleAdd} disabled={pending} className="btn btn-primary btn-block">
            {pending ? "ADDING…" : "ADD TO BAG"}
          </button>
        ) : (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 16, alignItems: "center" }}>
            <span className="hand" style={{ fontSize: 26, color: "var(--moss)" }}>
              it&apos;s yours while it&apos;s in your bag ♡
            </span>
            <Link href="/bag" className="btn btn-primary">VIEW BAG</Link>
          </div>
        )}

        <div style={{ background: "var(--surface-pistachio)", padding: "22px 24px", display: "flex", flexDirection: "column", gap: 6 }}>
          <div className="label-sm" style={{ color: "var(--moss)" }}>SHIPPING</div>
          <div style={{ fontSize: 15, lineHeight: "25px" }}>
            Wrapped by hand and dispatched in 7–10 days. We can&apos;t take urgent orders.
          </div>
        </div>

        <Link href="/outfits" className="display" style={{ fontStyle: "italic", fontSize: 21, color: "var(--moss)" }}>
          see it styled in an outfit →
        </Link>
      </div>
    </div>
  );
}

function VariantRow({
  label, value, options, onPick,
}: {
  label: string;
  value: string | null;
  options: { value: string; available: boolean }[];
  onPick: (v: string) => void;
}) {
  return (
    <div>
      <p className="label-sm" style={{ color: "var(--ink-muted)", margin: "0 0 10px" }}>{label}</p>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        {options.map((o) => {
          const active = o.value === value;
          return (
            <button
              key={o.value}
              type="button"
              className={`chip ${active ? "on" : ""}`}
              onClick={() => onPick(o.value)}
              disabled={!o.available}
              aria-pressed={active}
              style={!o.available ? { opacity: 0.4, textDecoration: "line-through", cursor: "not-allowed" } : undefined}
            >
              {o.value.toUpperCase()}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function uniq<T>(arr: T[]): T[] {
  return Array.from(new Set(arr));
}
