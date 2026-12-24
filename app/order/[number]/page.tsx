export const dynamic = "force-dynamic";

import Link from "next/link";
import { notFound } from "next/navigation";
import { AnnouncementBar } from "@/components/announcement-bar";
import { Peony } from "@/components/ornaments";
import { getDb } from "@/lib/db/client";
import { getOrderByNumber } from "@/lib/orders/queries";
import { formatINR } from "@/lib/orders/format";
import { getSettings } from "@/lib/settings/queries";
import { RazorpayCheckout } from "./_components/razorpay-checkout";

export default async function OrderConfirmationPage({
  params,
  searchParams,
}: {
  params: Promise<{ number: string }>;
  searchParams: Promise<{ pay?: string }>;
}) {
  const { number } = await params;
  const sp = await searchParams;
  const db = await getDb();
  const order = await getOrderByNumber(db, number);
  if (!order) notFound();

  const needsPayment =
    order.status === "pending_payment" &&
    order.paymentProvider === "razorpay" &&
    !!order.paymentRef;
  const settings = needsPayment ? await getSettings(db) : null;
  const rzpKeyId = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID ?? "";

  return (
    <>
      <AnnouncementBar />
      <header className="site-header">
        <nav className="site-nav">
          <Link href="/shop" className="label" style={{ flex: "1 1 200px", color: "var(--ink)" }}>
            ← KEEP BROWSING
          </Link>
          <Link href="/" className="wordmark" aria-label="distrac.t — home">
            distrac<span className="dot">.</span>t
          </Link>
          <span style={{ flex: "1 1 200px" }} />
        </nav>
        <div className="hairline" aria-hidden="true" />
      </header>

      <main style={{ maxWidth: 1120, margin: "0 auto", padding: "48px 32px 96px" }}>
        {/* Step indicator — done step highlighted */}
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 16, fontSize: 11, letterSpacing: "0.22em", marginBottom: 48 }}>
          <span style={{ color: "var(--ink-muted)" }}>1 · BAG</span>
          <span style={{ color: "var(--border-strong)" }}>—</span>
          <span style={{ color: "var(--ink-muted)" }}>2 · DETAILS</span>
          <span style={{ color: "var(--border-strong)" }}>—</span>
          <span style={{ color: "var(--rose)" }}>3 · DONE</span>
        </div>

        <div
          style={{
            background: "var(--surface-pistachio)",
            padding: "72px 48px",
            textAlign: "center",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 16,
            border: "1.5px solid var(--sketch)",
            outline: "1px solid var(--surface-pistachio)",
            outlineOffset: 8,
          }}
        >
          <Peony />
          <p className="label-sm" style={{ color: "var(--moss)", margin: 0 }}>ORDER #{order.number}</p>
          <h1 className="display" style={{ fontWeight: 300, fontSize: 60, lineHeight: "64px", margin: 0 }}>
            {needsPayment ? (
              <>one last step — <em style={{ color: "var(--rose)" }}>pay</em>.</>
            ) : (
              <>thank you — it&apos;s <em style={{ color: "var(--rose)" }}>yours</em>.</>
            )}
          </h1>
          <p style={{ color: "var(--ink-muted)", fontSize: 16, lineHeight: "27px", margin: 0, maxWidth: 520 }}>
            {needsPayment ? (
              <>Your pieces are reserved. Complete payment to lock them in — we&apos;ll email <strong>{order.customerEmail}</strong> with a receipt.</>
            ) : (
              <>We&apos;ve got your order. We&apos;ll email <strong>{order.customerEmail}</strong> with confirmation, then wrap your treasures by hand and dispatch within 7–10 days.</>
            )}
          </p>

          <div style={{ display: "flex", justifyContent: "space-between", width: "100%", maxWidth: 480, padding: "16px 0", borderTop: "1px solid #c7bfaf", marginTop: 16, fontSize: 15 }}>
            <span style={{ color: "var(--ink-muted)" }}>Total</span>
            <span style={{ fontWeight: 500 }}>{formatINR(order.totalPaise)}</span>
          </div>

          {needsPayment ? (
            rzpKeyId ? (
              <RazorpayCheckout
                keyId={rzpKeyId}
                razorpayOrderId={order.paymentRef!}
                amountPaise={order.totalPaise}
                currency="INR"
                orderNumber={order.number}
                customerName={order.customerName}
                customerEmail={order.customerEmail}
                customerPhone={order.customerPhone}
                storeName={settings?.company_display_name || "distrac.t"}
                themeColor="#a3405a"
                autoOpen={sp.pay === "1"}
              />
            ) : (
              <p style={{ color: "var(--rose)", fontSize: 13, margin: 0 }}>
                Payment key missing — contact support.
              </p>
            )
          ) : (
            <Link href="/" className="btn btn-moss" style={{ marginTop: 16 }}>
              BACK TO THE GARDEN
            </Link>
          )}
        </div>
      </main>
    </>
  );
}
