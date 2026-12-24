"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { eq, sql } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import { bulkImports } from "@/lib/db/schema";
import { requireAdmin } from "@/lib/auth/require-admin";
import { parseByFilename } from "@/lib/bulk/parse";
import { validateRows } from "@/lib/bulk/validate";
import { commitValidatedRows } from "@/lib/bulk/commit";
import type { ValidatedProductRow } from "@/lib/bulk/types";

const MAX_BYTES = 5 * 1024 * 1024; // 5 MB cap for the uploaded sheet
const MAX_ROWS  = 5000;             // upload cap — chunked commit handles anything up to this
const SYNC_COMMIT_CEILING = 50;     // one-shot commit rows; larger imports go chunked

export async function uploadBulkFile(fd: FormData): Promise<void> {
  const session = await requireAdmin();
  const db = await getDb();

  const file = fd.get("file");
  if (!(file instanceof File)) throw new Error("No file provided");
  if (file.size === 0) throw new Error("File is empty");
  if (file.size > MAX_BYTES) throw new Error(`File too large (max ${MAX_BYTES / 1024 / 1024} MB)`);

  const buffer = await file.arrayBuffer();
  const parsed = await parseByFilename(file.name, buffer);
  if (parsed.rows.length === 0) throw new Error("No data rows found in the sheet");
  if (parsed.rows.length > MAX_ROWS) {
    throw new Error(`Row limit is ${MAX_ROWS}. Split the file into smaller sheets.`);
  }

  const validated = await validateRows(db, parsed.rows);

  const summary = validated.reduce(
    (acc, r) => {
      acc.total += 1;
      if (r.action === "new")     acc.rowsNew += 1;
      if (r.action === "update")  acc.rowsUpdated += 1;
      if (r.action === "error")   acc.rowsErrored += 1;
      return acc;
    },
    { total: 0, rowsNew: 0, rowsUpdated: 0, rowsErrored: 0 }
  );

  const inserted = await db
    .insert(bulkImports)
    .values({
      kind:         "products",
      status:       "pending",
      filename:     file.name,
      createdBy:    session.email,
      rowsTotal:    summary.total,
      rowsNew:      summary.rowsNew,
      rowsUpdated:  summary.rowsUpdated,
      rowsErrored:  summary.rowsErrored,
      payload:      JSON.stringify({ rows: validated, unknownHeaders: parsed.unknownHeaders }),
    })
    .returning({ id: bulkImports.id });

  revalidatePath("/admin/bulk-upload");
  redirect(`/admin/bulk-upload/${inserted[0].id}`);
}

// One-shot commit for small imports (<= SYNC_COMMIT_CEILING rows). Images are
// ETL'd inline: external URLs → WebP → R2.
export async function commitBulkImport(id: number): Promise<void> {
  await requireAdmin();
  const db = await getDb();

  const row = await db.query.bulkImports.findFirst({ where: eq(bulkImports.id, id) });
  if (!row) throw new Error("import not found");
  if (row.status !== "pending") throw new Error(`cannot commit — status is '${row.status}'`);

  const { rows: validated } = JSON.parse(row.payload) as { rows: ValidatedProductRow[] };

  await db.update(bulkImports).set({ status: "committing" }).where(eq(bulkImports.id, id));

  try {
    const result = await commitValidatedRows(db, validated, { etlImages: true });

    await db
      .update(bulkImports)
      .set({
        status:           result.errors.length > 0 ? "errored" : "committed",
        rowsNew:          result.inserted,
        rowsUpdated:      result.updated,
        rowsErrored:      result.errors.length,
        error:            result.errors.length > 0 ? JSON.stringify(result.errors) : null,
        committedOffset:  validated.length,
        committedAt:      sql`(unixepoch())`,
      })
      .where(eq(bulkImports.id, id));
  } catch (err) {
    await db
      .update(bulkImports)
      .set({
        status: "errored",
        error:  err instanceof Error ? err.message : String(err),
      })
      .where(eq(bulkImports.id, id));
    throw err;
  }

  revalidatePath("/admin/products");
  revalidatePath("/admin/bulk-upload");
  revalidatePath("/admin/bulk-upload/" + id);
  revalidatePath("/");
  revalidatePath("/shop");
}

export interface ChunkResult {
  done: boolean;
  committedOffset: number;
  rowsTotal: number;
  rowsNew: number;
  rowsUpdated: number;
  rowsErrored: number;
  lastChunkErrors: { row: number; message: string }[];
  status: "pending" | "committing" | "committed" | "cancelled" | "errored";
}

// Chunked commit — processes the next CHUNK_SIZE rows starting from
// `committed_offset`. UI polls this until `done` is true. ETL runs inline.
export async function commitBulkImportChunk(id: number, chunkSize = 10): Promise<ChunkResult> {
  await requireAdmin();
  const db = await getDb();

  const row = await db.query.bulkImports.findFirst({ where: eq(bulkImports.id, id) });
  if (!row) throw new Error("import not found");
  if (row.status === "committed" || row.status === "cancelled") {
    return {
      done: true,
      committedOffset: row.committedOffset,
      rowsTotal:       row.rowsTotal,
      rowsNew:         row.rowsNew,
      rowsUpdated:     row.rowsUpdated,
      rowsErrored:     row.rowsErrored,
      lastChunkErrors: [],
      status:          row.status,
    };
  }

  const { rows: validated } = JSON.parse(row.payload) as { rows: ValidatedProductRow[] };

  if (row.status === "pending") {
    await db.update(bulkImports).set({ status: "committing" }).where(eq(bulkImports.id, id));
  }

  const start = row.committedOffset;
  const end   = Math.min(start + chunkSize, validated.length);
  const slice = validated.slice(start, end);

  let newErrors: { row: number; message: string }[] = [];
  let newInserted = 0;
  let newUpdated = 0;

  try {
    const result = await commitValidatedRows(db, slice, { etlImages: true });
    newErrors = result.errors;
    newInserted = result.inserted;
    newUpdated = result.updated;
  } catch (err) {
    newErrors = [{ row: 0, message: err instanceof Error ? err.message : String(err) }];
  }

  const existingErrorArr: { row: number; message: string }[] = row.error
    ? (() => { try { return JSON.parse(row.error!); } catch { return []; } })()
    : [];
  const mergedErrors = existingErrorArr.concat(newErrors);

  const nextOffset = end;
  const done = nextOffset >= validated.length;
  const nextStatus: "committing" | "committed" | "errored" = done
    ? (mergedErrors.length > 0 ? "errored" : "committed")
    : "committing";

  await db
    .update(bulkImports)
    .set({
      status:           nextStatus,
      rowsNew:          row.rowsNew + newInserted,
      rowsUpdated:      row.rowsUpdated + newUpdated,
      rowsErrored:      mergedErrors.length,
      error:            mergedErrors.length > 0 ? JSON.stringify(mergedErrors) : null,
      committedOffset:  nextOffset,
      committedAt:      done ? sql`(unixepoch())` : undefined,
    })
    .where(eq(bulkImports.id, id));

  if (done) {
    revalidatePath("/admin/products");
    revalidatePath("/admin/bulk-upload");
    revalidatePath("/admin/bulk-upload/" + id);
    revalidatePath("/");
    revalidatePath("/shop");
  }

  return {
    done,
    committedOffset: nextOffset,
    rowsTotal:       validated.length,
    rowsNew:         row.rowsNew + newInserted,
    rowsUpdated:     row.rowsUpdated + newUpdated,
    rowsErrored:     mergedErrors.length,
    lastChunkErrors: newErrors,
    status:          nextStatus,
  };
}

export async function cancelBulkImport(id: number): Promise<void> {
  await requireAdmin();
  const db = await getDb();
  await db.update(bulkImports).set({ status: "cancelled" }).where(eq(bulkImports.id, id));
  revalidatePath("/admin/bulk-upload");
  revalidatePath("/admin/bulk-upload/" + id);
}

export async function deleteBulkImport(id: number): Promise<void> {
  await requireAdmin();
  const db = await getDb();
  await db.delete(bulkImports).where(eq(bulkImports.id, id));
  revalidatePath("/admin/bulk-upload");
  redirect("/admin/bulk-upload");
}
