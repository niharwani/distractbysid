"use client";

import { useState } from "react";
import { commitBulkImportChunk, type ChunkResult } from "../actions";

interface Props {
  importId: number;
  initialCommittedOffset: number;
  rowsTotal: number;
  rowsPlanned: number;
  initialStatus: string;
}

// Drives chunked commit: calls commitBulkImportChunk in a loop until `done`.
// Shows a progress bar + counts. Can be paused by stopping the loop.
export function ChunkedCommitRunner({ importId, initialCommittedOffset, rowsTotal, rowsPlanned, initialStatus }: Props) {
  const [offset, setOffset] = useState(initialCommittedOffset);
  const [status, setStatus] = useState(initialStatus);
  const [counts, setCounts] = useState({ rowsNew: 0, rowsUpdated: 0, rowsErrored: 0 });
  const [running, setRunning] = useState(false);
  const [recentErrors, setRecentErrors] = useState<ChunkResult["lastChunkErrors"]>([]);
  const [chunkSize, setChunkSize] = useState(10);

  const done = status === "committed" || status === "errored" || status === "cancelled";
  const pct = rowsTotal > 0 ? Math.round((offset / rowsTotal) * 100) : 0;

  async function runLoop() {
    setRunning(true);
    try {
      let currentOffset = offset;
      let currentStatus = status;
      while (currentStatus === "pending" || currentStatus === "committing") {
        const result = await commitBulkImportChunk(importId, chunkSize);
        currentOffset = result.committedOffset;
        currentStatus = result.status;
        setOffset(result.committedOffset);
        setStatus(result.status);
        setCounts({ rowsNew: result.rowsNew, rowsUpdated: result.rowsUpdated, rowsErrored: result.rowsErrored });
        setRecentErrors(result.lastChunkErrors.slice(0, 5));
        if (result.done) break;
      }
    } catch (err) {
      setRecentErrors([{ row: 0, message: err instanceof Error ? err.message : String(err) }]);
    } finally {
      setRunning(false);
    }
  }

  async function runOne() {
    setRunning(true);
    try {
      const result = await commitBulkImportChunk(importId, chunkSize);
      setOffset(result.committedOffset);
      setStatus(result.status);
      setCounts({ rowsNew: result.rowsNew, rowsUpdated: result.rowsUpdated, rowsErrored: result.rowsErrored });
      setRecentErrors(result.lastChunkErrors.slice(0, 5));
    } catch (err) {
      setRecentErrors([{ row: 0, message: err instanceof Error ? err.message : String(err) }]);
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="admin-card admin-card-pad" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
        <div>
          <h3 style={{ margin: 0, fontSize: 14, fontWeight: 600, color: "var(--admin-text-muted)", textTransform: "uppercase", letterSpacing: "0.04em" }}>
            Chunked commit
          </h3>
          <p style={{ margin: "4px 0 0", fontSize: 11, color: "var(--admin-text-dim)" }}>
            {rowsPlanned} rows to commit · images converted to WebP + uploaded to R2 inline.
          </p>
        </div>
        <span className="admin-pill" style={{ fontSize: 11 }}>{status}</span>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        <div style={{ height: 8, background: "var(--admin-surface-2)", borderRadius: 4, overflow: "hidden" }}>
          <div
            style={{
              height: "100%",
              width: `${pct}%`,
              background: status === "errored" ? "var(--admin-danger)" : "var(--admin-primary)",
              transition: "width 0.3s",
            }}
          />
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: "var(--admin-text-muted)" }}>
          <span>
            {offset} / {rowsTotal} rows · {pct}%
          </span>
          <span>
            <strong style={{ color: "var(--admin-success)" }}>{counts.rowsNew}</strong> new ·{" "}
            <strong style={{ color: "#3b82f6" }}>{counts.rowsUpdated}</strong> updated ·{" "}
            <strong style={{ color: "var(--admin-danger)" }}>{counts.rowsErrored}</strong> errors
          </span>
        </div>
      </div>

      {!done && (
        <div style={{ display: "flex", gap: 8, alignItems: "flex-end" }}>
          <div>
            <label className="admin-label">Chunk size</label>
            <select
              className="admin-input"
              style={{ width: 90 }}
              value={chunkSize}
              onChange={(e) => setChunkSize(Number.parseInt(e.target.value, 10))}
              disabled={running}
            >
              <option value={5}>5</option>
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
            </select>
          </div>
          <button type="button" className="admin-btn admin-btn-primary" disabled={running} onClick={runLoop}>
            {running ? "Running…" : offset > 0 ? "Resume" : "Start"}
          </button>
          <button type="button" className="admin-btn" disabled={running} onClick={runOne}>
            Step 1 chunk
          </button>
        </div>
      )}

      {recentErrors.length > 0 && (
        <div className="admin-alert admin-alert-error">
          <strong>Recent errors:</strong>
          <ul style={{ margin: "6px 0 0", paddingLeft: 18, fontSize: 12 }}>
            {recentErrors.map((e, i) => (
              <li key={i}>
                row {e.row}: {e.message}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
