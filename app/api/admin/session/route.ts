import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { verifyFirebaseIdToken } from "@/lib/auth/firebase-verify";
import { createSessionCookie, sessionCookieOptions } from "@/lib/auth/session";
import { getDb } from "@/lib/db/client";
import { adminUsers } from "@/lib/db/schema";

// POST  { idToken } → verifies Firebase token, looks up admin_users row,
//                     mints our session cookie
// DELETE              → clears the session cookie (logout)
export const runtime = "nodejs";

export async function POST(req: Request) {
  const projectId = process.env.FIREBASE_PROJECT_ID;
  if (!projectId) {
    return NextResponse.json({ error: "server misconfigured" }, { status: 500 });
  }

  let body: { idToken?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid json" }, { status: 400 });
  }
  if (!body.idToken) return NextResponse.json({ error: "missing idToken" }, { status: 400 });

  let payload;
  try {
    payload = await verifyFirebaseIdToken(body.idToken, projectId);
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err);
    console.error("[admin/session] token verify failed:", reason);
    const body = process.env.NODE_ENV === "production"
      ? { error: "invalid token" }
      : { error: "invalid token", reason };
    return NextResponse.json(body, { status: 401 });
  }

  const uid = String(payload.sub);
  const db = await getDb();
  const admin = await db.query.adminUsers.findFirst({ where: eq(adminUsers.firebaseUid, uid) });
  if (!admin) {
    return NextResponse.json({ error: "not an admin — your account isn't authorised" }, { status: 403 });
  }
  if (admin.disabled) {
    return NextResponse.json({ error: "account disabled" }, { status: 403 });
  }

  const token = await createSessionCookie({
    uid,
    email:       admin.email,
    role:        admin.role,
    displayName: admin.displayName ?? undefined,
  });

  const store = await cookies();
  store.set({ ...sessionCookieOptions(), value: token });

  return NextResponse.json({ ok: true, role: admin.role });
}

export async function DELETE() {
  const store = await cookies();
  store.set({ ...sessionCookieOptions(), value: "", maxAge: 0 });
  return NextResponse.json({ ok: true });
}
