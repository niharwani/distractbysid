import { desc, eq, like } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import { requireRole } from "@/lib/auth/require-admin";
import { mediaAssets, adminAuditLog } from "@/lib/db/schema";
import { countExternalMedia } from "@/lib/media/migrate";
import { runMediaMigrationBatch } from "./actions";

export const dynamic = "force-dynamic";

export default async function MediaMigrationPage() {
  await requireRole("super-admin");
  const db = await getDb();

  const [remaining, sample, recent] = await Promise.all([
    countExternalMedia(db),
    db.select({ id: mediaAssets.id, storageKey: mediaAssets.storageKey })
      .from(mediaAssets)
      .where(like(mediaAssets.storageKey, "http%"))
      .limit(5),
    db.select()
      .from(adminAuditLog)
      .where(eq(adminAuditLog.action, "media.migrate_batch"))
      .orderBy(desc(adminAuditLog.createdAt))
      .limit(10),
  ]);

  return (
    <>
      <header className="admin-topbar">
        <h1>Media migration</h1>
      </header>
      <div className="admin-content" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <div className="admin-card admin-card-pad" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <p style={{ margin: 0, color: "var(--admin-text-muted)", fontSize: 13, lineHeight: 1.5 }}>
            Scans <code>media_assets</code> for rows whose <code>storage_key</code> is still an external
            http(s) URL (pasted from the old URL-attach flow or bulk imports). Each run downloads a batch,
            converts to WebP via Photon, uploads to R2, and rewrites the row. Safe to re-run; already-R2
            rows are skipped automatically.
          </p>
          <div style={{ display: "flex", gap: 24, alignItems: "baseline" }}>
            <div>
              <div style={{ fontSize: 11, textTransform: "uppercase", color: "var(--admin-text-dim)", letterSpacing: "0.04em" }}>Remaining</div>
              <div style={{ fontSize: 26, fontWeight: 600 }}>{remaining}</div>
            </div>
            <form action={runMediaMigrationBatch} style={{ display: "flex", gap: 8, alignItems: "end" }}>
              <div>
                <label className="admin-label">Batch size</label>
                <input name="limit" type="number" min={1} max={50} defaultValue={25} className="admin-input" style={{ width: 90 }} />
              </div>
              <button type="submit" className="admin-btn" disabled={remaining === 0}>
                {remaining === 0 ? "All migrated" : "Run batch"}
              </button>
            </form>
          </div>
        </div>

        {sample.length > 0 && (
          <div className="admin-card admin-card-pad">
            <h3 style={{ margin: "0 0 10px", fontSize: 14, fontWeight: 600, color: "var(--admin-text-muted)", textTransform: "uppercase", letterSpacing: "0.04em" }}>
              Up next
            </h3>
            <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: 6, fontSize: 12, color: "var(--admin-text-muted)" }}>
              {sample.map((s) => (
                <li key={s.id} style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  <span style={{ color: "var(--admin-text-dim)" }}>#{s.id}</span> {s.storageKey}
                </li>
              ))}
            </ul>
          </div>
        )}

        {recent.length > 0 && (
          <div className="admin-card admin-card-pad">
            <h3 style={{ margin: "0 0 10px", fontSize: 14, fontWeight: 600, color: "var(--admin-text-muted)", textTransform: "uppercase", letterSpacing: "0.04em" }}>
              Recent runs
            </h3>
            <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: 8, fontSize: 12 }}>
              {recent.map((r) => (
                <li key={r.id} style={{ display: "flex", justifyContent: "space-between", gap: 10 }}>
                  <span style={{ color: "var(--admin-text-muted)" }}>{r.summary}</span>
                  <span style={{ color: "var(--admin-text-dim)" }}>
                    {new Date(r.createdAt * 1000).toLocaleString()} · {r.actorEmail}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </>
  );
}
