"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/lib/db/client";
import { requireRole } from "@/lib/auth/require-admin";
import { audit } from "@/lib/audit/log";
import { migrateExternalMediaBatch } from "@/lib/media/migrate";

// Super-admin-only: migrates up to `limit` external-URL media rows to R2 WebP
// in one request. The UI re-calls this until `countExternalMedia` hits zero.
// Each call is capped so it stays under Worker CPU + memory limits.
export async function runMediaMigrationBatch(fd: FormData): Promise<void> {
  const session = await requireRole("super-admin");
  const db = await getDb();

  const raw = (fd.get("limit") as string | null) ?? "25";
  const limit = Math.max(1, Math.min(50, Number.parseInt(raw, 10) || 25));

  const stats = await migrateExternalMediaBatch(db, limit);

  await audit(db, {
    actorEmail:   session.email,
    action:       "media.migrate_batch",
    resourceKind: "media_assets",
    summary:      `migrated ${stats.migrated}, skipped ${stats.skipped} of ${stats.attempted}`,
    details:      { errors: stats.errors.slice(0, 5) },
  });

  revalidatePath("/admin/media-migration");
}
