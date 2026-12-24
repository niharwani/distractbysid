import type { Db } from "../db/client";
import { adminAuditLog } from "../db/schema";

export interface AuditEntry {
  actorEmail:    string;
  action:        string;            // e.g. 'settings.update', 'user.invite', 'user.role_change', 'user.disable'
  resourceKind?: string;
  resourceId?:   string | number;
  summary:       string;
  details?:      Record<string, unknown>;
}

// Fire-and-forget audit log entry. Caller passes what changed; we persist it.
// Keep summaries concise — they show up verbatim in /admin/settings activity.
export async function audit(db: Db, entry: AuditEntry): Promise<void> {
  await db.insert(adminAuditLog).values({
    actorEmail:   entry.actorEmail,
    action:       entry.action,
    resourceKind: entry.resourceKind ?? null,
    resourceId:   entry.resourceId == null ? null : String(entry.resourceId),
    summary:      entry.summary,
    detailsJson:  entry.details ? JSON.stringify(entry.details) : null,
  });
}
