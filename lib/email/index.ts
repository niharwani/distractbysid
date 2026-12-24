import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { EmailProvider } from "./types";
import { noneProvider } from "./none";
import { makeResendProvider } from "./resend";

// Pick the active email provider. Prefers the Worker secret (`env.RESEND_API_KEY`)
// but falls back to `process.env` so `next dev` also works.
export async function getEmailProvider(): Promise<EmailProvider> {
  let apiKey: string | undefined;
  try {
    const { env } = await getCloudflareContext({ async: true });
    apiKey = env.RESEND_API_KEY;
  } catch {
    // no Cloudflare context (e.g. during build) — fall back to process.env
  }
  apiKey = (apiKey ?? process.env.RESEND_API_KEY)?.trim();

  if (apiKey) return makeResendProvider(apiKey);
  return noneProvider;
}

export * from "./types";
