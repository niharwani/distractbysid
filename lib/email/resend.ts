import type { EmailProvider } from "./types";

// Resend adapter — sends via https://api.resend.com. Enabled when
// RESEND_API_KEY is set (either in .env.local for dev, or `wrangler secret put` in prod).
export function makeResendProvider(apiKey: string): EmailProvider {
  return {
    name: "resend",
    async send(args) {
      const from = args.from ?? process.env.EMAIL_FROM ?? "distract <onboarding@resend.dev>";

      const body: Record<string, unknown> = {
        from,
        to:      Array.isArray(args.to) ? args.to : [args.to],
        subject: args.subject,
        html:    args.html,
        text:    args.text,
      };
      if (args.replyTo) body.reply_to = args.replyTo;
      if (args.attachments?.length) {
        body.attachments = args.attachments.map((a) => ({
          filename: a.filename,
          content:  typeof a.content === "string" ? a.content : bytesToBase64(a.content),
        }));
      }

      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${apiKey}`,
        },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const text = await res.text().catch(() => "");
        throw new Error(`resend error ${res.status}: ${text}`);
      }
      const j = (await res.json()) as { id?: string };
      return { id: j.id ?? "unknown" };
    },
  };
}

function bytesToBase64(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}
