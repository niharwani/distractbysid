"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

// Types for the Razorpay Standard Checkout global injected by checkout.js
interface RazorpayOptions {
  key:       string;
  amount:    number;
  currency:  string;
  order_id:  string;
  name:      string;
  description?: string;
  prefill?:  { name?: string; email?: string; contact?: string };
  theme?:    { color?: string };
  handler:   (res: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) => void;
  modal?:    { ondismiss?: () => void };
}
interface RazorpayInstance {
  open(): void;
  on(event: "payment.failed", cb: (res: { error: { description?: string; reason?: string } }) => void): void;
}
declare global {
  interface Window {
    Razorpay?: new (opts: RazorpayOptions) => RazorpayInstance;
  }
}

interface Props {
  keyId:        string;
  razorpayOrderId: string;
  amountPaise:  number;
  currency:     string;
  orderNumber:  string;
  customerName: string;
  customerEmail:string;
  customerPhone:string | null;
  storeName:    string;
  themeColor:   string;
  autoOpen?:    boolean;
}

export function RazorpayCheckout(props: Props) {
  const router = useRouter();
  const [scriptReady, setScriptReady] = useState(false);
  const [status, setStatus] = useState<"idle" | "opening" | "verifying" | "error">("idle");
  const [err, setErr] = useState<string | null>(null);
  const autoOpened = useRef(false);

  // Inject checkout.js once.
  useEffect(() => {
    if (window.Razorpay) { setScriptReady(true); return; }
    const existing = document.querySelector<HTMLScriptElement>('script[src="https://checkout.razorpay.com/v1/checkout.js"]');
    if (existing) {
      existing.addEventListener("load", () => setScriptReady(true), { once: true });
      return;
    }
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.async = true;
    s.onload = () => setScriptReady(true);
    s.onerror = () => { setStatus("error"); setErr("Could not load the payment script. Check your network and retry."); };
    document.body.appendChild(s);
  }, []);

  function openCheckout() {
    if (!window.Razorpay) {
      setStatus("error");
      setErr("Payment script not ready yet. Retry in a moment.");
      return;
    }
    setStatus("opening");
    setErr(null);

    const rzp = new window.Razorpay({
      key:       props.keyId,
      amount:    props.amountPaise,
      currency:  props.currency,
      order_id:  props.razorpayOrderId,
      name:      props.storeName,
      description: `Order ${props.orderNumber}`,
      prefill: {
        name:    props.customerName,
        email:   props.customerEmail,
        contact: props.customerPhone ?? undefined,
      },
      theme: { color: props.themeColor },
      modal: {
        ondismiss: () => {
          setStatus("idle");
        },
      },
      handler: async (res) => {
        setStatus("verifying");
        try {
          const verifyRes = await fetch("/api/payment/razorpay/verify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ...res, order_number: props.orderNumber }),
          });
          const data = await verifyRes.json().catch(() => ({}));
          if (!verifyRes.ok) {
            throw new Error(data.error || "Verification failed");
          }
          router.refresh();
        } catch (e) {
          setStatus("error");
          setErr(e instanceof Error ? e.message : "Verification failed");
        }
      },
    });

    rzp.on("payment.failed", (res) => {
      setStatus("error");
      setErr(res.error?.description || res.error?.reason || "Payment failed");
    });

    rzp.open();
  }

  // Auto-open once the script is ready (first visit only).
  useEffect(() => {
    if (props.autoOpen && scriptReady && !autoOpened.current && status === "idle") {
      autoOpened.current = true;
      openCheckout();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scriptReady]);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12, alignItems: "center", marginTop: 8 }}>
      <button
        type="button"
        onClick={openCheckout}
        disabled={!scriptReady || status === "opening" || status === "verifying"}
        className="btn btn-moss"
        style={{ minWidth: 220 }}
      >
        {status === "verifying" ? "Verifying…" : status === "opening" ? "Opening…" : "PAY NOW"}
      </button>
      {err && (
        <p style={{ color: "var(--rose)", fontSize: 13, margin: 0, maxWidth: 360, textAlign: "center" }}>
          {err}
        </p>
      )}
    </div>
  );
}
