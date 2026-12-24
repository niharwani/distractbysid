import type { HeroContent } from "@/lib/home-blocks/types";
import { EditorField, EditorGrid, EditorSection, RepeaterCard } from "./shared";
import { ImageUploadInput } from "../../_components/image-upload-input";

export function HeroEditor({ data }: { data: HeroContent }) {
  const slots = [0, 1, 2];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <EditorSection title="Headline">
        <EditorField label="Eyebrow (italic script above title)">
          <input name="eyebrow" className="admin-input" defaultValue={data.eyebrow} />
        </EditorField>
        <EditorGrid cols={3}>
          <EditorField label="Title lead">
            <input name="title_lead" className="admin-input" defaultValue={data.title_lead} />
          </EditorField>
          <EditorField label="Title emphasis (moss)">
            <input name="title_em" className="admin-input" defaultValue={data.title_em} />
          </EditorField>
          <EditorField label="Title trail">
            <input name="title_trail" className="admin-input" defaultValue={data.title_trail} />
          </EditorField>
        </EditorGrid>
        <EditorField label="Body" style={{ marginTop: 12 }}>
          <textarea name="body" className="admin-input" style={{ height: 100, padding: 10 }} defaultValue={data.body} />
        </EditorField>
      </EditorSection>

      <EditorSection title="Call-to-action buttons">
        <EditorGrid>
          <EditorField label="Primary — label">
            <input name="cta_primary_label" className="admin-input" defaultValue={data.cta_primary_label} />
          </EditorField>
          <EditorField label="Primary — URL">
            <input name="cta_primary_href" className="admin-input" defaultValue={data.cta_primary_href} />
          </EditorField>
          <EditorField label="Secondary — label">
            <input name="cta_secondary_label" className="admin-input" defaultValue={data.cta_secondary_label} />
          </EditorField>
          <EditorField label="Secondary — URL">
            <input name="cta_secondary_href" className="admin-input" defaultValue={data.cta_secondary_href} />
          </EditorField>
        </EditorGrid>
      </EditorSection>

      <EditorSection title="Hero images (up to 3)">
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12 }}>
          {slots.map((i) => {
            const img = data.images[i] ?? { src: "", caption: "", tone: "moss" as const, size: 280 as const };
            return (
              <RepeaterCard key={i} title={`Image ${i + 1}`}>
                <EditorField label="Image">
                  <ImageUploadInput name={`img_${i}_src`} defaultValue={img.src} prefix="home" />
                </EditorField>
                <EditorField label="Caption (hand-written label)">
                  <input name={`img_${i}_caption`} className="admin-input" defaultValue={img.caption} />
                </EditorField>
                <EditorGrid>
                  <EditorField label="Tone">
                    <select name={`img_${i}_tone`} className="admin-input" defaultValue={img.tone}>
                      <option value="moss">moss</option>
                      <option value="rose">rose</option>
                    </select>
                  </EditorField>
                  <EditorField label="Size (frame px)">
                    <select name={`img_${i}_size`} className="admin-input" defaultValue={String(img.size)}>
                      <option value="280">280</option>
                      <option value="340">340</option>
                    </select>
                  </EditorField>
                </EditorGrid>
              </RepeaterCard>
            );
          })}
        </div>
      </EditorSection>
    </div>
  );
}
