"use client";

import { useState, useRef, useTransition } from "react";
import { resolveMediaUrlSync } from "@/lib/media/url";
import { preprocessImageForUpload, jpegFilename } from "@/lib/media/client-prep";
import { attachUploadedMedia, detachMedia, setPrimaryMedia } from "../actions";
import type { MediaAsset, ProductMedia } from "@/lib/db/schema";

type MediaRow = ProductMedia & { asset: MediaAsset };

interface Props {
  productId: number;
  media: MediaRow[];
  r2PublicUrl: string;
}

export function MediaGallery({ productId, media, r2PublicUrl }: Props) {
  const [dragActive, setDragActive] = useState(false);
  const [uploading, setUploading] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const fileInputRef = useRef<HTMLInputElement>(null);

  async function uploadFiles(files: FileList | File[]) {
    setError(null);
    // iOS reports HEIC as empty mime sometimes — also allow by extension.
    const list = Array.from(files).filter(
      (f) => f.type.startsWith("image/") || /\.(heic|heif|jpe?g|png|webp|avif|gif|bmp)$/i.test(f.name)
    );
    if (list.length === 0) return;

    setUploading(list.length);
    try {
      for (const file of list) {
        const blob = await preprocessImageForUpload(file);
        const fd = new FormData();
        fd.append("file", blob, jpegFilename(file.name));
        fd.append("prefix", "products");
        const res = await fetch("/api/admin/media/upload", { method: "POST", body: fd });
        if (!res.ok) {
          const body = await res.json().catch(() => ({ error: `upload failed (${res.status})` }));
          throw new Error(body.error || `upload failed (${res.status})`);
        }
        const data = (await res.json()) as { key: string };
        await attachUploadedMedia(productId, data.key, file.name.replace(/\.[^.]+$/, ""));
      }
      startTransition(() => {});
    } catch (err) {
      setError(err instanceof Error ? err.message : "upload failed");
    } finally {
      setUploading(0);
    }
  }

  function onDrop(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      uploadFiles(e.dataTransfer.files);
    }
  }

  return (
    <aside className="admin-card admin-card-pad" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <div>
        <h3 style={{ margin: 0, fontSize: 14, fontWeight: 600, color: "var(--admin-text-muted)", textTransform: "uppercase", letterSpacing: "0.04em" }}>
          Media
        </h3>
        <p style={{ margin: "4px 0 0", fontSize: 11, color: "var(--admin-text-dim)" }}>
          Drop files or click to upload. Converted to WebP and stored on R2.
        </p>
      </div>

      {media.length === 0 ? (
        <p style={{ fontSize: 13, color: "var(--admin-text-muted)", margin: 0 }}>No images yet.</p>
      ) : (
        <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: 8 }}>
          {media.map((m) => (
            <li key={m.id} style={{ display: "flex", gap: 10, alignItems: "center", padding: 6, border: "1px solid var(--admin-border)", borderRadius: "var(--admin-radius-sm)" }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={resolveMediaUrlSync(m.asset.storageKey, r2PublicUrl)}
                alt={m.asset.alt ?? ""}
                style={{ width: 48, height: 48, objectFit: "cover", borderRadius: 3, flexShrink: 0, background: "var(--admin-surface-2)" }}
              />
              <div style={{ flex: 1, minWidth: 0, fontSize: 12, color: "var(--admin-text-muted)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {m.asset.alt || m.asset.storageKey}
                {m.isPrimary ? <span className="admin-pill" style={{ marginLeft: 6, color: "var(--admin-primary)", borderColor: "var(--admin-primary)" }}>primary</span> : null}
              </div>
              {!m.isPrimary ? (
                <form action={setPrimaryMedia.bind(null, m.id, productId)}>
                  <button type="submit" className="admin-btn admin-btn-ghost" style={{ height: 24, padding: "0 6px", fontSize: 11 }} title="Make primary">★</button>
                </form>
              ) : null}
              <form action={detachMedia.bind(null, m.id, productId)}>
                <button type="submit" className="admin-btn admin-btn-ghost" style={{ height: 24, padding: "0 6px", fontSize: 11, color: "var(--admin-danger)" }} title="Remove">×</button>
              </form>
            </li>
          ))}
        </ul>
      )}

      {/* Drop zone */}
      <div
        onDragOver={(e) => { e.preventDefault(); setDragActive(true); }}
        onDragLeave={() => setDragActive(false)}
        onDrop={onDrop}
        onClick={() => fileInputRef.current?.click()}
        style={{
          padding: "18px 12px",
          textAlign: "center",
          cursor: "pointer",
          border: `2px dashed ${dragActive ? "var(--admin-primary)" : "var(--admin-border-strong)"}`,
          background: dragActive ? "rgba(163, 64, 90, 0.05)" : "var(--admin-surface-2)",
          borderRadius: "var(--admin-radius-sm)",
          fontSize: 12,
          color: "var(--admin-text-muted)",
          transition: "border-color 0.15s, background 0.15s",
        }}
      >
        {uploading > 0 ? (
          <>Uploading… ({uploading} file{uploading === 1 ? "" : "s"})</>
        ) : (
          <>Drop images here <span style={{ color: "var(--admin-text-dim)" }}>or click to pick</span></>
        )}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*,.heic,.heif"
          multiple
          style={{ display: "none" }}
          onChange={(e) => {
            if (e.target.files && e.target.files.length > 0) uploadFiles(e.target.files);
            e.target.value = "";
          }}
        />
      </div>

      {error ? (
        <div className="admin-alert" style={{ fontSize: 12, color: "var(--admin-danger)", borderColor: "var(--admin-danger)" }}>
          {error}
        </div>
      ) : null}
    </aside>
  );
}
