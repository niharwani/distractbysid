import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import { bulkImports } from "@/lib/db/schema";
import type { ValidatedProductRow } from "@/lib/bulk/types";
import { cancelBulkImport, commitBulkImport, deleteBulkImport } from "../actions";
import { shouldChunk } from "../constants";
import { ChunkedCommitRunner } from "../_components/chunked-commit";

const STATUS_COLOR: Record<string, string> = {
  pending:    "#3b82f6",
  committing: "#f59e0b",
  committed:  "#10b981",
  cancelled:  "#6b7280",
  errored:    "#dc2626",
};

const ACTION_COLOR: Record<string, string> = {
  new:    "#10b981",
  update: "#3b82f6",
  error:  "#dc2626",
};

export default async function BulkImportDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: idStr } = await params;
  const id = Number.parseInt(idStr, 10);
  if (!Number.isFinite(id)) notFound();

  const db = await getDb();
  const imp = await db.query.bulkImports.findFirst({ where: eq(bulkImports.id, id) });
  if (!imp) notFound();

  const { rows, unknownHeaders } = JSON.parse(imp.payload) as {
    rows: ValidatedProductRow[];
    unknownHeaders?: string[];
  };

  const statusColor = STATUS_COLOR[imp.status] ?? "var(--admin-text-muted)";
  const canCommit  = imp.status === "pending";
  const canCancel  = imp.status === "pending";
  const useChunked = shouldChunk(imp.rowsTotal) || imp.status === "committing";
  const rowsPlanned = imp.rowsTotal - imp.rowsErrored;

  return (
    <>
      <header className="admin-topbar">
        <h1>Import #{imp.id}</h1>
        <div style={{ display: "flex", gap: 8 }}>
          <Link href="/admin/bulk-upload" className="admin-btn admin-btn-ghost">← Back</Link>
          {canCancel && (
            <form action={cancelBulkImport.bind(null, imp.id)}>
              <button type="submit" className="admin-btn">Cancel</button>
            </form>
          )}
          <form action={deleteBulkImport.bind(null, imp.id)}>
            <button
              type="submit"
              className="admin-btn"
              style={{ color: "var(--admin-danger)" }}
            >
              Delete
            </button>
          </form>
          {canCommit && !useChunked && (
            <form action={commitBulkImport.bind(null, imp.id)}>
              <button type="submit" className="admin-btn admin-btn-primary">
                Commit {rowsPlanned} rows
              </button>
            </form>
          )}
        </div>
      </header>

      <div className="admin-content" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <div className="admin-card admin-card-pad" style={{ display: "grid", gridTemplateColumns: "repeat(6, 1fr)", gap: 16 }}>
          <Stat label="Status" value={<span className="admin-pill" style={{ color: statusColor, borderColor: statusColor + "40" }}>{imp.status}</span>} />
          <Stat label="File"   value={imp.filename ?? "—"} />
          <Stat label="By"     value={imp.createdBy} />
          <Stat label="Rows"   value={String(imp.rowsTotal)} />
          <Stat label="New / Update / Error" value={`${imp.rowsNew} / ${imp.rowsUpdated} / ${imp.rowsErrored}`} />
          <Stat label="Created" value={new Date(imp.createdAt * 1000).toLocaleString("en-IN")} />
        </div>

        {imp.error && (
          <div className="admin-alert admin-alert-error">
            <strong>Commit error:</strong> <pre style={{ whiteSpace: "pre-wrap", margin: "6px 0 0" }}>{imp.error}</pre>
          </div>
        )}

        {unknownHeaders && unknownHeaders.length > 0 && (
          <div className="admin-alert">
            <strong>Unknown columns ignored:</strong> {unknownHeaders.join(", ")}
          </div>
        )}

        {useChunked && imp.status !== "committed" && imp.status !== "cancelled" && (
          <ChunkedCommitRunner
            importId={imp.id}
            initialCommittedOffset={imp.committedOffset}
            rowsTotal={imp.rowsTotal}
            rowsPlanned={rowsPlanned}
            initialStatus={imp.status}
          />
        )}

        <div className="admin-card" style={{ overflow: "hidden" }}>
          <table className="admin-table">
            <thead>
              <tr>
                <th style={{ width: 48 }}>#</th>
                <th>Action</th>
                <th>Slug</th>
                <th>Name</th>
                <th>Category</th>
                <th style={{ textAlign: "right" }}>Price (₹)</th>
                <th style={{ textAlign: "right" }}>Stock</th>
                <th>Images</th>
                <th>Issues</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const color = ACTION_COLOR[r.action];
                return (
                  <tr key={r.rowNumber} style={{ opacity: r.action === "error" ? 0.75 : 1 }}>
                    <td style={{ color: "var(--admin-text-dim)", fontVariantNumeric: "tabular-nums" }}>{r.rowNumber}</td>
                    <td>
                      <span className="admin-pill" style={{ color, borderColor: color + "40" }}>{r.action}</span>
                    </td>
                    <td style={{ fontSize: 12, color: "var(--admin-text-muted)" }}>{r.parsed.slug}</td>
                    <td>{r.parsed.name}</td>
                    <td style={{ textTransform: "capitalize" }}>{r.parsed.category}</td>
                    <td style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{(r.parsed.pricePaise / 100).toFixed(2)}</td>
                    <td style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{r.parsed.stock}</td>
                    <td style={{ fontVariantNumeric: "tabular-nums" }}>{r.parsed.images.length}</td>
                    <td style={{ color: "var(--admin-danger)", fontSize: 12 }}>
                      {r.errors.join("; ")}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}

function Stat({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <div style={{ fontSize: 11, color: "var(--admin-text-dim)", textTransform: "uppercase", letterSpacing: "0.04em" }}>{label}</div>
      <div style={{ fontSize: 14, marginTop: 4 }}>{value}</div>
    </div>
  );
}
