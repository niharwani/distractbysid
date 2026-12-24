"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import { checkoutLeads } from "@/lib/db/schema";
import { requireAdmin } from "@/lib/auth/require-admin";
import { sendCartRecoveryEmail } from "@/lib/email/recovery";
import { audit } from "@/lib/audit/log";

export async function sendRecoveryEmail(leadId: number): Promise<void> {
  const session = await requireAdmin();
  const db = await getDb();

  const result = await sendCartRecoveryEmail(db, leadId);

  await audit(db, {
    actorEmail:   session.email,
    action:       "lead.recovery_sent",
    resourceKind: "checkout_lead",
    resourceId:   leadId,
    summary:      `Recovery email ${result.mocked ? "logged (mock)" : "sent"} via ${result.provider}`,
  });

  revalidatePath("/admin/leads");
}

export async function deleteLead(leadId: number): Promise<void> {
  const session = await requireAdmin();
  const db = await getDb();

  await db.delete(checkoutLeads).where(eq(checkoutLeads.id, leadId));

  await audit(db, {
    actorEmail:   session.email,
    action:       "lead.delete",
    resourceKind: "checkout_lead",
    resourceId:   leadId,
    summary:      `Deleted lead ${leadId}`,
  });

  revalidatePath("/admin/leads");
}
