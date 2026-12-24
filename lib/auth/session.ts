import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";

// After Firebase verifies the user client-side, we POST the ID token to
// /api/admin/session which verifies it server-side and mints a short-lived
// HMAC session cookie. All subsequent admin requests use the cookie — no
// Firebase SDK round-trip per request.

export const SESSION_COOKIE = "dt_admin_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

export interface AdminSession {
  uid: string;
  email: string;
  role?: "super-admin" | "admin" | "editor";
  displayName?: string;
}

function getSecret(): Uint8Array {
  const raw = process.env.SESSION_COOKIE_SECRET;
  if (!raw) throw new Error("SESSION_COOKIE_SECRET not set");
  return new TextEncoder().encode(raw);
}

export async function createSessionCookie(session: AdminSession): Promise<string> {
  return new SignJWT({ ...session })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(getSecret());
}

export async function readSession(): Promise<AdminSession | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getSecret(), { algorithms: ["HS256"] });
    return {
      uid: String(payload.uid),
      email: String(payload.email),
      role: payload.role as AdminSession["role"],
      displayName: typeof payload.displayName === "string" ? payload.displayName : undefined,
    };
  } catch {
    return null;
  }
}

export function sessionCookieOptions() {
  return {
    name: SESSION_COOKIE,
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  };
}
