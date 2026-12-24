import type { Discount } from "../db/schema";
import type { ParsedDiscount, TieredRule } from "./types";

// Decode a raw `discounts` row into the typed ParsedDiscount. Invalid JSON
// defaults to safe empty values so one bad row can't crash the engine.
export function parseDiscount(row: Discount): ParsedDiscount {
  const scopeJson   = safeJson<unknown>(row.scopeJson);
  const scopeArr    = Array.isArray(scopeJson) ? scopeJson : [];
  const tiersJson   = safeJson<TieredRule[]>(row.tiersJson) ?? [];

  const scopeProductIds     = row.scope === "products"   ? scopeArr.filter((x): x is number => typeof x === "number") : [];
  const scopeCategoryNames  = row.scope === "categories" ? scopeArr.filter((x): x is string => typeof x === "string") : [];
  const scopeCustomerEmails = row.scope === "customers"  ? scopeArr.filter((x): x is string => typeof x === "string").map((s) => s.toLowerCase()) : [];

  return {
    id:                  row.id,
    name:                row.name,
    description:         row.description,
    code:                row.code,

    trigger:             row.trigger,
    type:                row.type,

    valueBps:            row.valueBps,
    valuePaise:          row.valuePaise,
    bxgy:                row.bxgyBuyQty != null && row.bxgyGetQty != null && row.bxgyGetDiscountBps != null ? {
      buyQty:         row.bxgyBuyQty,
      getQty:         row.bxgyGetQty,
      getDiscountBps: row.bxgyGetDiscountBps,
    } : null,
    tiers:               row.type === "tiered" ? tiersJson : null,
    freebie:             row.freebieProductId != null ? { productId: row.freebieProductId, qty: row.freebieQty } : null,

    scope:               row.scope,
    scopeProductIds,
    scopeCategoryNames,
    scopeCustomerEmails,

    minCartPaise:          row.minCartPaise,
    usageLimitTotal:       row.usageLimitTotal,
    usageLimitPerCustomer: row.usageLimitPerCustomer,
    startsAt:              row.startsAt,
    endsAt:                row.endsAt,
    firstOrderOnly:        row.firstOrderOnly === 1,
    stackable:             row.stackable === 1,

    status:      row.status,
    usageCount:  row.usageCount,
  };
}

function safeJson<T>(raw: string | null): T | null {
  if (!raw) return null;
  try { return JSON.parse(raw) as T; }
  catch { return null; }
}
