import type { CategoryGridContent } from "@/lib/home-blocks/types";
import { EditorField, EditorGrid, EditorSection, RepeaterCard } from "./shared";
import { ImageUploadInput } from "../../_components/image-upload-input";

export function CategoryGridEditor({ data }: { data: CategoryGridContent }) {
  const slots = [0, 1, 2, 3, 4, 5];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <EditorSection title="Heading">
        <EditorGrid>
          <EditorField label="Eyebrow">
            <input name="eyebrow" className="admin-input" defaultValue={data.eyebrow} />
          </EditorField>
          <EditorField label="Title">
            <input name="title" className="admin-input" defaultValue={data.title} />
          </EditorField>
        </EditorGrid>
      </EditorSection>

      <EditorSection title="Categories (up to 6)">
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12 }}>
          {slots.map((i) => {
            const c = data.categories[i] ?? { name: "", img: "", mat: "#f4e1dc", href: "" };
            return (
              <RepeaterCard key={i} title={`Tile ${i + 1}`}>
                <EditorField label="Name">
                  <input name={`cat_${i}_name`} className="admin-input" defaultValue={c.name} />
                </EditorField>
                <EditorField label="Image">
                  <ImageUploadInput name={`cat_${i}_img`} defaultValue={c.img} prefix="home" />
                </EditorField>
                <EditorGrid>
                  <EditorField label="Mat colour (hex)">
                    <input name={`cat_${i}_mat`} className="admin-input" type="color" defaultValue={c.mat} />
                  </EditorField>
                  <EditorField label="Link href">
                    <input name={`cat_${i}_href`} className="admin-input" defaultValue={c.href} />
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
