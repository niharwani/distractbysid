import type { FreshlyPickedContent } from "@/lib/home-blocks/types";
import { EditorField, EditorGrid, EditorSection } from "./shared";

export function FreshlyPickedEditor({ data }: { data: FreshlyPickedContent }) {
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

      <EditorSection title="View-all link (top-right)">
        <EditorGrid>
          <EditorField label="Label">
            <input name="view_all_label" className="admin-input" defaultValue={data.view_all_label} />
          </EditorField>
          <EditorField label="URL">
            <input name="view_all_href" className="admin-input" defaultValue={data.view_all_href} />
          </EditorField>
        </EditorGrid>
      </EditorSection>

      <EditorSection title="Products shown">
        <EditorField label="Limit" hint="How many products to show. Pulls from products whose note is “just in” or “last one!”">
          <input name="limit" type="number" min="1" max="12" className="admin-input" defaultValue={String(data.limit)} />
        </EditorField>
      </EditorSection>
    </div>
  );
}
