import type { TenetsContent } from "@/lib/home-blocks/types";
import { EditorField, EditorSection, RepeaterCard } from "./shared";

export function TenetsEditor({ data }: { data: TenetsContent }) {
  const slots = [0, 1, 2];
  return (
    <EditorSection title="Three tenets (cards)">
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12 }}>
        {slots.map((i) => {
          const t = data.tenets[i] ?? { title: "", body: "" };
          return (
            <RepeaterCard key={i} title={`Tenet ${i + 1}`}>
              <EditorField label="Title">
                <input name={`t_${i}_title`} className="admin-input" defaultValue={t.title} />
              </EditorField>
              <EditorField label="Body">
                <textarea name={`t_${i}_body`} className="admin-input" style={{ height: 70, padding: 10 }} defaultValue={t.body} />
              </EditorField>
            </RepeaterCard>
          );
        })}
      </div>
    </EditorSection>
  );
}
