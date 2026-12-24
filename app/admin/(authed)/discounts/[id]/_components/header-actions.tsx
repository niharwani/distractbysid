"use client";

import { useTransition } from "react";
import { deleteDiscount, setDiscountStatus } from "../../actions";

export function DiscountHeaderActions({ id, currentStatus }: { id: number; currentStatus: "active" | "paused" | "archived" }) {
  const [pending, startTransition] = useTransition();

  function handleToggle() {
    const next = currentStatus === "active" ? "paused" : "active";
    startTransition(() => setDiscountStatus(id, next));
  }

  function handleArchive() {
    startTransition(() => setDiscountStatus(id, "archived"));
  }

  function handleDelete() {
    if (!confirm("Delete this discount permanently? Usage history is preserved.")) return;
    startTransition(() => deleteDiscount(id));
  }

  return (
    <>
      <button type="button" className="admin-btn" disabled={pending} onClick={handleToggle}>
        {currentStatus === "active" ? "Pause" : "Activate"}
      </button>
      {currentStatus !== "archived" && (
        <button type="button" className="admin-btn" disabled={pending} onClick={handleArchive}>Archive</button>
      )}
      <button type="button" className="admin-btn" style={{ color: "var(--admin-danger)" }} disabled={pending} onClick={handleDelete}>
        Delete
      </button>
    </>
  );
}
