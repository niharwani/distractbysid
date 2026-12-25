import { NextResponse } from "next/server";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { requireAdminOr401 } from "@/lib/auth/require-admin";
import { convertToWebp, newR2Key } from "@/lib/media/webp";

// Match every other route handler in the app — Workers runtime is workerd via
// nodejs_compat, and the Next.js build treats this the same across OpenNext.
export const runtime = "nodejs";

const ACCEPTED_MIMES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
  "image/gif",
  // HEIC/HEIF arrive from iOS. Clients should preprocess to JPEG before upload;
  // the server still tolerates them so Photon can attempt a decode. If it fails,
  // the client surfaces the "please switch to Most Compatible" message.
  "image/heic",
  "image/heif",
  // Some mobile browsers send an empty or octet-stream mime for camera-roll
  // images — we rely on file.name / Photon decode to validate downstream.
  "application/octet-stream",
  "",
]);
// 15 MB — Cloudflare Worker request body cap is higher but encoding is CPU-bound
const MAX_BYTES = 15 * 1024 * 1024;
// When the client has already handed us a small JPEG/WebP (the normal path now
// that media-gallery.tsx runs preprocessImageForUpload), skip the Photon decode
// entirely and PUT the bytes to R2 as-is. Photon's wasm decode is the biggest
// CPU chunk in the handler — skipping it makes the happy path trivially cheap.
const FASTPATH_MAX_BYTES = 3 * 1024 * 1024;
const FASTPATH_MIMES = new Set(["image/jpeg", "image/webp"]);

const ALLOWED_PREFIXES = new Set(["products", "blog", "home", "bulk", "misc"] as const);
type Prefix = Parameters<typeof newR2Key>[0];

// POST /api/admin/media/upload
// multipart/form-data with:
//   - file   (required)  the image to convert
//   - prefix (optional)  one of products / blog / home / bulk / misc; defaults to misc
//   - alt    (optional)  alt text stored in R2 custom metadata
// Returns: { key, url, width, height, bytes, mime }
export async function POST(req: Request): Promise<Response> {
  try {
    try {
      await requireAdminOr401();
    } catch (res) {
      if (res instanceof Response) return res;
      throw res;
    }

    let form: FormData;
    try {
      form = await req.formData();
    } catch (err) {
      console.error("[upload] formData parse failed:", err);
      return NextResponse.json({ error: "expected multipart/form-data" }, { status: 400 });
    }

    const file = form.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "missing file field" }, { status: 400 });
    }
    if (file.size > MAX_BYTES) {
      return NextResponse.json({ error: `file too large (${(file.size / 1024 / 1024).toFixed(1)} MB; max ${MAX_BYTES / 1024 / 1024} MB)` }, { status: 413 });
    }
    if (!ACCEPTED_MIMES.has(file.type)) {
      return NextResponse.json({ error: `unsupported type ${file.type}` }, { status: 415 });
    }

    const prefixRaw = String(form.get("prefix") ?? "misc");
    const prefix: Prefix = (ALLOWED_PREFIXES.has(prefixRaw as Prefix) ? prefixRaw : "misc") as Prefix;
    const alt = (form.get("alt") as string | null)?.trim() || undefined;

    const { env } = await getCloudflareContext({ async: true });
    if (!env.R2) {
      console.error("[upload] env.R2 binding missing");
      return NextResponse.json({ error: "R2 binding unavailable" }, { status: 500 });
    }

    // Fast path — skip Photon when the client already handed us a sane JPEG/WebP.
    if (FASTPATH_MIMES.has(file.type) && file.size <= FASTPATH_MAX_BYTES) {
      const ext = file.type === "image/webp" ? "webp" : "jpg";
      const key = newR2Key(prefix, ext);
      try {
        await env.R2.put(key, file.stream(), {
          httpMetadata: { contentType: file.type },
          customMetadata: alt ? { alt } : undefined,
        });
      } catch (err) {
        console.error("[upload] R2 put (fastpath) failed:", err);
        return NextResponse.json({ error: "R2 upload failed" }, { status: 502 });
      }
      const url = `${(env.R2_PUBLIC_URL ?? "").replace(/\/$/, "")}/${key}`;
      return NextResponse.json({
        key,
        url,
        width: null,
        height: null,
        bytes: file.size,
        mime: file.type,
        alt: alt ?? null,
      });
    }

    // Slow path — decode via Photon, re-encode to WebP, PUT to R2.
    const buf = await file.arrayBuffer();
    let webp: Awaited<ReturnType<typeof convertToWebp>>;
    try {
      webp = await convertToWebp(buf);
    } catch (err) {
      console.error("[upload] photon convert failed:", err);
      const hint =
        file.type === "image/heic" || file.type === "image/heif" || /\.(heic|heif)$/i.test(file.name)
          ? "HEIC/HEIF not supported — on iPhone go to Settings → Camera → Formats → Most Compatible, then re-upload"
          : "could not decode image";
      return NextResponse.json({ error: hint }, { status: 422 });
    }

    const key = newR2Key(prefix, "webp");
    try {
      await env.R2.put(key, webp.bytes, {
        httpMetadata: { contentType: "image/webp" },
        customMetadata: alt ? { alt } : undefined,
      });
    } catch (err) {
      console.error("[upload] R2 put failed:", err);
      return NextResponse.json({ error: "R2 upload failed" }, { status: 502 });
    }

    const url = `${(env.R2_PUBLIC_URL ?? "").replace(/\/$/, "")}/${key}`;
    return NextResponse.json({
      key,
      url,
      width: webp.width,
      height: webp.height,
      bytes: webp.byteLength,
      mime: "image/webp",
      alt: alt ?? null,
    });
  } catch (err) {
    // Top-level safety net — any unexpected throw becomes an actionable JSON
    // response instead of a generic 500 that the UI can't explain.
    console.error("[upload] unhandled error:", err);
    const msg = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: `server error: ${msg}` }, { status: 500 });
  }
}
