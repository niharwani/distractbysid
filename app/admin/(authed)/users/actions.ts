"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { eq, sql } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import { adminUsers, type AdminRole } from "@/lib/db/schema";
import { requireRole } from "@/lib/auth/require-admin";
import { audit } from "@/lib/audit/log";

function s(fd: FormData, key: string): string {
  const v = fd.get(key);
  return typeof v === "string" ? v.trim() : "";
}

const VALID_ROLES: AdminRole[] = ["editor", "admin", "super-admin"];

// Invite flow: creates a Firebase account (via REST API) and inserts an
// admin_users row. The admin hands the credentials to the new user by hand
// — the user signs in via /admin/login and can change their password from
// Firebase's self-service flow later.
export async function inviteAdmin(fd: FormData): Promise<void> {
  const session = await requireRole("super-admin");
  const db = await getDb();

  const email    = s(fd, "email").toLowerCase();
  const password = s(fd, "password");
  const name     = s(fd, "display_name");
  const role     = (s(fd, "role") || "editor") as AdminRole;

  if (!email)                        throw new Error("email is required");
  if (!password || password.length < 6) throw new Error("password must be at least 6 chars");
  if (!VALID_ROLES.includes(role))   throw new Error("invalid role");

  const existing = await db.query.adminUsers.findFirst({ where: eq(adminUsers.email, email) });
  if (existing) throw new Error("an admin with that email already exists");

  const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
  if (!apiKey) throw new Error("NEXT_PUBLIC_FIREBASE_API_KEY not configured");

  const res = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${apiKey}`, {
    method:  "POST",
    headers: { "Content-Type": "application/json" },
    body:    JSON.stringify({ email, password, returnSecureToken: false }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({})) as { error?: { message?: string } };
    throw new Error(`Firebase signup failed: ${err.error?.message ?? res.status}`);
  }
  const data = (await res.json()) as { localId: string; email: string };

  const [inserted] = await db
    .insert(adminUsers)
    .values({
      firebaseUid: data.localId,
      email:       data.email,
      displayName: name || null,
      role,
    })
    .returning({ id: adminUsers.id });

  await audit(db, {
    actorEmail:   session.email,
    action:       "user.invite",
    resourceKind: "admin_user",
    resourceId:   inserted.id,
    summary:      `Invited ${email} as ${role}`,
    details:      { email, role, displayName: name || null },
  });

  revalidatePath("/admin/users");
  redirect("/admin/users");
}

export async function changeAdminRole(id: number, fd: FormData): Promise<void> {
  const session = await requireRole("super-admin");
  const db = await getDb();

  const role = s(fd, "role") as AdminRole;
  if (!VALID_ROLES.includes(role)) throw new Error("invalid role");

  const target = await db.query.adminUsers.findFirst({ where: eq(adminUsers.id, id) });
  if (!target) throw new Error("user not found");
  if (target.role === role) return;

  await db
    .update(adminUsers)
    .set({ role, updatedAt: sql`(unixepoch())` })
    .where(eq(adminUsers.id, id));

  await audit(db, {
    actorEmail:   session.email,
    action:       "user.role_change",
    resourceKind: "admin_user",
    resourceId:   id,
    summary:      `${target.email}: ${target.role} → ${role}`,
    details:      { email: target.email, from: target.role, to: role },
  });

  revalidatePath("/admin/users");
}

export async function toggleAdminDisabled(id: number): Promise<void> {
  const session = await requireRole("super-admin");
  const db = await getDb();

  const target = await db.query.adminUsers.findFirst({ where: eq(adminUsers.id, id) });
  if (!target) throw new Error("user not found");
  if (target.firebaseUid === session.uid) throw new Error("you can't disable yourself");

  const nextDisabled = target.disabled ? 0 : 1;
  await db
    .update(adminUsers)
    .set({ disabled: nextDisabled, updatedAt: sql`(unixepoch())` })
    .where(eq(adminUsers.id, id));

  await audit(db, {
    actorEmail:   session.email,
    action:       nextDisabled ? "user.disable" : "user.enable",
    resourceKind: "admin_user",
    resourceId:   id,
    summary:      `${nextDisabled ? "Disabled" : "Re-enabled"} ${target.email}`,
  });

  revalidatePath("/admin/users");
}

export async function deleteAdmin(id: number): Promise<void> {
  const session = await requireRole("super-admin");
  const db = await getDb();

  const target = await db.query.adminUsers.findFirst({ where: eq(adminUsers.id, id) });
  if (!target) return;
  if (target.firebaseUid === session.uid) throw new Error("you can't delete yourself");

  await db.delete(adminUsers).where(eq(adminUsers.id, id));

  await audit(db, {
    actorEmail:   session.email,
    action:       "user.delete",
    resourceKind: "admin_user",
    resourceId:   id,
    summary:      `Deleted admin ${target.email}`,
    details:      { email: target.email, role: target.role },
  });

  revalidatePath("/admin/users");
}
