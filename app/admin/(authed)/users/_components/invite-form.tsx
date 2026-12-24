"use client";

import { useState, useTransition } from "react";
import { inviteAdmin } from "../actions";

export function InviteForm() {
  const [pending, startTransition] = useTransition();
  const [err, setErr] = useState<string | null>(null);

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErr(null);
    const fd = new FormData(e.currentTarget);
    startTransition(async () => {
      try {
        await inviteAdmin(fd);
      } catch (e: unknown) {
        setErr(e instanceof Error ? e.message : "Failed to invite");
      }
    });
  }

  return (
    <form onSubmit={onSubmit} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <div>
        <label className="admin-label">Email</label>
        <input name="email" type="email" required className="admin-input" style={{ height: 32, fontSize: 13 }} />
      </div>
      <div>
        <label className="admin-label">Display name</label>
        <input name="display_name" className="admin-input" style={{ height: 32, fontSize: 13 }} />
      </div>
      <div>
        <label className="admin-label">Temporary password</label>
        <input name="password" type="text" required minLength={6} className="admin-input" style={{ height: 32, fontSize: 13 }} placeholder="min 6 chars" />
      </div>
      <div>
        <label className="admin-label">Role</label>
        <select name="role" className="admin-input" style={{ height: 32, fontSize: 13 }} defaultValue="editor">
          <option value="editor">editor</option>
          <option value="admin">admin</option>
          <option value="super-admin">super-admin</option>
        </select>
      </div>
      {err && <p style={{ margin: 0, fontSize: 12, color: "var(--admin-danger)" }}>{err}</p>}
      <button type="submit" className="admin-btn admin-btn-primary" disabled={pending} style={{ marginTop: 4 }}>
        {pending ? "Inviting…" : "Create admin"}
      </button>
    </form>
  );
}
