import type { ReactNode } from "react";
import "../admin.css";

// Login has its own layout so it isn't wrapped by the auth-gated admin layout.
// Because this file sits at `app/admin/login/layout.tsx`, Next.js uses it
// instead of `app/admin/layout.tsx` for `/admin/login`.
export default function AdminLoginLayout({ children }: { children: ReactNode }) {
  return <div className="admin-root">{children}</div>;
}
