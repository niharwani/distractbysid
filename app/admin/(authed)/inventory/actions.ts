"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/lib/db/client";
import { requireAdmin } from "@/lib/auth/require-admin";
import { adjustStock, setStock } from "@/lib/inventory/adjust";

function s(fd: FormData, key: string): string {
  const v = fd.get(key);
  return typeof v === "string" ? v.trim() : "";
}
function n(fd: FormData, key: string): number | null {
  const v = s(fd, key);
  if (!v) return null;
  const p = Number.parseInt(v, 10);
  return Number.isFinite(p) ? p : null;
}

// Relative adjust (+5, -2 etc). Logs with kind='admin_adjust'.
export async function adjustProductStock(productId: number, fd: FormData): Promise<void> {
  const session = await requireAdmin();
  const db = await getDb();

  const delta  = n(fd, "delta");
  const reason = s(fd, "reason");
  if (delta == null || delta === 0) return;

  await adjustStock(db, {
    productId,
    delta,
    kind:      "admin_adjust",
    reason:    reason || undefined,
    createdBy: session.email,
  });

  revalidatePath("/admin/inventory");
  revalidatePath(`/admin/inventory/${productId}`);
  revalidatePath("/admin/products");
  revalidatePath("/");
  revalidatePath("/shop");
}

// Absolute set ("set to 3") — common when admin recounts physical stock.
export async function setProductStockAction(productId: number, fd: FormData): Promise<void> {
  const session = await requireAdmin();
  const db = await getDb();

  const newStock = n(fd, "new_stock");
  const reason   = s(fd, "reason");
  if (newStock == null || newStock < 0) return;

  await setStock(db, {
    productId,
    newStock,
    kind:      "admin_adjust",
    reason:    reason || "Admin absolute set",
    createdBy: session.email,
  });

  revalidatePath("/admin/inventory");
  revalidatePath(`/admin/inventory/${productId}`);
  revalidatePath("/admin/products");
  revalidatePath("/");
  revalidatePath("/shop");
}
