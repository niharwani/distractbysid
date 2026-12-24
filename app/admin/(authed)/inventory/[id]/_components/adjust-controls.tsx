"use client";

import { useState, useTransition } from "react";
import { adjustProductStock, setProductStockAction } from "../../actions";

export function AdjustControls({ productId }: { productId: number }) {
  const [pending, startTransition] = useTransition();
  const [delta, setDelta] = useState("");
  const [deltaReason, setDeltaReason] = useState("");
  const [newStock, setNewStock] = useState("");
  const [setReason, setSetReason] = useState("");

  function handleAdjust() {
    if (!delta) return;
    const fd = new FormData();
    fd.set("delta", delta);
    if (deltaReason) fd.set("reason", deltaReason);
    startTransition(async () => {
      await adjustProductStock(productId, fd);
      setDelta("");
      setDeltaReason("");
    });
  }

  function handleSet() {
    if (!newStock) return;
    const fd = new FormData();
    fd.set("new_stock", newStock);
    if (setReason) fd.set("reason", setReason);
    startTransition(async () => {
      await setProductStockAction(productId, fd);
      setNewStock("");
      setSetReason("");
    });
  }

  return (
    <>
      <div className="admin-card admin-card-pad">
        <h3 style={{ margin: "0 0 10px", fontSize: 12, fontWeight: 600, color: "var(--admin-text-muted)", textTransform: "uppercase", letterSpacing: "0.04em" }}>Adjust by delta</h3>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <input
            type="number"
            placeholder="e.g. +1 or -2"
            className="admin-input"
            value={delta}
            onChange={(e) => setDelta(e.target.value)}
            style={{ height: 32, fontSize: 13 }}
          />
          <input
            type="text"
            placeholder="Reason (optional)"
            className="admin-input"
            value={deltaReason}
            onChange={(e) => setDeltaReason(e.target.value)}
            style={{ height: 32, fontSize: 13 }}
          />
          <button
            type="button"
            className="admin-btn admin-btn-primary"
            disabled={pending || !delta}
            onClick={handleAdjust}
            style={{ height: 32, fontSize: 12 }}
          >
            Apply delta
          </button>
        </div>
      </div>

      <div className="admin-card admin-card-pad">
        <h3 style={{ margin: "0 0 10px", fontSize: 12, fontWeight: 600, color: "var(--admin-text-muted)", textTransform: "uppercase", letterSpacing: "0.04em" }}>Set absolute</h3>
        <p style={{ margin: "0 0 8px", fontSize: 11, color: "var(--admin-text-dim)" }}>Useful when physically recounting.</p>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <input
            type="number"
            min="0"
            placeholder="New stock count"
            className="admin-input"
            value={newStock}
            onChange={(e) => setNewStock(e.target.value)}
            style={{ height: 32, fontSize: 13 }}
          />
          <input
            type="text"
            placeholder="Reason (optional)"
            className="admin-input"
            value={setReason}
            onChange={(e) => setSetReason(e.target.value)}
            style={{ height: 32, fontSize: 13 }}
          />
          <button
            type="button"
            className="admin-btn"
            disabled={pending || !newStock}
            onClick={handleSet}
            style={{ height: 32, fontSize: 12 }}
          >
            Set to {newStock || "N"}
          </button>
        </div>
      </div>
    </>
  );
}
