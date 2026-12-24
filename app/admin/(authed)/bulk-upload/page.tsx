import Link from "next/link";
import { desc } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import { bulkImports } from "@/lib/db/schema";
import { uploadBulkFile } from "./actions";

function fmtDate(unix: number): string {
  return new Date(unix * 1000).toLocaleString("en-IN", {
    day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
  });
}

const STATUS_COLOR: Record<string, string> = {
  pending:    "#3b82f6",
  committing: "#f59e0b",
  committed:  "#10b981",
  cancelled:  "#6b7280",
  errored:    "#dc2626",
};

export default async function BulkUploadPage() {
  const db = await getDb();
  const imports = await db.select().from(bulkImports).orderBy(desc(bulkImports.createdAt)).limit(25);

  return (
    <>
      <header className="admin-topbar">
        <h1>Bulk upload</h1>
        <div style={{ display: "flex", gap: 8 }}>
          <a href="/admin/bulk-upload/template" className="admin-btn">Download template</a>
        </div>
      </header>

      <div className="admin-content" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <div className="admin-card admin-card-pad">
          <h3 style={{ margin: "0 0 12px", fontSize: 14, fontWeight: 600, color: "var(--admin-text-muted)", textTransform: "uppercase", letterSpacing: "0.04em" }}>
            Upload products
          </h3>
          <p style={{ margin: "0 0 14px", fontSize: 13, color: "var(--admin-text-muted)" }}>
            Upload an XLSX or CSV. We&apos;ll parse, validate, and show you a preview before anything hits the database.
            Max 5000 rows — imports over 50 rows auto-switch to a chunked commit with a progress bar. Image URLs in the sheet are fetched, converted to WebP, and uploaded to R2 inline during commit.
          </p>
          <form action={uploadBulkFile} encType="multipart/form-data" style={{ display: "flex", gap: 10, alignItems: "end" }}>
            <div style={{ flex: 1 }}>
              <label className="admin-label" htmlFor="file">Spreadsheet (.xlsx or .csv)</label>
              <input
                id="file"
                name="file"
                type="file"
                required
                accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
                className="admin-input"
                style={{ padding: 6 }}
              />
            </div>
            <button type="submit" className="admin-btn admin-btn-primary">Upload &amp; preview</button>
          </form>
        </div>

        <div className="admin-card" style={{ overflow: "hidden" }}>
          <table className="admin-table">
            <thead>
              <tr>
                <th>When</th>
                <th>By</th>
                <th>File</th>
                <th>Status</th>
                <th style={{ textAlign: "right" }}>Rows</th>
                <th style={{ textAlign: "right" }}>New</th>
                <th style={{ textAlign: "right" }}>Upd</th>
                <th style={{ textAlign: "right" }}>Err</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {imports.length === 0 ? (
                <tr><td colSpan={9} style={{ padding: 40, textAlign: "center", color: "var(--admin-text-muted)" }}>No imports yet.</td></tr>
              ) : imports.map((imp) => {
                const color = STATUS_COLOR[imp.status] ?? "var(--admin-text-muted)";
                return (
                  <tr key={imp.id}>
                    <td style={{ fontSize: 12 }}>{fmtDate(imp.createdAt)}</td>
                    <td style={{ fontSize: 12 }}>{imp.createdBy}</td>
                    <td style={{ fontSize: 12 }}>{imp.filename ?? "—"}</td>
                    <td>
                      <span className="admin-pill" style={{ color, borderColor: color + "40" }}>{imp.status}</span>
                    </td>
                    <td style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{imp.rowsTotal}</td>
                    <td style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{imp.rowsNew}</td>
                    <td style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{imp.rowsUpdated}</td>
                    <td style={{ textAlign: "right", fontVariantNumeric: "tabular-nums", color: imp.rowsErrored > 0 ? "var(--admin-danger)" : "var(--admin-text)" }}>{imp.rowsErrored}</td>
                    <td>
                      <Link href={`/admin/bulk-upload/${imp.id}`} className="admin-btn admin-btn-ghost" style={{ height: 24, padding: "0 8px", fontSize: 11 }}>Open</Link>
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
