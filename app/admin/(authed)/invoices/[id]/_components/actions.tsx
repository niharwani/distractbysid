"use client";

import { useTransition } from "react";
import { deleteInvoice, sendInvoiceEmail } from "../../actions";

export function InvoiceActions({ invoiceId, canSend }: { invoiceId: number; canSend: boolean }) {
  const [pending, startTransition] = useTransition();

  function handleSend() {
    startTransition(() => sendInvoiceEmail(invoiceId));
  }

  function handleDelete() {
    if (!confirm("Delete this invoice? This can't be undone.")) return;
    startTransition(() => deleteInvoice(invoiceId));
  }

  return (
    <>
      <button
        type="button"
        className="admin-btn"
        disabled={pending || !canSend}
        onClick={handleSend}
      >
        {pending ? "…" : "Send email"}
      </button>
      <button
        type="button"
        className="admin-btn"
        style={{ color: "var(--admin-danger)" }}
        disabled={pending}
        onClick={handleDelete}
      >
        Delete
      </button>
    </>
  );
}
