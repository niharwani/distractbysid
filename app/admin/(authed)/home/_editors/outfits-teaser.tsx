import type { OutfitsTeaserContent } from "@/lib/home-blocks/types";
import { EditorField, EditorGrid, EditorSection, RepeaterCard } from "./shared";

export function OutfitsTeaserEditor({ data }: { data: OutfitsTeaserContent }) {
  const slots = [0, 1, 2];
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <EditorSection title="Copy">
        <EditorField label="Tagline (hand-written, 'new! →')">
          <input name="tagline" className="admin-input" defaultValue={data.tagline} />
        </EditorField>
        <EditorGrid>
          <EditorField label="Title lead">
            <input name="title_lead" className="admin-input" defaultValue={data.title_lead} />
          </EditorField>
          <EditorField label="Title emphasis (moss)">
            <input name="title_em" className="admin-input" defaultValue={data.title_em} />
          </EditorField>
        </EditorGrid>
        <EditorField label="Body" style={{ marginTop: 12 }}>
          <textarea name="body" className="admin-input" style={{ height: 90, padding: 10 }} defaultValue={data.body} />
        </EditorField>
        <EditorGrid>
          <EditorField label="Button label">
            <input name="cta_label" className="admin-input" defaultValue={data.cta_label} />
          </EditorField>
          <EditorField label="Button URL">
            <input name="cta_href" className="admin-input" defaultValue={data.cta_href} />
          </EditorField>
        </EditorGrid>
      </EditorSection>

      <EditorSection title="Placeholder shapes (3)">
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12 }}>
          {slots.map((i) => {
            const p = data.placeholders[i] ?? { bg: "var(--surface-blush)", height: 300, fill: "#e3a6b2" };
            return (
              <RepeaterCard key={i} title={`Shape ${i + 1}`}>
                <EditorField label="Background (CSS value)">
                  <input name={`ph_${i}_bg`} className="admin-input" defaultValue={p.bg} />
                </EditorField>
                <EditorField label="Height (px)">
                  <input name={`ph_${i}_height`} type="number" min="200" max="500" className="admin-input" defaultValue={String(p.height)} />
                </EditorField>
                <EditorField label="Fill colour (hex)">
                  <input name={`ph_${i}_fill`} type="color" className="admin-input" defaultValue={p.fill} />
                </EditorField>
              </RepeaterCard>
            );
          })}
        </div>
      </EditorSection>
    </div>
  );
}
