"use client";

import { useTransition } from "react";
import { deletePost } from "../../actions";

export function PostHeaderActions({ id }: { id: number }) {
  const [pending, startTransition] = useTransition();

  function handleDelete() {
    if (!confirm("Delete this post? This can't be undone.")) return;
    startTransition(() => deletePost(id));
  }

  return (
    <button type="button" className="admin-btn" disabled={pending} style={{ color: "var(--admin-danger)" }} onClick={handleDelete}>
      Delete
    </button>
  );
}
