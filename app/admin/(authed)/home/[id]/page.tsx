import Link from "next/link";
import { notFound } from "next/navigation";
import { getDb } from "@/lib/db/client";
import { getHomeBlock } from "@/lib/home-blocks/queries";
import { BLOCK_LABELS } from "@/lib/home-blocks/types";
import { saveBlock } from "../actions";
import { ResetButton } from "./_components/reset-button";

import { HeroEditor } from "../_editors/hero";
import { CategoryGridEditor } from "../_editors/category-grid";
import { FreshlyPickedEditor } from "../_editors/freshly-picked";
import { OutfitsTeaserEditor } from "../_editors/outfits-teaser";
import { TenetsEditor } from "../_editors/tenets";
import { TestimonialsEditor } from "../_editors/testimonials";

export default async function HomeBlockEditPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string }> }) {
  const { id: idStr } = await params;
  const sp = await searchParams;
  const id = Number.parseInt(idStr, 10);
  if (!Number.isFinite(id)) notFound();

  const db = await getDb();
  const block = await getHomeBlock(db, id);
  if (!block) notFound();

  const saveBound = saveBlock.bind(null, id, block.block.kind);

  return (
    <>
      <header className="admin-topbar">
        <h1>{BLOCK_LABELS[block.block.kind]}</h1>
        <div style={{ display: "flex", gap: 8 }}>
          <Link href="/admin/home" className="admin-btn admin-btn-ghost">← Back</Link>
          <ResetButton id={id} kind={block.block.kind} />
        </div>
      </header>

      <div className="admin-content" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {sp.saved === "1" && (
          <div className="admin-alert" style={{ borderColor: "var(--admin-success)", background: "rgba(16,185,129,0.06)", color: "var(--admin-success)" }}>
            Saved — changes are live on the home page.
          </div>
        )}
        <form action={saveBound} className="admin-card admin-card-pad" style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          {renderEditor(block.block)}

          <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, paddingTop: 12, borderTop: "1px solid var(--admin-border)" }}>
            <button type="submit" className="admin-btn admin-btn-primary">Save</button>
          </div>
        </form>
      </div>
    </>
  );
}

function renderEditor(block: { kind: string; data: unknown }) {
  switch (block.kind) {
    case "hero":           return <HeroEditor           data={block.data as never} />;
    case "category_grid":  return <CategoryGridEditor   data={block.data as never} />;
    case "freshly_picked": return <FreshlyPickedEditor  data={block.data as never} />;
    case "outfits_teaser": return <OutfitsTeaserEditor  data={block.data as never} />;
    case "tenets":         return <TenetsEditor         data={block.data as never} />;
    case "testimonials":   return <TestimonialsEditor   data={block.data as never} />;
    default:               return <p>Unknown block kind.</p>;
  }
}
