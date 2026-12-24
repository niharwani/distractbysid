import { eq } from "drizzle-orm";
import type { Db } from "../db/client";
import { orders, orderEvents } from "../db/schema";
import { getSettings } from "../settings/queries";
import { formatINR } from "../orders/format";
import { getEmailProvider } from "./index";

// Idempotent-ish "your order has shipped" email. Called from the admin UI
// after the AWB / courier / tracking URL are filled in. Writes a timeline
// event either way so admins can see what happened without hunting logs.
export async function sendOrderShippedEmail(db: Db, orderId: number): Promise<void> {
  const order = await db.query.orders.findFirst({
    where: eq(orders.id, orderId),
    with:  { items: true },
  });
  if (!order || !order.customerEmail) return;

  const events = await db.query.orderEvents.findMany({ where: eq(orderEvents.orderId, orderId) });
  if (events.some((e) => e.kind === "email" && e.message.startsWith("Shipping notification sent"))) {
    return;
  }

  const settings = await getSettings(db);
  const provider = await getEmailProvider();

  const items = (order.items ?? []).map((it) => {
    const variant = [it.colourSnapshot, it.sizeSnapshot].filter(Boolean).join(" / ");
    return {
      name: it.nameSnapshot + (variant ? ` (${variant})` : ""),
      qty:  it.qty,
      line: formatINR(it.subtotalPaise),
    };
  });

  const ship = {
    line1:   order.shipLine1,
    line2:   order.shipLine2 ?? "",
    city:    order.shipCity,
    state:   order.shipState ?? "",
    pincode: order.shipPincode,
    country: order.shipCountry,
  };

  const html = renderShippedHtml({
    orderNumber:  order.number,
    firstName:    order.customerName.split(" ")[0] || order.customerName,
    courier:      order.trackingCourier ?? "",
    awb:          order.trackingNumber ?? "",
    trackingUrl:  order.trackingUrl ?? "",
    items,
    subtotal:     formatINR(order.subtotalPaise),
    shipping:     order.shippingPaise > 0 ? formatINR(order.shippingPaise) : "free",
    discount:     order.discountPaise > 0 ? formatINR(order.discountPaise) : null,
    total:        formatINR(order.totalPaise),
    ship,
    brand: {
      displayName: settings.company_display_name,
      email:       settings.company_email,
      website:     settings.company_website,
    },
  });

  const textLines = [
    `Your order ${order.number} is on its way.`,
    order.trackingCourier ? `Courier: ${order.trackingCourier}` : "",
    order.trackingNumber  ? `AWB: ${order.trackingNumber}`      : "",
    order.trackingUrl     ? `Track: ${order.trackingUrl}`       : "",
  ].filter(Boolean);

  try {
    const result = await provider.send({
      from:    settings.email_from,
      to:      order.customerEmail,
      replyTo: settings.company_email,
      subject: `Order ${order.number} — on its way ✿`,
      html,
      text:    textLines.join("\n"),
    });

    await db.insert(orderEvents).values({
      orderId,
      kind:      "email",
      message:   `Shipping notification sent to ${order.customerEmail} via ${provider.name}${result.mock ? " (logged only — no RESEND_API_KEY)" : ""} [${result.id}]`,
      createdBy: "system",
    });
  } catch (err) {
    await db.insert(orderEvents).values({
      orderId,
      kind:      "email",
      message:   `Shipping notification FAILED: ${err instanceof Error ? err.message : String(err)}`,
      createdBy: "system",
    });
  }
}

interface ShippedViewModel {
  orderNumber: string;
  firstName: string;
  courier: string;
  awb: string;
  trackingUrl: string;
  items: { name: string; qty: number; line: string }[];
  subtotal: string;
  shipping: string;
  discount: string | null;
  total: string;
  ship: { line1: string; line2: string; city: string; state: string; pincode: string; country: string };
  brand: { displayName: string; email: string; website: string };
}

function renderShippedHtml(vm: ShippedViewModel): string {
  const detailRow = (label: string, value: string) =>
    value ? `
      <tr>
        <td style="padding:10px 0;font-size:11px;letter-spacing:0.14em;color:#89766a;text-transform:uppercase;width:120px;">${escape(label)}</td>
        <td style="padding:10px 0;font-size:14px;color:#2c2622;">${escape(value)}</td>
      </tr>` : "";

  const trackButton = vm.trackingUrl ? `
    <p style="margin:24px 0 0;">
      <a href="${escape(vm.trackingUrl)}" style="display:inline-block;background:#a3405a;color:#ffffff;padding:14px 28px;font-size:12px;letter-spacing:0.22em;text-transform:uppercase;text-decoration:none;">
        Track your parcel →
      </a>
    </p>` : "";

  const itemRows = vm.items.map((i) => `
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
            ${escape(vm.firstName)}, your pieces are
          </h1>
          <p style="margin:0 0 24px;font-size:18px;color:#5a4e46;font-style:italic;">on their way.</p>

          <p style="margin:0 0 24px;font-size:14px;color:#5a4e46;line-height:1.6;">
            Hand-wrapped and handed off to the courier. Here are the details so you can follow along:
          </p>

          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 4px;">
            ${detailRow("Courier", vm.courier)}
            ${detailRow("AWB",     vm.awb)}
          </table>

          ${trackButton}

          <p style="margin:36px 0 10px;font-size:11px;letter-spacing:0.18em;color:#89766a;text-transform:uppercase;">In this parcel</p>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
            ${itemRows}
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

          <p style="margin:28px 0 8px;font-size:11px;letter-spacing:0.18em;color:#89766a;text-transform:uppercase;">Shipping to</p>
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
