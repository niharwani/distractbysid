import type { ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { readSession } from "@/lib/auth/session";
import { AdminSignOut } from "./_components/signout";
import "../admin.css";

export const metadata = {
  title: "distrac.t admin",
};

// Route group `(authed)` — this layout wraps every admin page EXCEPT /admin/login.
// Sibling `/admin/login/` has its own layout and isn't nested under this one.
// Server-side auth check: proxy is optimistic, this is authoritative.
export default async function AdminAuthedLayout({ children }: { children: ReactNode }) {
  const session = await readSession();
  if (!session) redirect("/admin/login");

  return (
    <div className="admin-root">
      <div className="admin-shell">
        <aside className="admin-sidebar">
          <div className="admin-sidebar-brand">
            distrac.<em>t</em>
          </div>
          <nav className="admin-nav">
            <div className="admin-nav-section">Overview</div>
            <NavLink href="/admin">Dashboard</NavLink>

            <div className="admin-nav-section">Catalogue</div>
            <NavLink href="/admin/products">Products</NavLink>
            <NavLink href="/admin/categories">Categories</NavLink>
            <NavLink href="/admin/inventory">Inventory</NavLink>
            <NavLink href="/admin/bulk-upload">Bulk upload</NavLink>

            <div className="admin-nav-section">Sales</div>
            <NavLink href="/admin/orders">Orders</NavLink>
            <NavLink href="/admin/invoices">Invoices</NavLink>
            <NavLink href="/admin/discounts">Discounts</NavLink>
            <NavLink href="/admin/leads">Leads</NavLink>

            <div className="admin-nav-section">Content</div>
            <NavLink href="/admin/home">Home page</NavLink>
            <NavLink href="/admin/blog">Blog</NavLink>
            <NavLink href="/admin/testimonials">Testimonials</NavLink>

            <div className="admin-nav-section">Settings</div>
            <NavLink href="/admin/users">Users</NavLink>
            <NavLink href="/admin/settings">Settings</NavLink>
            {session.role === "super-admin" && <NavLink href="/admin/media-migration">Media migration</NavLink>}
          </nav>
          <div className="admin-sidebar-footer">
            <span>{session.email}</span>
            <AdminSignOut />
          </div>
        </aside>

        <main className="admin-main">{children}</main>
      </div>
    </div>
  );
}

function NavLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="admin-nav-link">
      <span className="dot" />
      {children}
    </Link>
  );
}
