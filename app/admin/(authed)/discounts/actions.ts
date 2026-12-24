"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { eq, sql } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import { discounts } from "@/lib/db/schema";
import { requireAdmin } from "@/lib/auth/require-admin";
import type { DiscountType } from "@/lib/db/schema";

function s(fd: FormData, key: string): string {
  const v = fd.get(key);
  return typeof v === "string" ? v.trim() : "";
}
function sn(fd: FormData, key: string): string | null {
  const v = s(fd, key);
  return v ? v : null;
}
function n(fd: FormData, key: string): number | null {
  const v = s(fd, key);
  if (!v) return null;
  const p = Number.parseInt(v, 10);
  return Number.isFinite(p) ? p : null;
}
function rupees(fd: FormData, key: string): number | null {
  const v = s(fd, key);
  if (!v) return null;
  const p = Number.parseFloat(v.replace(/,/g, ""));
  return Number.isFinite(p) ? Math.round(p * 100) : null;
}
function pctBps(fd: FormData, key: string): number | null {
  const v = s(fd, key);
  if (!v) return null;
  const p = Number.parseFloat(v);
  return Number.isFinite(p) ? Math.round(p * 100) : null;
}
function dateUnix(fd: FormData, key: string): number | null {
  const v = s(fd, key);
  if (!v) return null;
  const d = new Date(v);
  return Number.isFinite(d.getTime()) ? Math.floor(d.getTime() / 1000) : null;
}
function cb(fd: FormData, key: string): number {
  return fd.get(key) === "on" ? 1 : 0;
}

function parseScopeJson(fd: FormData, scope: string): string | null {
  switch (scope) {
    case "products": {
      const raw = s(fd, "scope_product_ids");
      if (!raw) return null;
      const ids = raw.split(/[,\s]+/).map((x) => Number.parseInt(x, 10)).filter(Number.isFinite);
      return ids.length ? JSON.stringify(ids) : null;
    }
    case "categories": {
      const raw = s(fd, "scope_categories");
      if (!raw) return null;
      const cats = raw.split(/[,\n]+/).map((x) => x.trim().toLowerCase()).filter(Boolean);
      return cats.length ? JSON.stringify(cats) : null;
    }
    case "customers": {
      const raw = s(fd, "scope_emails");
      if (!raw) return null;
      const emails = raw.split(/[,\s\n]+/).map((x) => x.trim().toLowerCase()).filter(Boolean);
      return emails.length ? JSON.stringify(emails) : null;
    }
    default: return null;
  }
}

function parseTiersJson(fd: FormData): string | null {
  // Tiers encoded as "min1=pct1;min2=pct2" e.g. "1000=5;3000=10"
  const raw = s(fd, "tiers_raw");
  if (!raw) return null;
  const tiers = raw.split(/[;\n]+/).map((pair) => {
    const [minStr, pctStr] = pair.split("=").map((x) => x.trim());
    const minRupees = Number.parseFloat((minStr || "").replace(/,/g, ""));
    const pct       = Number.parseFloat(pctStr || "");
    if (!Number.isFinite(minRupees) || !Number.isFinite(pct)) return null;
    return { min_paise: Math.round(minRupees * 100), percent_bps: Math.round(pct * 100) };
  }).filter((x): x is { min_paise: number; percent_bps: number } => x !== null);
  return tiers.length ? JSON.stringify(tiers) : null;
}

function patchFromForm(fd: FormData) {
  const trigger = s(fd, "trigger") as "code" | "automatic";
  const type    = s(fd, "type")    as DiscountType;
  const scope   = s(fd, "scope")   as "order" | "products" | "categories" | "customers";

  const code = trigger === "code" ? (s(fd, "code").toUpperCase() || null) : null;

  return {
    name:                   s(fd, "name"),
    description:            sn(fd, "description"),
    code,
    codeNormalized:         code,
    trigger,
    type,

    valueBps:            type === "percent"    ? pctBps(fd, "value_pct")     : null,
    valuePaise:          type === "flat"       ? rupees(fd, "value_rupees")  : null,
    bxgyBuyQty:          type === "bxgy"       ? n(fd, "bxgy_buy_qty")       : null,
    bxgyGetQty:          type === "bxgy"       ? n(fd, "bxgy_get_qty")       : null,
    bxgyGetDiscountBps:  type === "bxgy"       ? pctBps(fd, "bxgy_discount_pct") : null,
    tiersJson:           type === "tiered"     ? parseTiersJson(fd)          : null,
    freebieProductId:    type === "freebie"    ? n(fd, "freebie_product_id") : null,
    freebieQty:          type === "freebie"    ? (n(fd, "freebie_qty") ?? 1) : 1,

    scope,
    scopeJson:              parseScopeJson(fd, scope),

    minCartPaise:           rupees(fd, "min_cart") ?? 0,
    usageLimitTotal:        n(fd, "usage_limit_total"),
    usageLimitPerCustomer:  n(fd, "usage_limit_per_customer"),
    startsAt:               dateUnix(fd, "starts_at"),
    endsAt:                 dateUnix(fd, "ends_at"),
    firstOrderOnly:         cb(fd, "first_order_only"),
    stackable:              cb(fd, "stackable"),

    status:                 (s(fd, "status") || "active") as "active" | "paused" | "archived",
  };
}

export async function createDiscount(fd: FormData): Promise<void> {
  await requireAdmin();
  const db = await getDb();
  const patch = patchFromForm(fd);
  if (!patch.name) throw new Error("name is required");
  if (patch.trigger === "code" && !patch.code) throw new Error("code is required for a code discount");

  const inserted = await db.insert(discounts).values(patch).returning({ id: discounts.id });
  revalidatePath("/admin/discounts");
  redirect(`/admin/discounts/${inserted[0].id}`);
}

export async function updateDiscount(id: number, fd: FormData): Promise<void> {
  await requireAdmin();
  const db = await getDb();
  const patch = patchFromForm(fd);
  if (!patch.name) throw new Error("name is required");
  if (patch.trigger === "code" && !patch.code) throw new Error("code is required for a code discount");

  await db.update(discounts).set({ ...patch, updatedAt: sql`(unixepoch())` }).where(eq(discounts.id, id));
  revalidatePath("/admin/discounts");
  revalidatePath(`/admin/discounts/${id}`);
}

export async function setDiscountStatus(id: number, status: "active" | "paused" | "archived"): Promise<void> {
  await requireAdmin();
  const db = await getDb();
  await db.update(discounts).set({ status, updatedAt: sql`(unixepoch())` }).where(eq(discounts.id, id));
  revalidatePath("/admin/discounts");
  revalidatePath(`/admin/discounts/${id}`);
}

export async function deleteDiscount(id: number): Promise<void> {
  await requireAdmin();
  const db = await getDb();
  await db.delete(discounts).where(eq(discounts.id, id));
  revalidatePath("/admin/discounts");
  redirect("/admin/discounts");
}
