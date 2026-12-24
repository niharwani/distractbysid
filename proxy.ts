import { NextResponse, type NextRequest } from "next/server";
import { jwtVerify } from "jose";

// Next.js 16 renamed middleware → proxy. Runtime is nodejs (fixed).
// This is an *optimistic* gate: cheap redirect so unauthenticated users don't
// even hit the admin bundle. The real auth check lives in app/admin/layout.tsx
// (readSession there also surfaces role once Phase 11 adds it).

const SESSION_COOKIE = "dt_admin_session";

export async function proxy(req: NextRequest) {
  const url = req.nextUrl;
  if (!url.pathname.startsWith("/admin")) return NextResponse.next();
  if (url.pathname === "/admin/login") return NextResponse.next();

  const token = req.cookies.get(SESSION_COOKIE)?.value;
  const secret = process.env.SESSION_COOKIE_SECRET;
  if (!token || !secret) return redirectToLogin(req);

  try {
    await jwtVerify(token, new TextEncoder().encode(secret), { algorithms: ["HS256"] });
    return NextResponse.next();
  } catch {
    return redirectToLogin(req);
  }
}

function redirectToLogin(req: NextRequest) {
  const url = new URL("/admin/login", req.url);
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/admin/:path*"],
};
