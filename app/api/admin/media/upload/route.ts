import { NextResponse } from "next/server";
import { requireAdminOr401 } from "@/lib/auth/require-admin";
import { convertToWebp, newR2Key, putWebpToR2 } from "@/lib/media/webp";

export const runtime = "nodejs";

const ACCEPTED_MIMES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
  "image/gif",
]);
// 15 MB — Cloudflare Worker request body cap is higher but encoding is CPU-bound
const MAX_BYTES = 15 * 1024 * 1024;

const ALLOWED_PREFIXES = new Set(["products", "blog", "home", "bulk", "misc"] as const);
type Prefix = Parameters<typeof newR2Key>[0];

// POST /api/admin/media/upload
// multipart/form-data with:
//   - file   (required)  the image to convert
//   - prefix (optional)  one of products / blog / home / bulk / misc; defaults to misc
//   - alt    (optional)  alt text stored in R2 custom metadata
// Returns: { key, url, width, height, bytes, mime: "image/webp" }
export async function POST(req: Request): Promise<Response> {
  try {
    await requireAdminOr401();
  } catch (res) {
    if (res instanceof Response) return res;
    throw res;
  }

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: "expected multipart/form-data" }, { status: 400 });
  }

  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "missing file field" }, { status: 400 });
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json({ error: `file too large (${(file.size / 1024 / 1024).toFixed(1)} MB; max ${MAX_BYTES / 1024 / 1024} MB)` }, { status: 413 });
  }
  if (file.type && !ACCEPTED_MIMES.has(file.type)) {
    return NextResponse.json({ error: `unsupported type ${file.type}` }, { status: 415 });
  }

  const prefixRaw = String(form.get("prefix") ?? "misc");
  const prefix: Prefix = (ALLOWED_PREFIXES.has(prefixRaw as Prefix) ? prefixRaw : "misc") as Prefix;
  const alt = (form.get("alt") as string | null)?.trim() || undefined;

  const buf = await file.arrayBuffer();

  let webp: ReturnType<typeof convertToWebp>;
  try {
    webp = convertToWebp(buf);
  } catch (err) {
    console.error("[upload] photon convert failed:", err);
    return NextResponse.json({ error: "could not decode image" }, { status: 422 });
  }

  const key = newR2Key(prefix, "webp");
  try {
    await putWebpToR2(key, webp.bytes, { alt });
  } catch (err) {
    console.error("[upload] R2 put failed:", err);
    return NextResponse.json({ error: "R2 upload failed" }, { status: 502 });
  }

  const { env } = await (await import("@opennextjs/cloudflare")).getCloudflareContext({ async: true });
  const url = `${env.R2_PUBLIC_URL.replace(/\/$/, "")}/${key}`;

  return NextResponse.json({
    key,
    url,
    width: webp.width,
    height: webp.height,
    bytes: webp.byteLength,
    mime: "image/webp",
    alt: alt ?? null,
  });
}
