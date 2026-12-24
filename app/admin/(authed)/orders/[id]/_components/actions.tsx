"use client";

import { useState, useTransition } from "react";
import { addOrderNote, changeOrderStatus, markOrderPaid, resendOrderEmails, resendShippingEmail, setShippingDetails } from "../../actions";
import { ORDER_STATUSES, STATUS_LABEL } from "@/lib/orders/format";
import type { Order, OrderStatus } from "@/lib/db/schema";

export function OrderActions({ order }: { order: Order & { items?: unknown[]; events?: unknown[] } }) {
  const [pending, startTransition] = useTransition();
  const [newStatus, setNewStatus] = useState<OrderStatus | "">("");
  const [paymentRef, setPaymentRef] = useState("");
  const [awb,     setAwb]     = useState(order.trackingNumber  ?? "");
  const [courier, setCourier] = useState(order.trackingCourier ?? "");
  const [trackUrl, setTrackUrl] = useState(order.trackingUrl   ?? "");
  const [sendEmail, setSendEmail] = useState(true);
  const [note, setNote] = useState("");

  function applyStatus() {
    if (!newStatus) return;
    startTransition(async () => {
      await changeOrderStatus(order.id, newStatus);
      setNewStatus("");
    });
  }

  function handleMarkPaid() {
    const fd = new FormData();
    if (paymentRef) fd.set("payment_ref", paymentRef);
    startTransition(async () => {
      await markOrderPaid(order.id, fd);
      setPaymentRef("");
    });
  }

  function handleShipping() {
    const fd = new FormData();
    fd.set("awb",          awb);
    fd.set("courier",      courier);
    fd.set("tracking_url", trackUrl);
    if (sendEmail) fd.set("send_email", "1");
    startTransition(() => setShippingDetails(order.id, fd));
  }

  function handleAddNote() {
    if (!note.trim()) return;
    const fd = new FormData();
    fd.set("note", note.trim());
    startTransition(async () => {
      await addOrderNote(order.id, fd);
      setNote("");
    });
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <div style={{ display: "flex", gap: 6 }}>
        <select
          className="admin-input"
          style={{ height: 32, fontSize: 12 }}
          value={newStatus}
          onChange={(e) => setNewStatus(e.target.value as OrderStatus | "")}
        >
          <option value="">Change status…</option>
          {ORDER_STATUSES.filter((s) => s !== order.status).map((s) => (
            <option key={s} value={s}>{STATUS_LABEL[s]}</option>
          ))}
        </select>
        <button
          type="button"
          className="admin-btn admin-btn-primary"
          style={{ height: 32, padding: "0 10px", fontSize: 12 }}
          disabled={!newStatus || pending}
          onClick={applyStatus}
        >
          Apply
        </button>
      </div>

      {order.status === "pending_payment" && (
        <div style={{ paddingTop: 10, borderTop: "1px solid var(--admin-border)", display: "flex", flexDirection: "column", gap: 6 }}>
          <label className="admin-label" style={{ margin: 0 }}>Mark paid (manual)</label>
          <input
            className="admin-input"
            style={{ height: 32, fontSize: 12 }}
            placeholder="Payment reference (optional)"
            value={paymentRef}
            onChange={(e) => setPaymentRef(e.target.value)}
          />
          <button
            type="button"
            className="admin-btn"
            style={{ height: 32, fontSize: 12, padding: "0 10px" }}
            disabled={pending}
            onClick={handleMarkPaid}
          >
            Mark paid
          </button>
        </div>
      )}

      <div style={{ paddingTop: 10, borderTop: "1px solid var(--admin-border)", display: "flex", flexDirection: "column", gap: 6 }}>
        <label className="admin-label" style={{ margin: 0 }}>Shipping details</label>
        <input
          className="admin-input"
          style={{ height: 32, fontSize: 12 }}
          placeholder="Courier (e.g. Delhivery)"
          value={courier}
          onChange={(e) => setCourier(e.target.value)}
        />
        <input
          className="admin-input"
          style={{ height: 32, fontSize: 12 }}
          placeholder="AWB / tracking number"
          value={awb}
          onChange={(e) => setAwb(e.target.value)}
        />
        <input
          className="admin-input"
          style={{ height: 32, fontSize: 12 }}
          placeholder="Tracking URL (https://…)"
          value={trackUrl}
          onChange={(e) => setTrackUrl(e.target.value)}
        />
        <label style={{ display: "flex", gap: 6, alignItems: "center", fontSize: 12, color: "var(--admin-text-muted)", margin: "2px 0 0" }}>
          <input
            type="checkbox"
            checked={sendEmail}
            onChange={(e) => setSendEmail(e.target.checked)}
          />
          Email the customer with these details
        </label>
        <button
          type="button"
          className="admin-btn"
          style={{ height: 32, fontSize: 12, padding: "0 10px" }}
          disabled={pending}
          onClick={handleShipping}
        >
          {sendEmail ? "Save, mark shipped & send email" : "Save & mark shipped"}
        </button>
        {order.status === "shipped" && order.trackingNumber && (
          <button
            type="button"
            className="admin-btn admin-btn-ghost"
            style={{ height: 28, fontSize: 11, padding: "0 10px" }}
            disabled={pending}
            onClick={() => startTransition(() => resendShippingEmail(order.id))}
            title="Re-send the shipping email (no-op if already successfully sent)"
          >
            Resend shipping email
          </button>
        )}
      </div>

      <div style={{ paddingTop: 10, borderTop: "1px solid var(--admin-border)", display: "flex", flexDirection: "column", gap: 6 }}>
        <label className="admin-label" style={{ margin: 0 }}>Emails</label>
        <button
          type="button"
          className="admin-btn"
          style={{ height: 32, fontSize: 12, padding: "0 10px" }}
          disabled={pending}
          onClick={() => startTransition(() => resendOrderEmails(order.id))}
        >
          Resend customer + admin emails
        </button>
        <p style={{ margin: 0, fontSize: 11, color: "var(--admin-text-dim)" }}>
          No-op if a prior send already succeeded; retries if the last attempt failed.
        </p>
      </div>

      <div style={{ paddingTop: 10, borderTop: "1px solid var(--admin-border)", display: "flex", flexDirection: "column", gap: 6 }}>
        <label className="admin-label" style={{ margin: 0 }}>Add internal note</label>
        <textarea
          className="admin-input"
          style={{ height: 60, padding: 8, fontSize: 12 }}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Shown in the order timeline only — never to the customer."
        />
        <button
          type="button"
          className="admin-btn"
          style={{ height: 32, fontSize: 12, padding: "0 10px" }}
          disabled={pending || !note.trim()}
          onClick={handleAddNote}
        >
          Add note
        </button>
      </div>
    </div>
  );
}
