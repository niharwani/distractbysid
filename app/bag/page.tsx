// Cart + checkout are both rendered here, state is the ?step= URL param.
// /bag           → cart contents + "CHECKOUT" button
// /bag?step=details → cart contents + address form + "PLACE ORDER" button
export const dynamic = "force-dynamic";

import Link from "next/link";
import { redirect } from "next/navigation";
import { AnnouncementBar } from "@/components/announcement-bar";
import { BagItemControls } from "./_components/item-controls";
import { PlaceOrderForm } from "./_components/place-order";
import { DiscountCodeForm } from "./_components/discount-form";
import { getDb } from "@/lib/db/client";
import { readCart, readDiscountCode } from "@/lib/cart/cookie";
import { resolveCart } from "@/lib/cart/resolve";

export default async function BagPage({ searchParams }: { searchParams: Promise<{ step?: string }> }) {
  const sp = await searchParams;
  const step: "bag" | "details" = sp.step === "details" ? "details" : "bag";

  const db = await getDb();
  const cart = await readCart();
  const codeInput = await readDiscountCode();
  const resolved = await resolveCart(db, cart, { codeInput });

  // No available items → bounce back to shop.
  if (step === "details" && resolved.items.filter((i) => i.isAvailable).length === 0) {
    redirect("/bag");
  }

  const stepColor = (s: "bag" | "details" | "done"): string => (s === step ? "var(--rose)" : "var(--ink-muted)");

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
        {/* Step indicator */}
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 16, fontSize: 11, letterSpacing: "0.22em", marginBottom: 48 }}>
          <span style={{ color: stepColor("bag") }}>1 · BAG</span>
          <span style={{ color: "var(--border-strong)" }}>—</span>
          <span style={{ color: stepColor("details") }}>2 · DETAILS</span>
          <span style={{ color: "var(--border-strong)" }}>—</span>
          <span style={{ color: "var(--ink-muted)" }}>3 · DONE</span>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 56, alignItems: "flex-start" }}>
          <div style={{ flex: "999 1 520px", minWidth: 0 }}>
            {step === "bag" ? (
              <>
                <h1 className="display" style={{ fontWeight: 300, fontSize: 60, lineHeight: "64px", margin: "0 0 32px" }}>
                  your bag
                </h1>
                {resolved.items.map((it) => (
                  <div
                    key={`${it.productId}-${it.variantId ?? "base"}`}
                    style={{
                      display: "flex",
                      gap: 24,
                      alignItems: "center",
                      padding: "24px 0",
                      borderTop: "1px solid var(--hairline)",
                      opacity: it.isAvailable ? 1 : 0.55,
                    }}
                  >
                    <div style={{ background: "var(--surface-blush)", padding: 8, flex: "none" }}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={it.img} alt={it.name} style={{ width: 104, height: 128, objectFit: "cover", display: "block" }} />
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div className="display" style={{ fontSize: 26, lineHeight: "30px" }}>{it.name}</div>
                      <div style={{ fontSize: 14, color: "var(--ink-muted)", marginTop: 4 }}>
                        {it.category}{it.kind ? ` · ${it.kind}` : ""}
                        {it.colour || it.size ? ` · ${[it.colour, it.size].filter(Boolean).join(" / ")}` : ""} ·{" "}
                        <span className="hand" style={{ fontSize: 20, color: it.isAvailable ? "var(--moss)" : "var(--sold)" }}>
                          {it.isAvailable ? "one of one" : it.reason ?? "unavailable"}
                        </span>
                      </div>
                      <BagItemControls productId={it.productId} qty={it.qty} variantId={it.variantId} />
                    </div>
                    <div style={{ fontSize: 16, letterSpacing: "0.04em" }}>{it.subtotalLabel}</div>
                  </div>
                ))}
                {resolved.items.length === 0 && (
                  <p style={{ fontSize: 16, color: "var(--ink-muted)", padding: "24px 0", borderTop: "1px solid var(--hairline)" }}>
                    Your bag is empty. <Link href="/shop">Wander the drawer</Link>.
                  </p>
                )}
              </>
            ) : (
              <>
                <h1 className="display" style={{ fontWeight: 300, fontSize: 60, lineHeight: "64px", margin: "0 0 32px" }}>
                  where should it go?
                </h1>
                <PlaceOrderForm />
                <p style={{ fontSize: 14, lineHeight: "22px", color: "var(--ink-muted)", margin: "24px 0 0" }}>
                  Payment: we&apos;ll be in touch to confirm. {/* 5b will replace this with a gateway redirect */}
                </p>
                <Link
                  href="/bag"
                  style={{
                    marginTop: 12,
                    display: "inline-block",
                    fontSize: 11,
                    letterSpacing: "0.18em",
                    color: "var(--rose)",
                    textDecoration: "underline",
                  }}
                >
                  ← BACK TO BAG
                </Link>
              </>
            )}
          </div>

          <aside
            style={{
              flex: "1 1 320px",
              minWidth: 0,
              background: "var(--surface-blush)",
              padding: 32,
              display: "flex",
              flexDirection: "column",
              gap: 16,
              boxShadow: "var(--shadow-paper)",
            }}
          >
            <div className="display" style={{ fontSize: 32 }}>summary</div>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 15 }}>
              <span style={{ color: "var(--ink-muted)" }}>{resolved.count} piece{resolved.count === 1 ? "" : "s"}</span>
              <span>{resolved.subtotalLabel}</span>
            </div>

            {resolved.appliedDiscounts.length > 0 && resolved.appliedDiscounts.map((d) => (
              <div key={d.discountId} style={{ display: "flex", justifyContent: "space-between", fontSize: 14, color: "var(--moss)" }}>
                <span>{d.code ? `${d.code} · ${d.name}` : d.name}</span>
                <span>{d.freeShipping && d.amountPaise === 0 ? "free shipping" : `−${new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(d.amountPaise / 100)}`}</span>
              </div>
            ))}

            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 15 }}>
              <span style={{ color: "var(--ink-muted)" }}>Shipping</span>
              <span>
                {resolved.freeShipping ? (
                  <><span style={{ textDecoration: "line-through", color: "var(--ink-muted)", marginRight: 6 }}>₹ 200</span><span style={{ color: "var(--moss)" }}>free</span></>
                ) : (
                  resolved.shippingLabel
                )}
              </span>
            </div>

            <DiscountCodeForm
              appliedCode={codeInput}
              hasApplied={resolved.appliedDiscounts.some((a) => a.code !== null)}
              rejectedMessage={resolved.rejectedDiscounts.find((r) => r.code === codeInput)?.message ?? null}
            />
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                fontSize: 18,
                fontWeight: 500,
                borderTop: "1px solid #d8bdb4",
                paddingTop: 16,
              }}
            >
              <span>Total</span>
              <span>{resolved.totalLabel}</span>
            </div>
            {step === "bag" ? (
              <Link
                href={resolved.count > 0 ? "/bag?step=details" : "/bag"}
                className={`btn btn-primary btn-block ${resolved.count === 0 ? "disabled" : ""}`}
                aria-disabled={resolved.count === 0}
                style={{ marginTop: 8, textAlign: "center", opacity: resolved.count === 0 ? 0.55 : 1, pointerEvents: resolved.count === 0 ? "none" : undefined }}
              >
                CHECKOUT
              </Link>
            ) : (
              <button type="submit" form="place-order-form" className="btn btn-primary btn-block" style={{ marginTop: 8 }}>
                PLACE ORDER
              </button>
            )}
            <p className="hand" style={{ fontSize: 21, lineHeight: "24px", color: "var(--moss)", margin: 0, textAlign: "center" }}>
              dispatch in 7–10 days ~ no urgent orders
            </p>
          </aside>
        </div>
      </main>
    </>
  );
}
