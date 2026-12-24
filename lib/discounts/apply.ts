import type { ResolvedCart, ResolvedCartItem } from "../cart/resolve";
import { itemsInScope } from "./evaluate";
import type { AppliedDiscount, ParsedDiscount } from "./types";

// Given a ranked list of candidate discounts (automatic + optional code), work
// out which ones actually apply. Order:
//   1. Non-stackable discounts win alone (biggest discount by applied amount)
//   2. Stackable discounts combine
// Non-stackable means: if two non-stackables could apply, pick the one that
// knocks off the most. Stackables always apply.
export function applyDiscounts(cart: ResolvedCart, candidates: ParsedDiscount[]): {
  applied: AppliedDiscount[];
  // Updated cart totals + freebies — the cart UI reads from here
  subtotalPaise: number;
  discountPaise: number;
  shippingPaise: number;
  freeShipping:  boolean;
  freebieItems:  AppliedDiscount["freebieItem"][];
  totalPaise:    number;
} {
  // Compute what each candidate *would* knock off, without stacking logic yet.
  const computed = candidates
    .map((d) => computeOne(d, cart.items, cart.subtotalPaise, cart.shippingPaise))
    .filter((x): x is AppliedDiscount => x !== null);

  const stackables    = computed.filter((d) => isStackableFor(d, candidates));
  const nonStackables = computed.filter((d) => !isStackableFor(d, candidates));

  // Pick the single best non-stackable (if any). Ties broken by order of
  // candidates array (which is: automatics first, then code).
  let bestNonStack: AppliedDiscount | null = null;
  for (const d of nonStackables) {
    const score = d.amountPaise + (d.freeShipping ? cart.shippingPaise : 0);
    const bestScore = bestNonStack ? bestNonStack.amountPaise + (bestNonStack.freeShipping ? cart.shippingPaise : 0) : -1;
    if (score > bestScore) bestNonStack = d;
  }

  const applied = [...stackables];
  if (bestNonStack) applied.push(bestNonStack);

  // Roll up totals
  const discountPaise = applied.reduce((s, a) => s + a.amountPaise, 0);
  const freeShipping  = applied.some((a) => a.freeShipping);
  const shippingPaise = freeShipping ? 0 : cart.shippingPaise;
  const freebieItems  = applied.map((a) => a.freebieItem).filter(Boolean);
  const subtotalPaise = cart.subtotalPaise;
  const totalPaise    = Math.max(0, subtotalPaise - discountPaise + shippingPaise);

  return { applied, subtotalPaise, discountPaise, shippingPaise, freeShipping, freebieItems, totalPaise };
}

function isStackableFor(d: AppliedDiscount, all: ParsedDiscount[]): boolean {
  const src = all.find((x) => x.id === d.discountId);
  return !!src?.stackable;
}

// Compute what a single discount applies to a cart. Returns null if nothing
// would be discounted (e.g. percent on an empty-scope cart).
function computeOne(
  d: ParsedDiscount,
  items: ResolvedCartItem[],
  cartSubtotalPaise: number,
  cartShippingPaise: number
): AppliedDiscount | null {
  const inScope = itemsInScope(d, items);
  const scopeSubtotal = inScope.reduce((s, i) => s + i.subtotalPaise, 0);

  switch (d.type) {
    case "percent": {
      if (!d.valueBps || scopeSubtotal === 0) return null;
      const amt = Math.round((scopeSubtotal * d.valueBps) / 10_000);
      return mk(d, amt);
    }

    case "flat": {
      if (!d.valuePaise || scopeSubtotal === 0) return null;
      // Never discount more than the scope subtotal
      const amt = Math.min(d.valuePaise, scopeSubtotal);
      return mk(d, amt);
    }

    case "free_shipping": {
      if (cartShippingPaise === 0) return mk(d, 0, { freeShipping: true });
      // Discount amount shown = shipping that got nixed
      return mk(d, 0, { freeShipping: true });
    }

    case "tiered": {
      if (!d.tiers || d.tiers.length === 0) return null;
      // Find the highest tier whose min_paise ≤ cart subtotal
      const sorted = [...d.tiers].sort((a, b) => a.min_paise - b.min_paise);
      let picked: typeof sorted[number] | null = null;
      for (const t of sorted) if (cartSubtotalPaise >= t.min_paise) picked = t;
      if (!picked || scopeSubtotal === 0) return null;
      const amt = Math.round((scopeSubtotal * picked.percent_bps) / 10_000);
      return mk(d, amt);
    }

    case "bxgy": {
      // "Buy N get M off at X% discount". Repeats as many times as the cart allows.
      if (!d.bxgy) return null;
      const buy = d.bxgy.buyQty;
      const get = d.bxgy.getQty;
      if (buy <= 0 || get <= 0) return null;
      // Unit count in scope (respecting qty)
      const units = inScope.flatMap((i) => Array(i.qty).fill(i.unitPricePaise)) as number[];
      if (units.length < buy + get) return null;
      // Sort ascending so the cheapest items are the "get" items (most lenient for the customer)
      units.sort((a, b) => a - b);
      const cycle = buy + get;
      const cycles = Math.floor(units.length / cycle);
      let amt = 0;
      for (let c = 0; c < cycles; c++) {
        // First `buy` items in the cycle pay full; next `get` discounted
        for (let k = 0; k < get; k++) {
          const price = units[c * cycle + k];  // cheapest first
          amt += Math.round((price * d.bxgy.getDiscountBps) / 10_000);
        }
      }
      return amt > 0 ? mk(d, amt) : null;
    }

    case "freebie": {
      if (!d.freebie) return null;
      if (scopeSubtotal === 0) return null;
      // Freebie attaches as a separate line item, not as a cart discount amount.
      // Callers must add `freebieItem` to the cart items with price 0.
      // We *do* report amountPaise = 0 because the cart subtotal is untouched —
      // the freebie is a free gift, not a reduction on existing items.
      return mk(d, 0, {
        freebieItem: {
          productId:      d.freebie.productId,
          qty:            d.freebie.qty,
          unitPricePaise: 0,       // free; resolver will overlay real product details
          name:           "(resolving…)",
          kind:           null,
          category:       "",
          img:            "",
        },
      });
    }
  }
}

function mk(
  d: ParsedDiscount,
  amount: number,
  extras: Partial<Omit<AppliedDiscount, "discountId" | "code" | "name" | "type" | "amountPaise">> = {}
): AppliedDiscount {
  return {
    discountId:   d.id,
    code:         d.code,
    name:         d.name,
    type:         d.type,
    amountPaise:  amount,
    freeShipping: extras.freeShipping ?? false,
    freebieItem:  extras.freebieItem,
  };
}
