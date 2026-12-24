import Link from "next/link";
import type { TestimonialsContent } from "@/lib/home-blocks/types";
import { EditorField, EditorGrid, EditorSection } from "./shared";

export function TestimonialsEditor({ data }: { data: TestimonialsContent }) {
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

      <EditorSection title="Content source">
        <EditorField label="How many testimonials to show" hint="Pulls active, store-wide testimonials in sort order. Manage them in Content → Testimonials.">
          <input name="limit" type="number" min={1} max={12} className="admin-input" defaultValue={String(data.limit)} />
        </EditorField>
        <p style={{ margin: "10px 0 0", fontSize: 12, color: "var(--admin-text-muted)" }}>
          <Link href="/admin/testimonials" style={{ color: "var(--admin-primary)" }}>→ Manage testimonials</Link>
        </p>
      </EditorSection>
    </div>
  );
}
