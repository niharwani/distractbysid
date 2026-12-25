import { desc } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import { adminAuditLog } from "@/lib/db/schema";
import { requireRole } from "@/lib/auth/require-admin";
import { getSettings } from "@/lib/settings/queries";
import { SETTING_GROUPS, type SettingKey } from "@/lib/settings/types";
import { formatDateTime } from "@/lib/orders/format";
import { saveSettings } from "./actions";

export const dynamic = "force-dynamic";

function paiseInput(settings: Record<string, unknown>, key: SettingKey): string {
  const v = settings[key];
  return typeof v === "number" ? (v / 100).toFixed(2) : "";
}
function bpsInput(settings: Record<string, unknown>, key: SettingKey): string {
  const v = settings[key];
  return typeof v === "number" ? (v / 100).toFixed(2) : "";
}
function textInput(settings: Record<string, unknown>, key: SettingKey): string {
  const v = settings[key];
  return v == null ? "" : String(v);
}

export default async function SettingsPage() {
  await requireRole("admin");
  const db = await getDb();
  const settings = await getSettings(db) as unknown as Record<string, unknown>;
  const audit = await db.select().from(adminAuditLog).orderBy(desc(adminAuditLog.createdAt)).limit(20);

  return (
    <>
      <header className="admin-topbar">
        <h1>Settings</h1>
        <button type="submit" form="settings-form" className="admin-btn admin-btn-primary">Save all</button>
      </header>

      <div className="admin-content" style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) 300px", gap: 16, alignItems: "start" }}>
        <form id="settings-form" action={saveSettings} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {SETTING_GROUPS.map((group) => (
            <section key={group.id} className="admin-card admin-card-pad" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <h3 style={{ margin: "0 0 4px", fontSize: 13, fontWeight: 600, color: "var(--admin-text-muted)", textTransform: "uppercase", letterSpacing: "0.04em" }}>{group.title}</h3>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 10 }}>
                {group.fields.map((field) => {
                  const type = field.type ?? "text";
                  let defaultValue = "";
                  if (type === "paise")       defaultValue = paiseInput(settings, field.key);
                  else if (type === "bps")    defaultValue = bpsInput(settings, field.key);
                  else                        defaultValue = textInput(settings, field.key);

                  const inputProps: React.InputHTMLAttributes<HTMLInputElement> = {
                    name: field.key,
                    className: "admin-input",
                    defaultValue,
                  };
                  if (type === "paise" || type === "bps") {
                    inputProps.type = "text";
                    inputProps.inputMode = "decimal";
                    inputProps.pattern = "[0-9]*[.,]?[0-9]*";
                  }

                  return (
                    <div key={field.key}>
                      <label className="admin-label">{field.label}</label>
                      {type === "textarea" ? (
                        <textarea
                          name={field.key}
                          className="admin-input"
                          defaultValue={defaultValue}
                          style={{ height: 80, padding: 10 }}
                        />
                      ) : (
                        <input {...inputProps} />
                      )}
                      {field.hint && <p style={{ margin: "4px 0 0", fontSize: 11, color: "var(--admin-text-dim)" }}>{field.hint}</p>}
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </form>

        <aside className="admin-card admin-card-pad">
          <h3 style={{ margin: "0 0 10px", fontSize: 12, fontWeight: 600, color: "var(--admin-text-muted)", textTransform: "uppercase", letterSpacing: "0.04em" }}>Recent activity</h3>
          {audit.length === 0 ? (
            <p style={{ fontSize: 12, color: "var(--admin-text-dim)" }}>No audit entries yet.</p>
          ) : (
            <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: 8 }}>
              {audit.map((a) => (
                <li key={a.id} style={{ fontSize: 12, padding: 6, background: "var(--admin-surface-2)", borderRadius: 3 }}>
                  <div style={{ color: "var(--admin-text)" }}>{a.summary}</div>
                  <div style={{ fontSize: 10, color: "var(--admin-text-dim)" }}>
                    {a.action} · {a.actorEmail} · {formatDateTime(a.createdAt)}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </aside>
      </div>
    </>
  );
}
