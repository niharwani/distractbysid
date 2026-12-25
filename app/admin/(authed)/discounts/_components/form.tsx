"use client";

import { useState } from "react";
import type { Discount } from "@/lib/db/schema";

const TYPES = [
  { v: "percent",       label: "Percent off" },
  { v: "flat",          label: "Flat amount off" },
  { v: "free_shipping", label: "Free shipping" },
  { v: "bxgy",          label: "Buy X get Y" },
  { v: "tiered",        label: "Tiered (spend ≥ X get Y%)" },
  { v: "freebie",       label: "Free gift" },
] as const;

const SCOPES = [
  { v: "order",      label: "Whole order" },
  { v: "products",   label: "Specific products" },
  { v: "categories", label: "Specific categories" },
  { v: "customers",  label: "Specific customers (email allowlist)" },
] as const;

function toLocalInput(unix: number | null | undefined): string {
  if (!unix) return "";
  const d = new Date(unix * 1000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function paiseToRupees(p: number | null | undefined): string {
  if (p == null) return "";
  return (p / 100).toFixed(2);
}

function tiersJsonToRaw(j: string | null | undefined): string {
  if (!j) return "";
  try {
    const arr = JSON.parse(j) as { min_paise: number; percent_bps: number }[];
    return arr.map((t) => `${(t.min_paise / 100).toFixed(0)}=${(t.percent_bps / 100).toFixed(2)}`).join("; ");
  } catch { return ""; }
}

function scopeJsonToRaw(j: string | null | undefined, scope: string): string {
  if (!j) return "";
  try {
    const arr = JSON.parse(j) as unknown[];
    if (scope === "products") return (arr as number[]).join(", ");
    return (arr as string[]).join(", ");
  } catch { return ""; }
}

export function DiscountForm({
  initial,
  action,
  submitLabel,
}: {
  initial?: Discount;
  action: (fd: FormData) => Promise<void>;
  submitLabel: string;
}) {
  const [type, setType]     = useState(initial?.type ?? "percent");
  const [trigger, setTrigger] = useState(initial?.trigger ?? "code");
  const [scope, setScope]   = useState(initial?.scope ?? "order");

  return (
    <form action={action} className="admin-card admin-card-pad" style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      {/* ─── Basics ──────────────────────────────────── */}
      <section>
        <h3 style={{ margin: "0 0 12px", fontSize: 14, fontWeight: 600, color: "var(--admin-text-muted)", textTransform: "uppercase", letterSpacing: "0.04em" }}>Basics</h3>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          <Field label="Name" required>
            <input name="name" className="admin-input" required defaultValue={initial?.name ?? ""} />
          </Field>
          <Field label="Status">
            <select name="status" className="admin-input" defaultValue={initial?.status ?? "active"}>
              <option value="active">active</option>
              <option value="paused">paused</option>
              <option value="archived">archived</option>
            </select>
          </Field>
        </div>
        <Field label="Description (shown in admin only)" style={{ marginTop: 12 }}>
          <input name="description" className="admin-input" defaultValue={initial?.description ?? ""} />
        </Field>
      </section>

      {/* ─── Trigger + type ──────────────────────────── */}
      <section>
        <h3 style={{ margin: "0 0 12px", fontSize: 14, fontWeight: 600, color: "var(--admin-text-muted)", textTransform: "uppercase", letterSpacing: "0.04em" }}>How it triggers</h3>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          <Field label="Trigger">
            <select name="trigger" className="admin-input" value={trigger} onChange={(e) => setTrigger(e.target.value as "code" | "automatic")}>
              <option value="code">Code — customer enters it</option>
              <option value="automatic">Automatic — applies when rules match</option>
            </select>
          </Field>
          <Field label={trigger === "code" ? "Code" : "Code (unused for automatic)"}>
            <input name="code" className="admin-input" defaultValue={initial?.code ?? ""} disabled={trigger === "automatic"} placeholder={trigger === "automatic" ? "N/A" : "e.g. WELCOME10"} style={{ textTransform: "uppercase" }} />
          </Field>
        </div>
      </section>

      <section>
        <h3 style={{ margin: "0 0 12px", fontSize: 14, fontWeight: 600, color: "var(--admin-text-muted)", textTransform: "uppercase", letterSpacing: "0.04em" }}>What it does</h3>
        <Field label="Type">
          <select name="type" className="admin-input" value={type} onChange={(e) => setType(e.target.value as typeof type)}>
            {TYPES.map((t) => <option key={t.v} value={t.v}>{t.label}</option>)}
          </select>
        </Field>

        {/* Type-specific fields */}
        {type === "percent" && (
          <Field label="Percent off (%)" style={{ marginTop: 12 }}>
            <input name="value_pct" type="text" inputMode="decimal" pattern="[0-9]*[.,]?[0-9]*" className="admin-input" defaultValue={initial?.valueBps != null ? (initial.valueBps / 100).toFixed(2) : ""} />
          </Field>
        )}
        {type === "flat" && (
          <Field label="Flat amount off (₹)" style={{ marginTop: 12 }}>
            <input name="value_rupees" type="text" inputMode="decimal" pattern="[0-9]*[.,]?[0-9]*" className="admin-input" defaultValue={paiseToRupees(initial?.valuePaise)} />
          </Field>
        )}
        {type === "bxgy" && (
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12, marginTop: 12 }}>
            <Field label="Buy quantity">
              <input name="bxgy_buy_qty" type="number" min="1" className="admin-input" defaultValue={initial?.bxgyBuyQty ?? 1} />
            </Field>
            <Field label="Get quantity">
              <input name="bxgy_get_qty" type="number" min="1" className="admin-input" defaultValue={initial?.bxgyGetQty ?? 1} />
            </Field>
            <Field label="Discount on 'get' (%)">
              <input name="bxgy_discount_pct" type="text" inputMode="decimal" pattern="[0-9]*[.,]?[0-9]*" className="admin-input" defaultValue={initial?.bxgyGetDiscountBps != null ? (initial.bxgyGetDiscountBps / 100).toFixed(2) : "100"} />
            </Field>
          </div>
        )}
        {type === "tiered" && (
          <Field label="Tiers" hint="Format: min_cart_₹=percent_off; min_cart_₹=percent_off  (e.g. 1000=5; 3000=10; 5000=15)" style={{ marginTop: 12 }}>
            <textarea name="tiers_raw" className="admin-input" style={{ height: 70, padding: 10 }} defaultValue={tiersJsonToRaw(initial?.tiersJson)} />
          </Field>
        )}
        {type === "freebie" && (
          <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: 12, marginTop: 12 }}>
            <Field label="Freebie product ID" hint="Enter the product's ID from /admin/products">
              <input name="freebie_product_id" type="number" min="1" className="admin-input" defaultValue={initial?.freebieProductId ?? ""} />
            </Field>
            <Field label="Freebie qty">
              <input name="freebie_qty" type="number" min="1" className="admin-input" defaultValue={initial?.freebieQty ?? 1} />
            </Field>
          </div>
        )}
      </section>

      {/* ─── Scope ──────────────────────────── */}
      <section>
        <h3 style={{ margin: "0 0 12px", fontSize: 14, fontWeight: 600, color: "var(--admin-text-muted)", textTransform: "uppercase", letterSpacing: "0.04em" }}>What it applies to</h3>
        <Field label="Scope">
          <select name="scope" className="admin-input" value={scope} onChange={(e) => setScope(e.target.value as typeof scope)}>
            {SCOPES.map((s) => <option key={s.v} value={s.v}>{s.label}</option>)}
          </select>
        </Field>
        {scope === "products" && (
          <Field label="Product IDs (comma-separated)" style={{ marginTop: 12 }}>
            <input name="scope_product_ids" className="admin-input" placeholder="e.g. 1, 4, 12" defaultValue={scopeJsonToRaw(initial?.scopeJson, "products")} />
          </Field>
        )}
        {scope === "categories" && (
          <Field label="Categories (comma-separated)" hint="bangles, cuffs, necklaces, earrings, bags, bundles, outfits" style={{ marginTop: 12 }}>
            <input name="scope_categories" className="admin-input" placeholder="e.g. bangles, bags" defaultValue={scopeJsonToRaw(initial?.scopeJson, "categories")} />
          </Field>
        )}
        {scope === "customers" && (
          <Field label="Customer emails (comma or newline separated)" style={{ marginTop: 12 }}>
            <textarea name="scope_emails" className="admin-input" style={{ height: 70, padding: 10 }} defaultValue={scopeJsonToRaw(initial?.scopeJson, "customers")} />
          </Field>
        )}
      </section>

      {/* ─── Rules ──────────────────────────── */}
      <section>
        <h3 style={{ margin: "0 0 12px", fontSize: 14, fontWeight: 600, color: "var(--admin-text-muted)", textTransform: "uppercase", letterSpacing: "0.04em" }}>Rules</h3>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12 }}>
          <Field label="Min cart (₹)">
            <input name="min_cart" type="text" inputMode="decimal" pattern="[0-9]*[.,]?[0-9]*" className="admin-input" defaultValue={paiseToRupees(initial?.minCartPaise)} />
          </Field>
          <Field label="Usage limit total">
            <input name="usage_limit_total" type="number" min="1" className="admin-input" defaultValue={initial?.usageLimitTotal ?? ""} placeholder="unlimited" />
          </Field>
          <Field label="Usage limit per customer">
            <input name="usage_limit_per_customer" type="number" min="1" className="admin-input" defaultValue={initial?.usageLimitPerCustomer ?? ""} placeholder="unlimited" />
          </Field>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginTop: 12 }}>
          <Field label="Starts at (optional)">
            <input name="starts_at" type="datetime-local" className="admin-input" defaultValue={toLocalInput(initial?.startsAt)} />
          </Field>
          <Field label="Ends at (optional)">
            <input name="ends_at" type="datetime-local" className="admin-input" defaultValue={toLocalInput(initial?.endsAt)} />
          </Field>
        </div>
        <div style={{ display: "flex", gap: 20, marginTop: 12 }}>
          <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, color: "var(--admin-text-muted)" }}>
            <input type="checkbox" name="first_order_only" defaultChecked={initial?.firstOrderOnly === 1} />
            First-order only
          </label>
          <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, color: "var(--admin-text-muted)" }}>
            <input type="checkbox" name="stackable" defaultChecked={initial?.stackable === 1} />
            Stackable with other discounts
          </label>
        </div>
      </section>

      <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, paddingTop: 12, borderTop: "1px solid var(--admin-border)" }}>
        <button type="submit" className="admin-btn admin-btn-primary">{submitLabel}</button>
      </div>
    </form>
  );
}

function Field({ label, children, required, hint, style }: { label: string; children: React.ReactNode; required?: boolean; hint?: string; style?: React.CSSProperties }) {
  return (
    <div style={style}>
      <label className="admin-label">
        {label} {required ? <span style={{ color: "var(--admin-danger)" }}>*</span> : null}
      </label>
      {children}
      {hint && <p style={{ margin: "4px 0 0", fontSize: 11, color: "var(--admin-text-dim)" }}>{hint}</p>}
    </div>
  );
}
