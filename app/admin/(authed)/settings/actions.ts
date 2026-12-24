"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/lib/db/client";
import { requireRole } from "@/lib/auth/require-admin";
import { SETTINGS_DEFAULTS, type SettingKey, SETTING_GROUPS } from "@/lib/settings/types";
import { updateSettings, getSettings } from "@/lib/settings/queries";
import { audit } from "@/lib/audit/log";

function readStr(fd: FormData, key: string): string {
  const v = fd.get(key);
  return typeof v === "string" ? v.trim() : "";
}
function rupeesToPaise(v: string): number {
  const n = Number.parseFloat(v.replace(/,/g, ""));
  return Number.isFinite(n) ? Math.round(n * 100) : 0;
}
function percentToBps(v: string): number {
  const n = Number.parseFloat(v);
  return Number.isFinite(n) ? Math.round(n * 100) : 0;
}

export async function saveSettings(fd: FormData): Promise<void> {
  const session = await requireRole("admin");
  const db = await getDb();

  // Collect only keys present in form AND defined in SETTING_GROUPS.
  const patch: Partial<Record<SettingKey, string | number>> = {};
  const changedFields: string[] = [];
  const before = await getSettings(db);

  for (const group of SETTING_GROUPS) {
    for (const field of group.fields) {
      const raw = readStr(fd, field.key);
      const currentDefaultVal = (SETTINGS_DEFAULTS as unknown as Record<string, unknown>)[field.key];

      let next: string | number;
      switch (field.type ?? "text") {
        case "paise":    next = rupeesToPaise(raw); break;
        case "bps":      next = percentToBps(raw); break;
        case "number":   next = Number(raw); if (!Number.isFinite(next)) next = currentDefaultVal as number; break;
        default:         next = raw;
      }

      // Skip if unchanged (comparing coerced values)
      const beforeVal = (before as unknown as Record<string, unknown>)[field.key];
      if (next === beforeVal) continue;

      patch[field.key] = next;
      changedFields.push(field.key);
    }
  }

  if (changedFields.length === 0) return;

  await updateSettings(db, patch, session.email);
  await audit(db, {
    actorEmail:   session.email,
    action:       "settings.update",
    resourceKind: "settings",
    summary:      `Updated ${changedFields.length} setting${changedFields.length === 1 ? "" : "s"}: ${changedFields.join(", ")}`,
    details:      { fields: changedFields },
  });

  revalidatePath("/admin/settings");
  revalidatePath("/");
  revalidatePath("/shop");
  revalidatePath("/bag");
}
