// Photon is loaded **lazily** — a static top-level import triggers wasm
// compilation at module load, which Cloudflare Workers rejects with
// `CompileError: WebAssembly.Module(): Wasm code generation disallowed by
// embedder`. That kills every route that transitively imports this file,
// even routes that never call convertToWebp. Deferring the import means
// the wasm only initialises inside the slow-path functions below, so
// callers that only need newR2Key / isR2Key / putWebpToR2 stay cheap.
import { getCloudflareContext } from "@opennextjs/cloudflare";

// Max dimension we'll serve. Product photography gets scaled to this width
// before WebP encoding. Images smaller than this are left as-is.
const DEFAULT_MAX_WIDTH = 1800;

export interface WebpResult {
  bytes: Uint8Array;
  width: number;
  height: number;
  byteLength: number;
}

type PhotonModule = typeof import("@cf-wasm/photon");
let photonPromise: Promise<PhotonModule> | null = null;
function loadPhoton(): Promise<PhotonModule> {
  if (!photonPromise) photonPromise = import("@cf-wasm/photon");
  return photonPromise;
}

// Convert an arbitrary image (JPEG / PNG / GIF / WebP / AVIF buffer) to WebP.
// Resizes proportionally down to `maxWidth` if the source is larger.
export async function convertToWebp(
  input: ArrayBuffer | Uint8Array,
  opts: { maxWidth?: number } = {}
): Promise<WebpResult> {
  const { PhotonImage, resize, SamplingFilter } = await loadPhoton();
  const maxWidth = opts.maxWidth ?? DEFAULT_MAX_WIDTH;
  const bytes = input instanceof ArrayBuffer ? new Uint8Array(input) : input;

  let image = PhotonImage.new_from_byteslice(bytes);
  try {
    const srcW = image.get_width();
    const srcH = image.get_height();

    if (srcW > maxWidth) {
      const newW = maxWidth;
      const newH = Math.max(1, Math.round((srcH * newW) / srcW));
      const resized = resize(image, newW, newH, SamplingFilter.Lanczos3);
      image.free();
      image = resized;
    }

    const out = image.get_bytes_webp();
    return {
      bytes: out,
      width: image.get_width(),
      height: image.get_height(),
      byteLength: out.byteLength,
    };
  } finally {
    image.free();
  }
}

// Fetch an external image and convert to WebP in one shot.
export async function fetchAndConvertToWebp(
  url: string,
  opts: { maxWidth?: number } = {}
): Promise<WebpResult & { sourceContentType: string | null }> {
  const res = await fetch(url, { redirect: "follow" });
  if (!res.ok) throw new Error(`fetch ${url} → ${res.status} ${res.statusText}`);
  const sourceContentType = res.headers.get("content-type");
  const buf = await res.arrayBuffer();
  const out = await convertToWebp(buf, opts);
  return { ...out, sourceContentType };
}

// Mint a new R2 object key. Namespaced by prefix (product / blog / home /
// bulk), partitioned by yyyy/mm so object listings stay human-browseable.
export function newR2Key(prefix: "products" | "blog" | "home" | "bulk" | "misc", ext = "webp"): string {
  const now = new Date();
  const yyyy = now.getUTCFullYear();
  const mm = String(now.getUTCMonth() + 1).padStart(2, "0");
  const id = crypto.randomUUID().replace(/-/g, "").slice(0, 20);
  return `${prefix}/${yyyy}/${mm}/${id}.${ext}`;
}

// Put a WebP buffer to R2 and return the stored key.
export async function putWebpToR2(key: string, bytes: Uint8Array, opts: { alt?: string } = {}): Promise<void> {
  const { env } = await getCloudflareContext({ async: true });
  if (!env.R2) throw new Error("R2 binding unavailable — check wrangler.jsonc r2_buckets");
  await env.R2.put(key, bytes, {
    httpMetadata: { contentType: "image/webp" },
    customMetadata: opts.alt ? { alt: opts.alt } : undefined,
  });
}

// Delete an R2 object by key. Swallows "not found".
export async function deleteFromR2(key: string): Promise<void> {
  const { env } = await getCloudflareContext({ async: true });
  if (!env.R2) return;
  try {
    await env.R2.delete(key);
  } catch (err) {
    console.error(`[r2] delete ${key} failed`, err);
  }
}

// True if the storage_key points at R2 (i.e. not static path, not external URL).
export function isR2Key(storageKey: string): boolean {
  if (!storageKey) return false;
  if (storageKey.startsWith("/")) return false;
  if (/^https?:\/\//i.test(storageKey)) return false;
  return true;
}
