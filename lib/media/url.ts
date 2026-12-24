import { getCloudflareContext } from "@opennextjs/cloudflare";

// Resolves a media_assets.storage_key to an absolute URL.
//
// Rules:
//   - storage_key starts with "/"  → repo-static asset, serve as-is
//   - storage_key is an http(s) URL → external image (e.g. user-pasted URL)
//   - else                          → R2 key, prepend R2_PUBLIC_URL
//
// R2_PUBLIC_URL is unset in Phase 1 (the bucket isn't live). R2-prefixed
// keys will throw at render time, which is intentional — we shouldn't be
// writing R2 keys to the DB until the bucket exists.
export async function resolveMediaUrl(storageKey: string): Promise<string> {
  if (!storageKey) return "";
  if (storageKey.startsWith("/")) return storageKey;
  if (/^https?:\/\//i.test(storageKey)) return storageKey;

  const { env } = await getCloudflareContext({ async: true });
  const base = env.R2_PUBLIC_URL;
  if (!base) {
    throw new Error(
      `media: storage_key "${storageKey}" needs R2 but R2_PUBLIC_URL isn't configured yet`
    );
  }
  return `${base.replace(/\/$/, "")}/${storageKey}`;
}

// Synchronous variant for when R2_PUBLIC_URL is passed in (e.g. inside a
// render function that already has the env).
export function resolveMediaUrlSync(storageKey: string, r2PublicUrl?: string): string {
  if (!storageKey) return "";
  if (storageKey.startsWith("/")) return storageKey;
  if (/^https?:\/\//i.test(storageKey)) return storageKey;
  if (!r2PublicUrl) throw new Error(`media: no R2_PUBLIC_URL for key "${storageKey}"`);
  return `${r2PublicUrl.replace(/\/$/, "")}/${storageKey}`;
}
