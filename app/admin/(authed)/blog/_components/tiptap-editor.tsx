"use client";

import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Link from "@tiptap/extension-link";
import Image from "@tiptap/extension-image";
import Placeholder from "@tiptap/extension-placeholder";
import { useEffect, useRef, useState } from "react";
import { preprocessImageForUpload, jpegFilename } from "@/lib/media/client-prep";

// A custom-skin Tiptap editor. All toolbar UI is ours; Tiptap is just the
// contenteditable engine. Emits HTML + JSON back to the parent form via
// hidden inputs so Server Actions can read them.

interface TiptapEditorProps {
  initialHtml?: string;
  initialJson?: string | null;
  nameHtml?: string;
  nameJson?: string;
  placeholder?: string;
}

export function TiptapEditor({
  initialHtml = "",
  initialJson = null,
  nameHtml = "body_html",
  nameJson = "body_json",
  placeholder = "Tell the story…",
}: TiptapEditorProps) {
  const [html, setHtml] = useState(initialHtml);
  const [json, setJson] = useState(initialJson ?? "");
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ heading: { levels: [1, 2, 3] } }),
      Link.configure({
        openOnClick: false,
        HTMLAttributes: { rel: "noopener nofollow", class: "tt-link" },
      }),
      Image.configure({ inline: false, HTMLAttributes: { class: "tt-image" } }),
      Placeholder.configure({ placeholder }),
    ],
    content: initialJson ? JSON.parse(initialJson) : initialHtml,
    immediatelyRender: false,
    onUpdate({ editor }) {
      setHtml(editor.getHTML());
      setJson(JSON.stringify(editor.getJSON()));
    },
  });

  // Keep hidden inputs synced before form submit (belt + suspenders)
  useEffect(() => {
    if (!editor) return;
    setHtml(editor.getHTML());
    setJson(JSON.stringify(editor.getJSON()));
  }, [editor]);

  if (!editor) {
    return <div style={{ minHeight: 400, background: "var(--admin-surface-2)" }} />;
  }

  function setLink() {
    const current = editor!.getAttributes("link").href;
    const url = window.prompt("Link URL (leave empty to remove)", current ?? "");
    if (url === null) return;
    if (url === "") {
      editor!.chain().focus().extendMarkRange("link").unsetLink().run();
      return;
    }
    editor!.chain().focus().extendMarkRange("link").setLink({ href: url }).run();
  }

  async function uploadImage(file: File) {
    setUploading(true);
    try {
      const blob = await preprocessImageForUpload(file);
      const fd = new FormData();
      fd.append("file", blob, jpegFilename(file.name));
      fd.append("prefix", "blog");
      const res = await fetch("/api/admin/media/upload", { method: "POST", body: fd });
      if (!res.ok) {
        const body = await res.json().catch(() => ({ error: `upload failed (${res.status})` }));
        throw new Error(body.error || `upload failed (${res.status})`);
      }
      const data = (await res.json()) as { url: string };
      editor!.chain().focus().setImage({ src: data.url, alt: file.name.replace(/\.[^.]+$/, "") }).run();
    } catch (err) {
      alert(err instanceof Error ? err.message : "upload failed");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="tiptap-editor" style={{ border: "1px solid var(--admin-border-strong)", borderRadius: "var(--admin-radius-sm)", background: "var(--admin-surface)" }}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 2, padding: 6, borderBottom: "1px solid var(--admin-border)", background: "var(--admin-surface-2)" }}>
        <Btn active={editor.isActive("heading", { level: 1 })} onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}>H1</Btn>
        <Btn active={editor.isActive("heading", { level: 2 })} onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}>H2</Btn>
        <Btn active={editor.isActive("heading", { level: 3 })} onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}>H3</Btn>
        <Sep />
        <Btn active={editor.isActive("bold")}    onClick={() => editor.chain().focus().toggleBold().run()}><b>B</b></Btn>
        <Btn active={editor.isActive("italic")}  onClick={() => editor.chain().focus().toggleItalic().run()}><i>I</i></Btn>
        <Btn active={editor.isActive("strike")}  onClick={() => editor.chain().focus().toggleStrike().run()}><s>S</s></Btn>
        <Btn active={editor.isActive("code")}    onClick={() => editor.chain().focus().toggleCode().run()}>{"<>"}</Btn>
        <Sep />
        <Btn active={editor.isActive("bulletList")}  onClick={() => editor.chain().focus().toggleBulletList().run()}>•</Btn>
        <Btn active={editor.isActive("orderedList")} onClick={() => editor.chain().focus().toggleOrderedList().run()}>1.</Btn>
        <Btn active={editor.isActive("blockquote")}  onClick={() => editor.chain().focus().toggleBlockquote().run()}>❝</Btn>
        <Btn onClick={() => editor.chain().focus().setHorizontalRule().run()}>──</Btn>
        <Sep />
        <Btn active={editor.isActive("link")} onClick={setLink}>Link</Btn>
        <Btn onClick={() => fileRef.current?.click()} disabled={uploading}>
          {uploading ? "Uploading…" : "Image"}
        </Btn>
        <input
          ref={fileRef}
          type="file"
          accept="image/*,.heic,.heif"
          style={{ display: "none" }}
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) uploadImage(f);
            e.target.value = "";
          }}
        />
        <Sep />
        <Btn onClick={() => editor.chain().focus().undo().run()} disabled={!editor.can().undo()}>↶</Btn>
        <Btn onClick={() => editor.chain().focus().redo().run()} disabled={!editor.can().redo()}>↷</Btn>
        <span style={{ flex: 1 }} />
        <span style={{ fontSize: 11, color: "var(--admin-text-dim)", padding: "6px 8px", alignSelf: "center" }}>
          {editor.storage.characterCount ? "" : `${editor.getText().length} chars`}
        </span>
      </div>

      <div style={{ padding: "16px 20px", minHeight: 360, fontSize: 15, lineHeight: 1.65 }}>
        <EditorContent editor={editor} />
      </div>

      <input type="hidden" name={nameHtml} value={html} />
      <input type="hidden" name={nameJson} value={json} />

      <style>{`
        .tiptap-editor .ProseMirror {
          outline: none;
          color: var(--admin-text);
          font-family: var(--font-sans), system-ui, sans-serif;
        }
        .tiptap-editor .ProseMirror h1 { font-size: 26px; margin: 20px 0 10px; font-weight: 600; }
        .tiptap-editor .ProseMirror h2 { font-size: 20px; margin: 18px 0 8px;  font-weight: 600; }
        .tiptap-editor .ProseMirror h3 { font-size: 17px; margin: 16px 0 6px;  font-weight: 600; }
        .tiptap-editor .ProseMirror p { margin: 10px 0; }
        .tiptap-editor .ProseMirror ul, .tiptap-editor .ProseMirror ol { padding-left: 24px; margin: 10px 0; }
        .tiptap-editor .ProseMirror blockquote { border-left: 3px solid var(--admin-primary); padding-left: 14px; color: var(--admin-text-muted); margin: 14px 0; font-style: italic; }
        .tiptap-editor .ProseMirror hr { border: 0; border-top: 1px solid var(--admin-border); margin: 20px 0; }
        .tiptap-editor .ProseMirror a, .tiptap-editor .ProseMirror .tt-link { color: var(--admin-primary); text-decoration: underline; }
        .tiptap-editor .ProseMirror img, .tiptap-editor .ProseMirror .tt-image { max-width: 100%; height: auto; border-radius: 4px; margin: 10px 0; }
        .tiptap-editor .ProseMirror code { background: var(--admin-surface-2); padding: 1px 6px; border-radius: 3px; font-size: 90%; }
        .tiptap-editor .ProseMirror pre { background: var(--admin-surface-2); padding: 12px; border-radius: 4px; overflow-x: auto; }
        .tiptap-editor .ProseMirror p.is-editor-empty:first-child::before {
          content: attr(data-placeholder);
          color: var(--admin-text-dim);
          pointer-events: none;
          float: left;
          height: 0;
        }
      `}</style>
    </div>
  );
}

function Btn({ active, onClick, disabled, children }: { active?: boolean; onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onMouseDown={(e) => { e.preventDefault(); onClick(); }}
      disabled={disabled}
      style={{
        height: 28,
        minWidth: 28,
        padding: "0 8px",
        border: active ? "1px solid var(--admin-primary)" : "1px solid transparent",
        background: active ? "rgba(163, 64, 90, 0.08)" : "transparent",
        color: disabled ? "var(--admin-text-dim)" : "var(--admin-text)",
        cursor: disabled ? "not-allowed" : "pointer",
        borderRadius: 3,
        fontSize: 12,
        fontFamily: "inherit",
      }}
    >
      {children}
    </button>
  );
}

function Sep() {
  return <span style={{ width: 1, height: 20, background: "var(--admin-border)", alignSelf: "center", margin: "0 4px" }} />;
}
