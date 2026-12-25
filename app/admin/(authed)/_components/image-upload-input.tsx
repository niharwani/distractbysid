"use client";

import { useRef, useState } from "react";
import { preprocessImageForUpload, jpegFilename } from "@/lib/media/client-prep";

interface Props {
  name: string;
  defaultValue?: string;
  placeholder?: string;
  prefix?: "products" | "blog" | "home" | "bulk" | "misc";
  r2PublicUrl?: string;
}

// A text input bound to a URL + a tiny "Upload" button that uploads a chosen
// file to /api/admin/media/upload, then writes the returned R2 URL back into
// the input. Used across home CMS editors and the blog toolbar.
export function ImageUploadInput({ name, defaultValue = "", placeholder = "https://… or upload", prefix = "misc" }: Props) {
  const [value, setValue] = useState(defaultValue);
  const [uploading, setUploading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  async function upload(file: File) {
    setErr(null);
    setUploading(true);
    try {
      const blob = await preprocessImageForUpload(file);
      const fd = new FormData();
      fd.append("file", blob, jpegFilename(file.name));
      fd.append("prefix", prefix);
      const res = await fetch("/api/admin/media/upload", { method: "POST", body: fd });
      if (!res.ok) {
        const body = await res.json().catch(() => ({ error: `upload failed (${res.status})` }));
        throw new Error(body.error || `upload failed (${res.status})`);
      }
      const data = (await res.json()) as { url: string };
      setValue(data.url);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "upload failed");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
      <div style={{ display: "flex", gap: 6 }}>
        <input
          name={name}
          className="admin-input"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder={placeholder}
          style={{ flex: 1 }}
        />
        <button
          type="button"
          className="admin-btn admin-btn-ghost"
          onClick={() => fileRef.current?.click()}
          disabled={uploading}
          style={{ height: 34, whiteSpace: "nowrap", padding: "0 10px", fontSize: 12 }}
        >
          {uploading ? "Uploading…" : "Upload"}
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/*,.heic,.heif"
          style={{ display: "none" }}
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) upload(f);
            e.target.value = "";
          }}
        />
      </div>
      {err && <span style={{ fontSize: 11, color: "var(--admin-danger)" }}>{err}</span>}
      {value && !err && (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img src={value} alt="" style={{ width: 80, height: 80, objectFit: "cover", borderRadius: 3, border: "1px solid var(--admin-border)" }} />
      )}
    </div>
  );
}
