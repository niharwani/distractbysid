import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import type { Db } from "../db/client";
import { orders, orderEvents } from "../db/schema";
import { getSettings } from "../settings/queries";
import { formatINR } from "../orders/format";
import { getEmailProvider } from "./index";

// Pulls the current request's protocol + host so admin links in emails
// point at the live site (works for both workers.dev and custom domains).
// Caller can override via `siteBaseUrl`.
async function resolveSiteBaseUrl(explicit?: string): Promise<string> {
  if (explicit) return explicit;
  try {
    const h = await headers();
    const host = h.get("host");
    const proto = h.get("x-forwarded-proto") ?? "https";
    if (host) return `${proto}://${host}`;
  } catch {
    // headers() unavailable outside request scope — fall through.
  }
  return "https://distract.distract.workers.dev";
}

// Idempotent-ish order-paid email. Called from:
//   - /api/payment/razorpay/verify  (customer payment captured)
//   - orders.changeOrderStatus(id, "paid")  (admin status dropdown)
//   - orders.markOrderPaid(id)  (admin manual mark-paid)
//
// Writes a timeline event either way (sent / failed / mocked) so admins can
// see what happened without hunting through logs.
export async function sendOrderPaidEmail(db: Db, orderId: number): Promise<void> {
  const order = await db.query.orders.findFirst({
    where: eq(orders.id, orderId),
    with:  { items: true },
  });
  if (!order || !order.customerEmail) return;

  // Idempotent: skip if we've already sent (and logged) a confirmation.
  const events = await db.query.orderEvents.findMany({ where: eq(orderEvents.orderId, orderId) });
  if (events.some((e) => e.kind === "email" && e.message.startsWith("Order confirmation sent"))) {
    return;
  }

  const settings = await getSettings(db);
  const provider = await getEmailProvider();

  const items = (order.items ?? []).map((it) => ({
    name: it.nameSnapshot,
    qty:  it.qty,
    line: formatINR(it.subtotalPaise),
  }));

  const html  = renderOrderPaidHtml({
    orderNumber:   order.number,
    customerName:  order.customerName,
    items,
    subtotal:      formatINR(order.subtotalPaise),
    shipping:      order.shippingPaise > 0 ? formatINR(order.shippingPaise) : "free",
    discount:      order.discountPaise > 0 ? formatINR(order.discountPaise) : null,
    total:         formatINR(order.totalPaise),
    ship:          {
      line1:   order.shipLine1,
      line2:   order.shipLine2 ?? "",
      city:    order.shipCity,
      state:   order.shipState ?? "",
      pincode: order.shipPincode,
      country: order.shipCountry,
    },
    brand: {
      displayName: settings.company_display_name,
      email:       settings.company_email,
      website:     settings.company_website,
    },
  });

  try {
    const result = await provider.send({
      from:    settings.email_from,
      to:      order.customerEmail,
      subject: `Order ${order.number} — confirmed ✿`,
      html,
      text:    `Order ${order.number} confirmed. Total ${formatINR(order.totalPaise)}. We'll dispatch in 7–10 days.`,
    });

    await db.insert(orderEvents).values({
      orderId,
      kind:      "email",
      message:   `Order confirmation sent to ${order.customerEmail} via ${provider.name}${result.mock ? " (logged only — no RESEND_API_KEY)" : ""} [${result.id}]`,
      createdBy: "system",
    });
  } catch (err) {
    await db.insert(orderEvents).values({
      orderId,
      kind:      "email",
      message:   `Order confirmation FAILED: ${err instanceof Error ? err.message : String(err)}`,
      createdBy: "system",
    });
  }
}

interface OrderPaidViewModel {
  orderNumber: string;
  customerName: string;
  items: { name: string; qty: number; line: string }[];
  subtotal: string;
  shipping: string;
  discount: string | null;
  total: string;
  ship: { line1: string; line2: string; city: string; state: string; pincode: string; country: string };
  brand: { displayName: string; email: string; website: string };
}

function renderOrderPaidHtml(vm: OrderPaidViewModel): string {
  const rows = vm.items.map((i) => `
    <tr>
      <td style="padding:12px 0;border-bottom:1px solid #eadcd3;font-size:14px;color:#2c2622;">${escape(i.name)}${i.qty > 1 ? ` <span style="color:#89766a;">× ${i.qty}</span>` : ""}</td>
      <td style="padding:12px 0;border-bottom:1px solid #eadcd3;font-size:14px;color:#2c2622;text-align:right;white-space:nowrap;">${escape(i.line)}</td>
    </tr>`).join("");

  const addrLines = [vm.ship.line1, vm.ship.line2, `${vm.ship.city}${vm.ship.state ? ", " + vm.ship.state : ""} ${vm.ship.pincode}`, vm.ship.country]
    .filter((s) => s && s.trim())
    .map((s) => escape(s))
    .join("<br/>");

  return `<!doctype html>
<html>
<body style="margin:0;padding:0;background:#f6ece5;font-family:Georgia,'Times New Roman',serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f6ece5;padding:32px 12px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid #e3cfc3;padding:40px 36px;">
        <tr><td>
          <p style="margin:0;font-size:11px;letter-spacing:0.22em;color:#a3405a;text-transform:uppercase;">Order ${escape(vm.orderNumber)}</p>
          <h1 style="margin:12px 0 4px;font-size:30px;font-weight:300;color:#2c2622;line-height:1.1;">
            Thank you, ${escape(vm.customerName.split(" ")[0] || vm.customerName)} —
          </h1>
          <p style="margin:0 0 24px;font-size:18px;color:#5a4e46;font-style:italic;">it&rsquo;s yours.</p>

          <p style="margin:0 0 24px;font-size:14px;color:#5a4e46;line-height:1.6;">
            We&rsquo;ve received your payment. Your pieces will be hand-wrapped and dispatched within 7–10 days.
            We&rsquo;ll send tracking as soon as it&rsquo;s on its way.
          </p>

          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:16px 0 0;">
            ${rows}
            <tr>
              <td style="padding:14px 0 6px;font-size:13px;color:#89766a;">Subtotal</td>
              <td style="padding:14px 0 6px;font-size:13px;color:#2c2622;text-align:right;">${escape(vm.subtotal)}</td>
            </tr>
            ${vm.discount ? `<tr>
              <td style="padding:0 0 6px;font-size:13px;color:#4a6b4a;">Discount</td>
              <td style="padding:0 0 6px;font-size:13px;color:#4a6b4a;text-align:right;">− ${escape(vm.discount)}</td>
            </tr>` : ""}
            <tr>
              <td style="padding:0 0 12px;font-size:13px;color:#89766a;">Shipping</td>
              <td style="padding:0 0 12px;font-size:13px;color:#2c2622;text-align:right;">${escape(vm.shipping)}</td>
            </tr>
            <tr>
              <td style="padding:14px 0 0;border-top:1px solid #d2bba9;font-size:16px;color:#2c2622;font-weight:500;">Total</td>
              <td style="padding:14px 0 0;border-top:1px solid #d2bba9;font-size:16px;color:#2c2622;font-weight:500;text-align:right;">${escape(vm.total)}</td>
            </tr>
          </table>

          <p style="margin:28px 0 8px;font-size:11px;letter-spacing:0.18em;color:#89766a;text-transform:uppercase;">Ship to</p>
          <p style="margin:0;font-size:14px;color:#2c2622;line-height:1.5;">${addrLines}</p>

          <p style="margin:36px 0 0;font-size:13px;color:#89766a;line-height:1.6;">
            Questions? Reply to this email or write to <a href="mailto:${escape(vm.brand.email)}" style="color:#a3405a;text-decoration:underline;">${escape(vm.brand.email)}</a>.
          </p>
          <p style="margin:24px 0 0;font-size:11px;color:#b9a99b;letter-spacing:0.14em;text-transform:uppercase;">${escape(vm.brand.displayName)} · ${escape(vm.brand.website)}</p>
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

// ─── Admin notification ────────────────────────────────────────────

// Sent to settings.company_email on every first paid transition. Separate
// template, separate idempotency marker — so the customer confirmation and
// the admin notice are independent (one failing doesn't block the other).
export async function sendAdminOrderPaidNotice(db: Db, orderId: number, siteBaseUrl?: string): Promise<void> {
  const order = await db.query.orders.findFirst({
    where: eq(orders.id, orderId),
    with:  { items: true },
  });
  if (!order) return;

  const settings = await getSettings(db);
  const adminEmail = settings.company_email?.trim();
  if (!adminEmail || adminEmail.includes("UPDATE-ME")) {
    await db.insert(orderEvents).values({
      orderId,
      kind:      "email",
      message:   `Admin notice skipped: company_email not configured (${adminEmail || "blank"})`,
      createdBy: "system",
    });
    return;
  }

  // Idempotent per order.
  const events = await db.query.orderEvents.findMany({ where: eq(orderEvents.orderId, orderId) });
  if (events.some((e) => e.kind === "email" && e.message.startsWith("Admin notice sent"))) {
    return;
  }

  const provider = await getEmailProvider();

  const items = (order.items ?? []).map((it) => {
    const variant = [it.colourSnapshot, it.sizeSnapshot].filter(Boolean).join(" / ");
    return {
      name: it.nameSnapshot + (variant ? ` (${variant})` : ""),
      qty:  it.qty,
      line: formatINR(it.subtotalPaise),
    };
  });

  const base = await resolveSiteBaseUrl(siteBaseUrl);
  const adminLink = `${base.replace(/\/$/, "")}/admin/orders/${order.id}`;

  const html = renderAdminNoticeHtml({
    orderNumber:   order.number,
    customerName:  order.customerName,
    customerEmail: order.customerEmail,
    customerPhone: order.customerPhone ?? "",
    items,
    subtotal:      formatINR(order.subtotalPaise),
    shipping:      order.shippingPaise > 0 ? formatINR(order.shippingPaise) : "free",
    discount:      order.discountPaise > 0 ? formatINR(order.discountPaise) : null,
    total:         formatINR(order.totalPaise),
    paymentRef:    order.paymentRef ?? "",
    ship:          {
      line1:   order.shipLine1,
      line2:   order.shipLine2 ?? "",
      city:    order.shipCity,
      state:   order.shipState ?? "",
      pincode: order.shipPincode,
      country: order.shipCountry,
    },
    adminLink,
  });

  try {
    const result = await provider.send({
      from:    settings.email_from,
      to:      adminEmail,
      replyTo: order.customerEmail,
      subject: `New paid order ${order.number} — ${formatINR(order.totalPaise)}`,
      html,
      text:    `New paid order ${order.number}. ${order.customerName} · ${order.customerEmail}. Total ${formatINR(order.totalPaise)}. ${adminLink}`,
    });

    await db.insert(orderEvents).values({
      orderId,
      kind:      "email",
      message:   `Admin notice sent to ${adminEmail} via ${provider.name}${result.mock ? " (logged only)" : ""} [${result.id}]`,
      createdBy: "system",
    });
  } catch (err) {
    await db.insert(orderEvents).values({
      orderId,
      kind:      "email",
      message:   `Admin notice FAILED: ${err instanceof Error ? err.message : String(err)}`,
      createdBy: "system",
    });
  }
}

interface AdminNoticeViewModel {
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  items: { name: string; qty: number; line: string }[];
  subtotal: string;
  shipping: string;
  discount: string | null;
  total: string;
  paymentRef: string;
  ship: { line1: string; line2: string; city: string; state: string; pincode: string; country: string };
  adminLink: string;
}

function renderAdminNoticeHtml(vm: AdminNoticeViewModel): string {
  const rows = vm.items.map((i) => `
    <tr>
      <td style="padding:10px 0;border-bottom:1px solid #e5e7eb;font-size:14px;color:#111;">${escape(i.name)}${i.qty > 1 ? ` <span style="color:#6b7280;">× ${i.qty}</span>` : ""}</td>
      <td style="padding:10px 0;border-bottom:1px solid #e5e7eb;font-size:14px;color:#111;text-align:right;white-space:nowrap;">${escape(i.line)}</td>
    </tr>`).join("");

  const addrLines = [vm.ship.line1, vm.ship.line2, `${vm.ship.city}${vm.ship.state ? ", " + vm.ship.state : ""} ${vm.ship.pincode}`, vm.ship.country]
    .filter((s) => s && s.trim())
    .map((s) => escape(s))
    .join("<br/>");

  return `<!doctype html>
<html>
<body style="margin:0;padding:0;background:#f7f7f7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:24px 12px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:620px;background:#ffffff;border:1px solid #e5e7eb;padding:32px;">
        <tr><td>
          <p style="margin:0;font-size:11px;letter-spacing:0.18em;color:#a3405a;text-transform:uppercase;">New paid order</p>
          <h1 style="margin:8px 0 4px;font-size:26px;font-weight:600;color:#111;">
            ${escape(vm.orderNumber)} · <span style="color:#111;">${escape(vm.total)}</span>
          </h1>
          <p style="margin:0 0 20px;font-size:13px;color:#6b7280;">Payment ref: ${escape(vm.paymentRef || "—")}</p>

          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 20px;background:#fafafa;border:1px solid #e5e7eb;">
            <tr>
              <td style="padding:14px 16px;font-size:13px;color:#111;vertical-align:top;">
                <strong style="display:block;color:#6b7280;font-size:11px;letter-spacing:0.08em;text-transform:uppercase;">Customer</strong>
                ${escape(vm.customerName)}<br/>
                <a href="mailto:${escape(vm.customerEmail)}" style="color:#a3405a;">${escape(vm.customerEmail)}</a><br/>
                ${vm.customerPhone ? escape(vm.customerPhone) : ""}
              </td>
              <td style="padding:14px 16px;font-size:13px;color:#111;vertical-align:top;border-left:1px solid #e5e7eb;">
                <strong style="display:block;color:#6b7280;font-size:11px;letter-spacing:0.08em;text-transform:uppercase;">Ship to</strong>
                ${addrLines}
              </td>
            </tr>
          </table>

          <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
            ${rows}
            <tr>
              <td style="padding:12px 0 4px;font-size:13px;color:#6b7280;">Subtotal</td>
              <td style="padding:12px 0 4px;font-size:13px;color:#111;text-align:right;">${escape(vm.subtotal)}</td>
            </tr>
            ${vm.discount ? `<tr>
              <td style="padding:0 0 4px;font-size:13px;color:#4a6b4a;">Discount</td>
              <td style="padding:0 0 4px;font-size:13px;color:#4a6b4a;text-align:right;">− ${escape(vm.discount)}</td>
            </tr>` : ""}
            <tr>
              <td style="padding:0 0 10px;font-size:13px;color:#6b7280;">Shipping</td>
              <td style="padding:0 0 10px;font-size:13px;color:#111;text-align:right;">${escape(vm.shipping)}</td>
            </tr>
            <tr>
              <td style="padding:12px 0 0;border-top:1px solid #d1d5db;font-size:15px;color:#111;font-weight:600;">Total</td>
              <td style="padding:12px 0 0;border-top:1px solid #d1d5db;font-size:15px;color:#111;font-weight:600;text-align:right;">${escape(vm.total)}</td>
            </tr>
          </table>

          <p style="margin:28px 0 0;">
            <a href="${escape(vm.adminLink)}" style="display:inline-block;background:#a3405a;color:#ffffff;padding:10px 20px;font-size:13px;text-decoration:none;border-radius:4px;">
              Open order in admin →
            </a>
          </p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}
