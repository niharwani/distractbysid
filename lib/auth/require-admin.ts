import { redirect } from "next/navigation";
import { readSession, type AdminSession } from "./session";
import type { AdminRole } from "../db/schema";

// Use inside Server Components / Server Actions / Route Handlers that
// require an authenticated admin. Redirects to /admin/login when there's
// no session.
export async function requireAdmin(): Promise<AdminSession> {
  const session = await readSession();
  if (!session) redirect("/admin/login");
  return session;
}

// Variant that throws instead of redirecting — useful inside Route Handlers
// where you want to return a JSON 401 instead of an HTML redirect.
export async function requireAdminOr401(): Promise<AdminSession> {
  const session = await readSession();
  if (!session) throw new Response("unauthorized", { status: 401 });
  return session;
}

// Role hierarchy. Higher index = more privileged. `requireRole('admin')`
// accepts both 'admin' and 'super-admin'.
const ROLE_RANK: Record<AdminRole, number> = {
  "editor":      1,
  "admin":       2,
  "super-admin": 3,
};

export async function requireRole(minimum: AdminRole): Promise<AdminSession> {
  const session = await requireAdmin();
  const have = session.role ?? "editor";
  if ((ROLE_RANK[have] ?? 0) < ROLE_RANK[minimum]) {
    throw new Error(`forbidden: requires ${minimum} role, you are ${have}`);
  }
  return session;
}
