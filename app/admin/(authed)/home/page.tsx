import Link from "next/link";
import { getDb } from "@/lib/db/client";
import { listHomeBlocks } from "@/lib/home-blocks/queries";
import { BLOCK_LABELS, type ParsedHomeBlock } from "@/lib/home-blocks/types";
import { moveBlock, toggleBlock } from "./actions";

export default async function HomeAdminPage() {
  const db = await getDb();
  const blocks = await listHomeBlocks(db); // include disabled

  return (
    <>
      <header className="admin-topbar">
        <h1>Home page</h1>
      </header>
      <div className="admin-content">
        <div className="admin-card admin-card-pad" style={{ marginBottom: 16 }}>
          <p style={{ margin: 0, color: "var(--admin-text-muted)", fontSize: 13 }}>
            The storefront home renders these blocks in order. Toggle, reorder, or edit the content of each — the brand design is locked (new section types are a code change).
          </p>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {blocks.map((b, i) => (
            <div key={b.id} className="admin-card" style={{ display: "grid", gridTemplateColumns: "28px 1fr auto auto auto", alignItems: "center", gap: 12, padding: "12px 16px", opacity: b.enabled ? 1 : 0.55 }}>
              <span style={{ color: "var(--admin-text-dim)", fontVariantNumeric: "tabular-nums", fontSize: 12 }}>
                {String(i + 1).padStart(2, "0")}
              </span>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 14, fontWeight: 500 }}>{BLOCK_LABELS[b.block.kind]}</div>
                <div style={{ fontSize: 12, color: "var(--admin-text-dim)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {summariseBlock(b.block)}
                </div>
              </div>
              <div style={{ display: "flex", gap: 2 }}>
                <form action={moveBlock.bind(null, b.id, "up")}>
                  <button type="submit" className="admin-btn admin-btn-ghost" disabled={i === 0} style={{ height: 28, padding: "0 6px", fontSize: 12 }} title="Move up">↑</button>
                </form>
                <form action={moveBlock.bind(null, b.id, "down")}>
                  <button type="submit" className="admin-btn admin-btn-ghost" disabled={i === blocks.length - 1} style={{ height: 28, padding: "0 6px", fontSize: 12 }} title="Move down">↓</button>
                </form>
              </div>
              <form action={toggleBlock.bind(null, b.id)}>
                <button type="submit" className="admin-btn" style={{ height: 28, padding: "0 10px", fontSize: 12 }}>
                  {b.enabled ? "Hide" : "Show"}
                </button>
              </form>
              <Link href={`/admin/home/${b.id}`} className="admin-btn admin-btn-primary" style={{ height: 28, padding: "0 12px", fontSize: 12 }}>
                Edit
              </Link>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}

function summariseBlock(block: ParsedHomeBlock["block"]): string {
  switch (block.kind) {
    case "hero":           return `${block.data.title_lead} ${block.data.title_em} ${block.data.title_trail}`;
    case "category_grid":  return block.data.title;
    case "freshly_picked": return `${block.data.title} · ${block.data.limit} items`;
    case "outfits_teaser": return `${block.data.title_lead} ${block.data.title_em}`;
    case "tenets":         return block.data.tenets.map((t) => t.title).join(" · ");
    case "testimonials":   return `${block.data.title} · ${block.data.limit} quotes`;
  }
}
