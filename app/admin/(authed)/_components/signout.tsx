"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { signOutAdmin } from "@/lib/auth/firebase-client";

export function AdminSignOut() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function handle() {
    setLoading(true);
    try {
      await signOutAdmin();
      await fetch("/api/admin/session", { method: "DELETE" });
      router.replace("/admin/login");
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  return (
    <button onClick={handle} disabled={loading} className="admin-btn admin-btn-ghost" style={{ height: 28, padding: "0 8px", fontSize: 12 }}>
      {loading ? "…" : "sign out"}
    </button>
  );
}
