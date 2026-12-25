"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { resolveMediaUrlSync } from "@/lib/media/url";
import type { ProductListRow } from "@/lib/db/queries/products";
import { bulkDeleteProducts, bulkUpdateProducts } from "../actions";

const CATEGORIES = ["bangles", "cuffs", "necklaces", "earrings", "bags", "bundles", "outfits"] as const;
const STATUSES = ["draft", "active", "archived"] as const;

const STATUS_COLOR: Record<string, string> = {
  draft:    "#9ca3af",
  active:   "#10b981",
  archived: "#f59e0b",
};

function fmtINR(paise: number): string {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(paise / 100);
}

export function ProductsTable({ rows, r2PublicUrl }: { rows: ProductListRow[]; r2PublicUrl: string }) {
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [pending, startTransition] = useTransition();
  const [newStatus, setNewStatus] = useState("");
  const [newCategory, setNewCategory] = useState("");

  const allSelected = rows.length > 0 && selected.size === rows.length;
  const someSelected = selected.size > 0 && selected.size < rows.length;

  const toggleAll = () => {
    setSelected(allSelected ? new Set() : new Set(rows.map((r) => r.id)));
  };
  const toggle = (id: number) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelected(next);
  };

  const hasSelection = selected.size > 0;
  const canApply = hasSelection && (newStatus || newCategory);

  const buildFormData = () => {
    const fd = new FormData();
    for (const id of selected) fd.append("id", String(id));
    if (newStatus) fd.set("new_status", newStatus);
    if (newCategory) fd.set("new_category", newCategory);
    return fd;
  };

  const handleApply = () => {
    startTransition(async () => {
      await bulkUpdateProducts(buildFormData());
      setSelected(new Set());
      setNewStatus("");
      setNewCategory("");
    });
  };

  const handleDelete = () => {
    if (!confirm(`Delete ${selected.size} product(s)? This can't be undone.`)) return;
    startTransition(async () => {
      await bulkDeleteProducts(buildFormData());
      setSelected(new Set());
    });
  };

  return (
    <>
      {/* Bulk actions bar — slides in when any row is selected */}
      <div
        style={{
          display: hasSelection ? "flex" : "none",
          gap: 10,
          alignItems: "center",
          padding: "10px 14px",
          background: "var(--admin-surface-2)",
          border: "1px solid var(--admin-border)",
          borderRadius: "var(--admin-radius-sm)",
          marginBottom: 12,
        }}
      >
        <span style={{ fontSize: 13, color: "var(--admin-text-muted)" }}>
          <strong>{selected.size}</strong> selected
        </span>
        <div style={{ height: 20, width: 1, background: "var(--admin-border)" }} />
        <label className="admin-label" style={{ margin: 0, fontSize: 11 }}>Status</label>
        <select className="admin-input" style={{ height: 30, fontSize: 12, width: 110 }} value={newStatus} onChange={(e) => setNewStatus(e.target.value)}>
          <option value="">—</option>
          {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <label className="admin-label" style={{ margin: 0, fontSize: 11 }}>Category</label>
        <select className="admin-input" style={{ height: 30, fontSize: 12, width: 130 }} value={newCategory} onChange={(e) => setNewCategory(e.target.value)}>
          <option value="">—</option>
          {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <button
          type="button"
          className="admin-btn admin-btn-primary"
          style={{ height: 30, fontSize: 12, padding: "0 10px" }}
          disabled={!canApply || pending}
          onClick={handleApply}
        >
          Apply
        </button>
        <div style={{ flex: 1 }} />
        <button
          type="button"
          className="admin-btn"
          style={{ height: 30, fontSize: 12, padding: "0 10px", color: "var(--admin-danger)", borderColor: "var(--admin-danger)" }}
          disabled={pending}
          onClick={handleDelete}
        >
          Delete
        </button>
        <button
          type="button"
          className="admin-btn admin-btn-ghost"
          style={{ height: 30, fontSize: 12, padding: "0 8px" }}
          onClick={() => setSelected(new Set())}
        >
          Clear
        </button>
      </div>

      <div className="admin-card" style={{ overflow: "hidden" }}>
        <table className="admin-table">
          <thead>
            <tr>
              <th style={{ width: 36 }}>
                <input
                  type="checkbox"
                  checked={allSelected}
                  ref={(el) => { if (el) el.indeterminate = someSelected; }}
                  onChange={toggleAll}
                />
              </th>
              <th style={{ width: 64 }}></th>
              <th>Product</th>
              <th>Category</th>
              <th>Status</th>
              <th style={{ textAlign: "right" }}>Price</th>
              <th style={{ textAlign: "right" }}>Stock</th>
              <th style={{ width: 80 }}></th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr><td colSpan={8} style={{ padding: 40, textAlign: "center", color: "var(--admin-text-muted)" }}>No products found.</td></tr>
            ) : rows.map((p) => (
              <tr key={p.id} style={{ background: selected.has(p.id) ? "rgba(163, 64, 90, 0.04)" : undefined }}>
                <td>
                  <input type="checkbox" checked={selected.has(p.id)} onChange={() => toggle(p.id)} />
                </td>
                <td>
                  <div style={{ width: 44, height: 44, borderRadius: 4, background: "var(--admin-surface-2)", overflow: "hidden", display: "grid", placeItems: "center" }}>
                    {p.primaryStorageKey ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={resolveMediaUrlSync(p.primaryStorageKey, r2PublicUrl)} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                    ) : (
                      <span style={{ fontSize: 10, color: "var(--admin-text-dim)" }}>no img</span>
                    )}
                  </div>
                </td>
                <td>
                  <Link href={`/admin/products/${p.id}`} style={{ color: "var(--admin-text)", fontWeight: 500 }}>{p.name}</Link>
                  <div style={{ fontSize: 11, color: "var(--admin-text-dim)" }}>{p.slug} · {p.kind || "—"}</div>
                </td>
                <td style={{ textTransform: "capitalize" }}>{p.category}</td>
                <td>
                  <span className="admin-pill" style={{ color: STATUS_COLOR[p.status], borderColor: STATUS_COLOR[p.status] + "40" }}>
                    {p.status}
                  </span>
                </td>
                <td style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{fmtINR(p.pricePaise)}</td>
                <td style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>
                  <span style={{
                    color:
                      p.stock === 0                     ? "var(--admin-danger)"
                      : p.stock <= p.lowStockThreshold  ? "var(--admin-warn)"
                                                        : "var(--admin-text)",
                    fontWeight: p.stock <= p.lowStockThreshold ? 500 : 400,
                  }}>
                    {p.stock}
                  </span>
                  {p.stock > 0 && p.stock <= p.lowStockThreshold && (
                    <span className="admin-pill" style={{ marginLeft: 6, fontSize: 10, color: "var(--admin-warn)", borderColor: "var(--admin-warn)40" }}>low</span>
                  )}
                </td>
                <td>
                  <Link href={`/admin/products/${p.id}`} className="admin-btn admin-btn-ghost" style={{ height: 28, padding: "0 8px", fontSize: 12 }}>Edit</Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
