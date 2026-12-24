"use client";

import { useState } from "react";
import type { Category, CategoryKind } from "@/lib/db/schema";

interface Props {
  categories: Category[];
  initialKind?: CategoryKind;
  initialCategorySlug?: string;
}

// Client pair — selecting kind filters the category dropdown to that kind.
// Writes `category_kind` + `category` as named inputs so the Server Action
// form consumer can read them straight off the FormData.
export function KindCategoryPicker({ categories, initialKind = "jewellery", initialCategorySlug = "" }: Props) {
  const [kind, setKind] = useState<CategoryKind>(initialKind);
  const [slug, setSlug] = useState<string>(initialCategorySlug);

  const visible = categories.filter((c) => c.kind === kind);

  return (
    <>
      <div>
        <label className="admin-label">Kind <span style={{ color: "var(--admin-danger)" }}>*</span></label>
        <select
          name="category_kind"
          className="admin-input"
          value={kind}
          onChange={(e) => {
            const nextKind = e.target.value as CategoryKind;
            setKind(nextKind);
            // Reset the chosen category if it no longer belongs to this kind.
            if (!categories.some((c) => c.slug === slug && c.kind === nextKind)) {
              setSlug("");
            }
          }}
        >
          <option value="jewellery">Jewellery</option>
          <option value="outfits">Outfits</option>
        </select>
      </div>
      <div>
        <label className="admin-label">Category <span style={{ color: "var(--admin-danger)" }}>*</span></label>
        <select
          name="category"
          className="admin-input"
          required
          value={slug}
          onChange={(e) => setSlug(e.target.value)}
        >
          <option value="">— pick one —</option>
          {visible.map((c) => <option key={c.id} value={c.slug}>{c.name}</option>)}
        </select>
        {visible.length === 0 && (
          <p style={{ margin: "4px 0 0", fontSize: 11, color: "var(--admin-danger)" }}>
            No {kind} categories yet — add one in <strong>Catalogue → Categories</strong>.
          </p>
        )}
      </div>
    </>
  );
}
