import { and, eq, inArray } from "drizzle-orm";
import type { Db } from "../db/client";
import { mediaAssets, productMedia, products, productVariants } from "../db/schema";
import { resolveMediaUrlSync } from "../media/url";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { CartCookie } from "./cookie";
import { evaluateDiscounts } from "../discounts/evaluate";
import { applyDiscounts } from "../discounts/apply";
import type { AppliedDiscount, RejectedDiscount } from "../discounts/types";
import { getSettings } from "../settings/queries";

export interface ResolvedCartItem {
  productId: number;
  variantId: number | null;
  slug: string;
  name: string;
  category: string;
  kind: string | null;
  colour?: string | null;
  size?: string | null;
  qty: number;
  availableStock: number;
  unitPricePaise: number;
  subtotalPaise: number;
  priceLabel: string;
  subtotalLabel: string;
  img: string;
  isAvailable: boolean;
  reason?: string;
  // Freebie overlay — this line was added by a `freebie` discount and is free.
  isFreebie?: boolean;
  freebieFromDiscountId?: number;
}

export interface ResolvedCart {
  items: ResolvedCartItem[];
  count: number;

  // Pre-discount totals
  subtotalPaise: number;
  // Discounts
  discountPaise: number;
  appliedDiscounts:  AppliedDiscount[];
  rejectedDiscounts: RejectedDiscount[];
  freeShipping: boolean;
  // Final
  shippingPaise: number;
  totalPaise: number;

  subtotalLabel: string;
  discountLabel: string;
  shippingLabel: string;
  totalLabel: string;
}

export interface ResolveCartOpts {
  codeInput?:     string | null;
  customerEmail?: string | null;
}


function fmt(paise: number): string {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(paise / 100);
}

function emptyCart(): ResolvedCart {
  return {
    items: [],
    count: 0,
    subtotalPaise: 0,
    discountPaise: 0,
    appliedDiscounts: [],
    rejectedDiscounts: [],
    freeShipping: false,
    shippingPaise: 0,
    totalPaise: 0,
    subtotalLabel: fmt(0),
    discountLabel: fmt(0),
    shippingLabel: fmt(0),
    totalLabel:    fmt(0),
  };
}

export async function resolveCart(db: Db, cart: CartCookie, opts: ResolveCartOpts = {}): Promise<ResolvedCart> {
  if (cart.length === 0) return emptyCart();

  const { env } = await getCloudflareContext({ async: true });

  // 1. Resolve the cart cookie against current product + variant state
  const pids = cart.map((c) => c.pid);
  const vids = cart.map((c) => c.vid).filter((v): v is number => typeof v === "number");

  const rows = await db
    .select({
      id:         products.id,
      slug:       products.slug,
      name:       products.name,
      category:   products.category,
      kind:       products.kind,
      status:     products.status,
      pricePaise: products.pricePaise,
      stock:      products.stock,
      note:       products.note,
      storageKey: mediaAssets.storageKey,
    })
    .from(products)
    .leftJoin(productMedia, and(eq(productMedia.productId, products.id), eq(productMedia.isPrimary, 1)))
    .leftJoin(mediaAssets, eq(mediaAssets.id, productMedia.mediaId))
    .where(inArray(products.id, pids));

  const variantRows = vids.length
    ? await db.select().from(productVariants).where(inArray(productVariants.id, vids))
    : [];

  const byId = new Map(rows.map((r) => [r.id, r]));
  const vById = new Map(variantRows.map((v) => [v.id, v]));

  const items: ResolvedCartItem[] = cart.map((c) => {
    const p = byId.get(c.pid);
    if (!p) {
      return {
        productId: c.pid, variantId: c.vid ?? null, slug: "?", name: "Removed product", category: "", kind: null,
        qty: c.q, availableStock: 0, unitPricePaise: 0, subtotalPaise: 0,
        priceLabel: "", subtotalLabel: "", img: "",
        isAvailable: false, reason: "no longer available",
      };
    }
    const variant = c.vid ? vById.get(c.vid) : undefined;
    // Variant is tied to a specific product — guard against stale cookie ref
    const variantMatchesProduct = !variant || variant.productId === p.id;
    const unitPricePaise = variant?.pricePaise ?? p.pricePaise;
    const effectiveStock = variant ? variant.stock : p.stock;

    const qty = Math.max(1, Math.min(c.q, effectiveStock || 0));
    const subtotalPaise = unitPricePaise * qty;
    const productSoldOut = p.status !== "active" || p.note === "sold";
    const stockSoldOut = effectiveStock <= 0;
    const soldOut = productSoldOut || stockSoldOut || !variantMatchesProduct;
    const reason = !variantMatchesProduct ? "variant no longer available"
      : stockSoldOut ? "sold out"
      : productSoldOut ? "sold out"
      : undefined;

    return {
      productId:      p.id,
      variantId:      variant?.id ?? null,
      slug:           p.slug,
      name:           p.name,
      category:       p.category,
      kind:           p.kind,
      colour:         variant?.colour ?? null,
      size:           variant?.size ?? null,
      qty,
      availableStock: effectiveStock,
      unitPricePaise,
      subtotalPaise:  soldOut ? 0 : subtotalPaise,
      priceLabel:     fmt(unitPricePaise),
      subtotalLabel:  fmt(soldOut ? 0 : subtotalPaise),
      img:            p.storageKey ? resolveMediaUrlSync(p.storageKey, env.R2_PUBLIC_URL) : "",
      isAvailable:    !soldOut,
      reason,
    };
  });

  const subtotalPaise = items.filter((i) => i.isAvailable).reduce((s, i) => s + i.subtotalPaise, 0);
  const hasAnyAvailable = items.some((i) => i.isAvailable);

  const settings = await getSettings(db);
  const freeOver = settings.free_shipping_above_paise;
  const hitsFreeThreshold = freeOver > 0 && subtotalPaise >= freeOver;
  const baseShippingPaise = !hasAnyAvailable ? 0 : hitsFreeThreshold ? 0 : settings.shipping_flat_paise;

  // 2. Evaluate + apply discounts (if any)
  const baseCart: ResolvedCart = {
    items,
    count: items.reduce((s, i) => s + (i.isAvailable ? i.qty : 0), 0),
    subtotalPaise,
    discountPaise: 0,
    appliedDiscounts: [],
    rejectedDiscounts: [],
    freeShipping: false,
    shippingPaise: baseShippingPaise,
    totalPaise:    subtotalPaise + baseShippingPaise,
    subtotalLabel: fmt(subtotalPaise),
    discountLabel: fmt(0),
    shippingLabel: fmt(baseShippingPaise),
    totalLabel:    fmt(subtotalPaise + baseShippingPaise),
  };

  const { candidates, rejected } = await evaluateDiscounts(db, {
    cart: baseCart,
    customerEmail: opts.customerEmail ?? null,
    codeInput: opts.codeInput ?? null,
    now: Math.floor(Date.now() / 1000),
  });

  if (candidates.length === 0) {
    return { ...baseCart, rejectedDiscounts: rejected };
  }

  const applied = applyDiscounts(baseCart, candidates);

  // 3. Resolve freebie product details into a real cart item
  const freebieItems: ResolvedCartItem[] = [];
  const freebieProductIds = applied.applied
    .map((a) => a.freebieItem?.productId)
    .filter((x): x is number => typeof x === "number");
  if (freebieProductIds.length) {
    const freebieRows = await db
      .select({
        id:         products.id,
        slug:       products.slug,
        name:       products.name,
        category:   products.category,
        kind:       products.kind,
        pricePaise: products.pricePaise,
        storageKey: mediaAssets.storageKey,
      })
      .from(products)
      .leftJoin(productMedia, and(eq(productMedia.productId, products.id), eq(productMedia.isPrimary, 1)))
      .leftJoin(mediaAssets, eq(mediaAssets.id, productMedia.mediaId))
      .where(inArray(products.id, freebieProductIds));

    const byFbId = new Map(freebieRows.map((r) => [r.id, r]));
    for (const a of applied.applied) {
      if (!a.freebieItem) continue;
      const p = byFbId.get(a.freebieItem.productId);
      if (!p) continue;
      freebieItems.push({
        productId:      p.id,
        variantId:      null,
        slug:           p.slug,
        name:           p.name,
        category:       p.category,
        kind:           p.kind,
        qty:            a.freebieItem.qty,
        availableStock: 9999,
        unitPricePaise: 0,
        subtotalPaise:  0,
        priceLabel:     fmt(p.pricePaise),
        subtotalLabel:  "FREE",
        img:            p.storageKey ? resolveMediaUrlSync(p.storageKey, env.R2_PUBLIC_URL) : "",
        isAvailable:    true,
        isFreebie:      true,
        freebieFromDiscountId: a.discountId,
      });
    }
  }

  const totalPaise = applied.totalPaise;
  return {
    items: [...items, ...freebieItems],
    count: baseCart.count + freebieItems.reduce((s, i) => s + i.qty, 0),
    subtotalPaise:    applied.subtotalPaise,
    discountPaise:    applied.discountPaise,
    appliedDiscounts: applied.applied,
    rejectedDiscounts: rejected,
    freeShipping:     applied.freeShipping,
    shippingPaise:    applied.shippingPaise,
    totalPaise,
    subtotalLabel: fmt(applied.subtotalPaise),
    discountLabel: fmt(applied.discountPaise),
    shippingLabel: fmt(applied.shippingPaise),
    totalLabel:    fmt(totalPaise),
  };
}
