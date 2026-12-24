import { redirect } from "next/navigation";
import { readSession } from "@/lib/auth/session";
import { LoginForm } from "./form";

export default async function AdminLoginPage() {
  const session = await readSession();
  if (session) redirect("/admin");

  return (
    <div className="admin-login-wrap">
      <div className="admin-card admin-card-pad admin-login-card">
        <div className="admin-sidebar-brand">
          distrac.<em>t</em>
        </div>
        <LoginForm />
      </div>
    </div>
  );
}
