"use client";

import { useState, useTransition } from "react";
import { applyDiscountCode, removeDiscountCode } from "@/lib/cart/actions";

export function DiscountCodeForm({
  appliedCode,
  hasApplied,
  rejectedMessage,
}: {
  appliedCode: string | null;
  hasApplied: boolean;
  rejectedMessage: string | null;
}) {
  const [code, setCode] = useState("");
  const [pending, startTransition] = useTransition();

  function handleApply(e: React.FormEvent) {
    e.preventDefault();
    if (!code.trim()) return;
    const fd = new FormData();
    fd.set("code", code);
    startTransition(() => applyDiscountCode(fd));
    setCode("");
  }

  function handleRemove() {
    startTransition(() => removeDiscountCode());
  }

  if (appliedCode && hasApplied) {
    return (
      <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 12px", border: "1px dashed var(--moss)", borderRadius: 4, fontSize: 13, color: "var(--moss)" }}>
        <span style={{ flex: 1 }}>Code <strong>{appliedCode}</strong> applied</span>
        <button
          type="button"
          onClick={handleRemove}
          disabled={pending}
          style={{ background: "none", border: 0, color: "var(--rose)", fontSize: 11, letterSpacing: "0.18em", cursor: "pointer", textDecoration: "underline" }}
        >
          REMOVE
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleApply} style={{ display: "flex", flexDirection: "column", gap: 4 }}>
      <div style={{ display: "flex", gap: 6 }}>
        <input
          type="text"
          placeholder="have a code?"
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          style={{
            flex: 1,
            fontSize: 13,
            padding: "8px 10px",
            background: "var(--paper)",
            border: "1px solid var(--border-strong)",
            borderRadius: 2,
            fontFamily: "inherit",
            letterSpacing: "0.04em",
          }}
        />
        <button
          type="submit"
          disabled={pending || !code.trim()}
          style={{
            background: "var(--moss)",
            color: "var(--paper)",
            border: 0,
            padding: "0 14px",
            fontSize: 11,
            letterSpacing: "0.18em",
            fontWeight: 500,
            cursor: "pointer",
            borderRadius: 2,
          }}
        >
          APPLY
        </button>
      </div>
      {appliedCode && !hasApplied && rejectedMessage && (
        <div style={{ fontSize: 12, color: "var(--sold)" }}>{rejectedMessage} · <button type="button" onClick={handleRemove} style={{ background: "none", border: 0, color: "var(--rose)", cursor: "pointer", textDecoration: "underline" }}>remove</button></div>
      )}
    </form>
  );
}
