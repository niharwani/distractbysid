"use client";

import { useTransition } from "react";
import type { AdminUser } from "@/lib/db/schema";
import { changeAdminRole, deleteAdmin, toggleAdminDisabled } from "../actions";

export function UserRow({
  user,
  roleColor,
  isSelf,
  formattedAddedAt,
}: {
  user: AdminUser;
  roleColor: string;
  isSelf: boolean;
  formattedAddedAt: string;
}) {
  const [pending, startTransition] = useTransition();

  function handleRoleChange(e: React.ChangeEvent<HTMLSelectElement>) {
    const fd = new FormData();
    fd.set("role", e.target.value);
    startTransition(() => changeAdminRole(user.id, fd));
  }

  function handleToggle() {
    startTransition(() => toggleAdminDisabled(user.id));
  }

  function handleDelete() {
    if (!confirm(`Delete admin ${user.email}? They won't be able to sign in, but their Firebase account is NOT deleted.`)) return;
    startTransition(() => deleteAdmin(user.id));
  }

  return (
    <tr style={{ opacity: user.disabled ? 0.55 : 1 }}>
      <td>
        {user.email}
        {isSelf && <span className="admin-pill" style={{ marginLeft: 6, fontSize: 10, color: "var(--admin-primary)", borderColor: "var(--admin-primary)40" }}>you</span>}
      </td>
      <td>{user.displayName ?? <span style={{ color: "var(--admin-text-dim)" }}>—</span>}</td>
      <td>
        <select
          className="admin-input"
          style={{ height: 28, fontSize: 12, width: 130, color: roleColor, fontWeight: 500 }}
          defaultValue={user.role}
          disabled={pending || isSelf}
          onChange={handleRoleChange}
        >
          <option value="editor">editor</option>
          <option value="admin">admin</option>
          <option value="super-admin">super-admin</option>
        </select>
      </td>
      <td>
        <span className="admin-pill" style={{ color: user.disabled ? "var(--admin-danger)" : "var(--admin-success)", borderColor: (user.disabled ? "var(--admin-danger)" : "var(--admin-success)") + "40" }}>
          {user.disabled ? "disabled" : "active"}
        </span>
      </td>
      <td style={{ fontSize: 11, color: "var(--admin-text-muted)" }}>{formattedAddedAt}</td>
      <td style={{ display: "flex", gap: 4 }}>
        <button
          type="button"
          className="admin-btn admin-btn-ghost"
          style={{ height: 24, padding: "0 8px", fontSize: 11 }}
          disabled={pending || isSelf}
          onClick={handleToggle}
        >
          {user.disabled ? "Enable" : "Disable"}
        </button>
        <button
          type="button"
          className="admin-btn admin-btn-ghost"
          style={{ height: 24, padding: "0 8px", fontSize: 11, color: "var(--admin-danger)" }}
          disabled={pending || isSelf}
          onClick={handleDelete}
        >
          Delete
        </button>
      </td>
    </tr>
  );
}
