import { desc, eq } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import { adminUsers } from "@/lib/db/schema";
import { requireRole } from "@/lib/auth/require-admin";
import { formatDateTime } from "@/lib/orders/format";
import { UserRow } from "./_components/user-row";
import { InviteForm } from "./_components/invite-form";

export const dynamic = "force-dynamic";

const ROLE_COLOR: Record<string, string> = {
  "super-admin": "#a3405a",
  "admin":       "#3b82f6",
  "editor":      "#6b7280",
};

export default async function UsersPage() {
  const session = await requireRole("super-admin");
  const db = await getDb();
  const rows = await db.select().from(adminUsers).orderBy(desc(adminUsers.createdAt));

  return (
    <>
      <header className="admin-topbar">
        <h1>Admin users</h1>
      </header>

      <div className="admin-content" style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) 320px", gap: 16, alignItems: "start" }}>
        <div className="admin-card" style={{ overflow: "hidden" }}>
          <table className="admin-table">
            <thead>
              <tr>
                <th>Email</th>
                <th>Name</th>
                <th>Role</th>
                <th>State</th>
                <th>Added</th>
                <th style={{ width: 180 }}></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((u) => {
                const isSelf = u.firebaseUid === session.uid;
                return (
                  <UserRow
                    key={u.id}
                    user={u}
                    roleColor={ROLE_COLOR[u.role] ?? "var(--admin-text-muted)"}
                    isSelf={isSelf}
                    formattedAddedAt={formatDateTime(u.createdAt)}
                  />
                );
              })}
            </tbody>
          </table>
        </div>

        <aside className="admin-card admin-card-pad">
          <h3 style={{ margin: "0 0 10px", fontSize: 13, fontWeight: 600, color: "var(--admin-text-muted)", textTransform: "uppercase", letterSpacing: "0.04em" }}>Invite admin</h3>
          <p style={{ margin: "0 0 12px", fontSize: 11, color: "var(--admin-text-dim)" }}>
            Creates a Firebase account + admin_users row. Hand the password to the new user — they can change it later via Firebase.
          </p>
          <InviteForm />
        </aside>
      </div>
    </>
  );
}
