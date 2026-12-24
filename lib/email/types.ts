export interface EmailAttachment {
  filename:    string;
  content:     Uint8Array | string;  // raw bytes or base64 (adapter-specific)
  contentType: string;
}

export interface SendEmailArgs {
  to:          string | string[];
  subject:     string;
  html:        string;
  text?:       string;
  from?:       string;         // defaults to EMAIL_FROM env var
  replyTo?:    string;
  attachments?: EmailAttachment[];
}

export interface SendEmailResult {
  id:    string;                // provider message id, or "console:<uuid>"
  mock?: boolean;                // true when the adapter didn't actually send
}

export interface EmailProvider {
  name: "none" | "resend";
  send(args: SendEmailArgs): Promise<SendEmailResult>;
}
