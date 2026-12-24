import { eq, sql } from "drizzle-orm";
import type { Db } from "../db/client";
import { checkoutLeads } from "../db/schema";
import { getSettings } from "../settings/queries";
import { getEmailProvider } from "./index";
import { formatINR } from "../orders/format";

interface LeadCartItem {
  name?: string;
  qty?: number;
  unit?: number;
}

export async function sendCartRecoveryEmail(db: Db, leadId: number): Promise<{ sent: boolean; provider: string; messageId: string; mocked: boolean }> {
  const lead = await db.query.checkoutLeads.findFirst({ where: eq(checkoutLeads.id, leadId) });
  if (!lead) throw new Error(`lead ${leadId} not found`);
  if (lead.convertedOrderId) throw new Error(`lead ${leadId} already converted (order ${lead.convertedOrderId})`);

  const settings = await getSettings(db);
  const provider = await getEmailProvider();

  let items: LeadCartItem[] = [];
  try {
    items = lead.cartItems ? (JSON.parse(lead.cartItems) as LeadCartItem[]) : [];
  } catch {
    items = [];
  }

  const html = renderRecoveryHtml({
    firstName: (lead.name ?? "").split(" ")[0] || null,
    items:     items.filter((i) => typeof i.name === "string" && (i.qty ?? 0) > 0),
    subtotal:  formatINR(lead.cartSubtotalPaise),
    bagUrl:    `https://${settings.company_website || "distract.co"}/bag`,
    brand: {
      displayName: settings.company_display_name,
      email:       settings.company_email,
      website:     settings.company_website,
    },
  });

  const result = await provider.send({
    from:    settings.email_from,
    to:      lead.email,
    subject: `your bag is waiting ✿`,
    html,
    text:    `You left something behind. Finish checkout: https://${settings.company_website || "distract.co"}/bag`,
  });

  await db
    .update(checkoutLeads)
    .set({ recoverySentAt: sql`(unixepoch())` })
    .where(eq(checkoutLeads.id, leadId));

  return { sent: true, provider: provider.name, messageId: result.id, mocked: !!result.mock };
}

interface RecoveryViewModel {
  firstName: string | null;
  items: LeadCartItem[];
  subtotal: string;
  bagUrl: string;
  brand: { displayName: string; email: string; website: string };
}

function renderRecoveryHtml(vm: RecoveryViewModel): string {
  const rows = vm.items.map((i) => `
    <tr>
      <td style="padding:12px 0;border-bottom:1px solid #eadcd3;font-size:14px;color:#2c2622;">
        ${escape(i.name ?? "")}${(i.qty ?? 0) > 1 ? ` <span style="color:#89766a;">× ${i.qty}</span>` : ""}
      </td>
      <td style="padding:12px 0;border-bottom:1px solid #eadcd3;font-size:14px;color:#2c2622;text-align:right;white-space:nowrap;">
        ${escape(formatINR((i.unit ?? 0) * (i.qty ?? 0)))}
      </td>
    </tr>`).join("");

  return `<!doctype html>
<html>
<body style="margin:0;padding:0;background:#f6ece5;font-family:Georgia,'Times New Roman',serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f6ece5;padding:32px 12px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid #e3cfc3;padding:40px 36px;">
        <tr><td>
          <p style="margin:0;font-size:11px;letter-spacing:0.22em;color:#a3405a;text-transform:uppercase;">We saved your bag</p>
          <h1 style="margin:12px 0 16px;font-size:30px;font-weight:300;color:#2c2622;line-height:1.1;">
            ${vm.firstName ? `${escape(vm.firstName)}, ` : ""}something caught your eye.
          </h1>
          <p style="margin:0 0 24px;font-size:14px;color:#5a4e46;line-height:1.6;">
            Each piece is one-of-one. We&rsquo;ve held yours — but not for long. Finish where you left off:
          </p>

          ${rows ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 20px;">
            ${rows}
            <tr>
              <td style="padding:14px 0 0;font-size:15px;color:#2c2622;font-weight:500;">Bag subtotal</td>
              <td style="padding:14px 0 0;font-size:15px;color:#2c2622;font-weight:500;text-align:right;">${escape(vm.subtotal)}</td>
            </tr>
          </table>` : ""}

          <p style="margin:0 0 20px;">
            <a href="${escape(vm.bagUrl)}" style="display:inline-block;background:#a3405a;color:#ffffff;padding:14px 28px;font-size:12px;letter-spacing:0.22em;text-transform:uppercase;text-decoration:none;">
              Finish checkout →
            </a>
          </p>

          <p style="margin:24px 0 0;font-size:13px;color:#89766a;line-height:1.6;">
            Need a hand? Reply to this email or write to <a href="mailto:${escape(vm.brand.email)}" style="color:#a3405a;text-decoration:underline;">${escape(vm.brand.email)}</a>.
          </p>
          <p style="margin:20px 0 0;font-size:11px;color:#b9a99b;letter-spacing:0.14em;text-transform:uppercase;">${escape(vm.brand.displayName)} · ${escape(vm.brand.website)}</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

function escape(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
