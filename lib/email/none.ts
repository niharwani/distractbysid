import type { EmailProvider } from "./types";

// No-op provider used when no email backend is configured. Logs the intent to
// stdout so admins can verify the shape in `wrangler tail`, but never sends.
export const noneProvider: EmailProvider = {
  name: "none",
  async send(args) {
    console.log("[email:none] would send", {
      to:      args.to,
      subject: args.subject,
      from:    args.from,
      attachments: args.attachments?.map((a) => ({ filename: a.filename, bytes: typeof a.content === "string" ? a.content.length : a.content.byteLength })),
    });
    return { id: `console:${crypto.randomUUID()}`, mock: true };
  },
};
