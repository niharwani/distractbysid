import { and, eq, sql } from "drizzle-orm";
import type { Db } from "../db/client";
import { discountUsages, discounts, orders } from "../db/schema";
import type { ResolvedCart, ResolvedCartItem } from "../cart/resolve";
import { parseDiscount } from "./parse";
import type { ParsedDiscount, RejectedDiscount } from "./types";

export interface EvaluationContext {
  cart:          ResolvedCart;
  customerEmail: string | null;        // null for anonymous (pre-checkout browsing)
  codeInput:     string | null;        // normalised later
  now:           number;               // unix seconds — defaults to Date.now()
}

export interface EvaluationResult {
  candidates: ParsedDiscount[];        // discounts that match the cart (not yet applied)
  rejected:   RejectedDiscount[];      // for admin / user feedback
}

// Returns which discounts should be *considered*. The actual money math + order
// of application happens in apply.ts. Keeps the two concerns separable.
export async function evaluateDiscounts(db: Db, ctx: EvaluationContext): Promise<EvaluationResult> {
  const now = ctx.now ?? Math.floor(Date.now() / 1000);
  const code = ctx.codeInput?.trim().toUpperCase() || null;

  // Pull all active automatic discounts + the specific code (if any)
  const activeAutos = await db
    .select()
    .from(discounts)
    .where(and(eq(discounts.trigger, "automatic"), eq(discounts.status, "active")));

  let codeDiscount: typeof activeAutos[number] | null = null;
  if (code) {
    const [match] = await db
      .select()
      .from(discounts)
      .where(and(eq(discounts.codeNormalized, code), eq(discounts.status, "active")))
      .limit(1);
    codeDiscount = match ?? null;
  }

  const all = [...activeAutos, ...(codeDiscount ? [codeDiscount] : [])].map(parseDiscount);

  const candidates: ParsedDiscount[] = [];
  const rejected: RejectedDiscount[] = [];

  // If user entered a code but we didn't find it, surface that
  if (code && !codeDiscount) {
    rejected.push({ code, reason: "not_found", message: `Code ${code} is not valid` });
  }

  for (const d of all) {
    const rej = await checkRules(db, d, ctx, now);
    if (rej) rejected.push(rej);
    else candidates.push(d);
  }

  return { candidates, rejected };
}

// Returns null if the discount passes all rules; else a RejectedDiscount.
async function checkRules(db: Db, d: ParsedDiscount, ctx: EvaluationContext, now: number): Promise<RejectedDiscount | null> {
  const reject = (reason: RejectedDiscount["reason"], message: string): RejectedDiscount => ({
    discountId: d.id, code: d.code ?? undefined, reason, message,
  });

  if (d.status !== "active") return reject("inactive", `${d.name} is inactive`);
  if (d.startsAt && d.startsAt > now) return reject("not_started", `${d.name} isn't active yet`);
  if (d.endsAt   && d.endsAt   < now) return reject("expired",      `${d.name} has expired`);

  // Total usage cap (uses the authoritative usage_count counter)
  if (d.usageLimitTotal != null && d.usageCount >= d.usageLimitTotal) {
    return reject("usage_limit_reached", `${d.name} has been fully redeemed`);
  }

  // Per-customer usage cap (count rows in discount_usages for this email)
  if (d.usageLimitPerCustomer != null && ctx.customerEmail) {
    const [{ cnt }] = await db
      .select({ cnt: sql<number>`COUNT(*)` })
      .from(discountUsages)
      .where(and(
        eq(discountUsages.discountId, d.id),
        eq(discountUsages.customerEmail, ctx.customerEmail.toLowerCase())
      ));
    if (Number(cnt) >= d.usageLimitPerCustomer) {
      return reject("per_customer_limit_reached", `You've already used ${d.name}`);
    }
  }

  // Min cart
  if (d.minCartPaise > 0 && ctx.cart.subtotalPaise < d.minCartPaise) {
    return reject("min_cart_not_met", `${d.name} needs a minimum cart of ₹${(d.minCartPaise / 100).toFixed(0)}`);
  }

  // First-order-only (checks for any paid order by this email)
  if (d.firstOrderOnly && ctx.customerEmail) {
    const [{ cnt }] = await db
      .select({ cnt: sql<number>`COUNT(*)` })
      .from(orders)
      .where(eq(orders.customerEmail, ctx.customerEmail.toLowerCase()));
    if (Number(cnt) > 0) return reject("first_order_only", `${d.name} is for first-time customers only`);
  }

  // Scope checks
  switch (d.scope) {
    case "order":
      break;
    case "products": {
      const hit = ctx.cart.items.some((it) => it.isAvailable && d.scopeProductIds.includes(it.productId));
      if (!hit) return reject("scope_not_matched", `${d.name} doesn't apply to any item in your bag`);
      break;
    }
    case "categories": {
      const cats = d.scopeCategoryNames.map((c) => c.toLowerCase());
      const hit = ctx.cart.items.some((it) => it.isAvailable && cats.includes(it.category.toLowerCase()));
      if (!hit) return reject("scope_not_matched", `${d.name} doesn't apply to any item in your bag`);
      break;
    }
    case "customers": {
      if (!ctx.customerEmail) return reject("scope_not_matched", `${d.name} is restricted to specific customers — please provide your email at checkout`);
      if (!d.scopeCustomerEmails.includes(ctx.customerEmail.toLowerCase())) {
        return reject("scope_not_matched", `${d.name} is restricted to specific customers`);
      }
      break;
    }
  }

  return null;
}

// Subset of cart items that fall within a discount's scope.
export function itemsInScope(d: ParsedDiscount, items: ResolvedCartItem[]): ResolvedCartItem[] {
  switch (d.scope) {
    case "order":      return items.filter((i) => i.isAvailable);
    case "products":   return items.filter((i) => i.isAvailable && d.scopeProductIds.includes(i.productId));
    case "categories": {
      const cats = d.scopeCategoryNames.map((c) => c.toLowerCase());
      return items.filter((i) => i.isAvailable && cats.includes(i.category.toLowerCase()));
    }
    case "customers":  return items.filter((i) => i.isAvailable);
  }
}
