import { TiptapEditor } from "./tiptap-editor";
import { ImageUploadInput } from "../../_components/image-upload-input";
import type { BlogPost, BlogTag } from "@/lib/db/schema";

function toLocalInput(unix: number | null | undefined): string {
  if (!unix) return "";
  const d = new Date(unix * 1000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function PostForm({
  action,
  initial,
  tags,
  submitLabel,
}: {
  action: (fd: FormData) => Promise<void>;
  initial?: BlogPost;
  tags?: BlogTag[];
  submitLabel: string;
}) {
  const initialTags = tags?.map((t) => t.name).join(", ") ?? "";

  return (
    <form action={action} style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) 320px", gap: 16, alignItems: "start" }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <input
          name="title"
          required
          defaultValue={initial?.title ?? ""}
          placeholder="Title"
          className="admin-input"
          style={{ height: 44, fontSize: 20, fontWeight: 600, border: "1px solid var(--admin-border-strong)" }}
        />
        <input
          name="excerpt"
          defaultValue={initial?.excerpt ?? ""}
          placeholder="Short excerpt — shown on the blog list card"
          className="admin-input"
          style={{ fontSize: 14 }}
        />

        <TiptapEditor
          initialHtml={initial?.bodyHtml ?? ""}
          initialJson={initial?.bodyJson ?? null}
        />

        <section className="admin-card admin-card-pad">
          <h3 style={{ margin: "0 0 10px", fontSize: 13, fontWeight: 600, color: "var(--admin-text-muted)", textTransform: "uppercase", letterSpacing: "0.04em" }}>SEO</h3>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            <Field label="SEO title">
              <input name="seo_title" className="admin-input" defaultValue={initial?.seoTitle ?? ""} />
            </Field>
            <Field label="SEO description">
              <input name="seo_desc" className="admin-input" defaultValue={initial?.seoDesc ?? ""} />
            </Field>
          </div>
        </section>
      </div>

      <aside style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <section className="admin-card admin-card-pad">
          <h3 style={{ margin: "0 0 10px", fontSize: 13, fontWeight: 600, color: "var(--admin-text-muted)", textTransform: "uppercase", letterSpacing: "0.04em" }}>Publish</h3>
          <Field label="Status">
            <select name="status" className="admin-input" defaultValue={initial?.status ?? "draft"}>
              <option value="draft">Draft</option>
              <option value="published">Publish</option>
            </select>
          </Field>
          <Field label="Publish date (optional — future date schedules)" style={{ marginTop: 10 }}>
            <input name="published_at" type="datetime-local" className="admin-input" defaultValue={toLocalInput(initial?.publishedAt)} />
          </Field>
          <button type="submit" className="admin-btn admin-btn-primary" style={{ marginTop: 14, width: "100%" }}>
            {submitLabel}
          </button>
        </section>

        <section className="admin-card admin-card-pad">
          <h3 style={{ margin: "0 0 10px", fontSize: 13, fontWeight: 600, color: "var(--admin-text-muted)", textTransform: "uppercase", letterSpacing: "0.04em" }}>Basics</h3>
          <Field label="Slug (auto if blank)">
            <input name="slug" className="admin-input" defaultValue={initial?.slug ?? ""} placeholder="auto-generated" />
          </Field>
          <Field label="Author" style={{ marginTop: 10 }}>
            <input name="author_name" className="admin-input" defaultValue={initial?.authorName ?? ""} />
          </Field>
          <Field label="Tags (comma-separated)" style={{ marginTop: 10 }} hint="New names auto-create tags">
            <input name="tags" className="admin-input" defaultValue={initialTags} placeholder="e.g. behind the scenes, bangles" />
          </Field>
        </section>

        <section className="admin-card admin-card-pad">
          <h3 style={{ margin: "0 0 10px", fontSize: 13, fontWeight: 600, color: "var(--admin-text-muted)", textTransform: "uppercase", letterSpacing: "0.04em" }}>Cover image</h3>
          <Field label="Image">
            <ImageUploadInput name="cover_url" defaultValue={initial?.coverUrl ?? ""} prefix="blog" />
          </Field>
          <Field label="Alt text" style={{ marginTop: 10 }}>
            <input name="cover_alt" className="admin-input" defaultValue={initial?.coverAlt ?? ""} />
          </Field>
        </section>
      </aside>
    </form>
  );
}

function Field({ label, children, hint, style }: { label: string; children: React.ReactNode; hint?: string; style?: React.CSSProperties }) {
  return (
    <div style={style}>
      <label className="admin-label">{label}</label>
      {children}
      {hint && <p style={{ margin: "4px 0 0", fontSize: 11, color: "var(--admin-text-dim)" }}>{hint}</p>}
    </div>
  );
}
