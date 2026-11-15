/**
 * Server-side auth core — PROJECT_PLAN.md §5.2 (RBAC matrix) + §9 (security).
 * bcrypt hashing, cookie helpers, DB-backed session, requireRole() guard.
 */
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { compare, hash } from "bcryptjs";
import { db } from "@/lib/db";
import { SESSION_COOKIE, SESSION_MAX_AGE_SECONDS, signSession, verifySession, type SessionPayload } from "@/lib/jwt";
import { CAPABILITIES, can, ROLES, type Capability, type Role } from "@/lib/rbac";

export const BCRYPT_ROUNDS = 10;

export { ROLES, CAPABILITIES, can };
export type { Role, Capability };

export type SessionUser = SessionPayload;

export async function hashPassword(plain: string): Promise<string> {
  return hash(plain, BCRYPT_ROUNDS);
}

export async function verifyPassword(plain: string, passwordHash: string): Promise<boolean> {
  return compare(plain, passwordHash);
}

/** Issue the session cookie (route handlers only). */
export async function createSessionCookie(payload: SessionPayload): Promise<void> {
  const token = await signSession(payload);
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: SESSION_MAX_AGE_SECONDS,
    path: "/",
  });
}

export async function clearSessionCookie(): Promise<void> {
  const store = await cookies();
  store.set(SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 0,
    path: "/",
  });
}

/**
 * Read + verify the session, then re-check the user's active flag in the DB
 * (§9: server-side re-check of user active flag on every request).
 */
export async function getSession(): Promise<SessionUser | null> {
  const store = await cookies();
  const payload = await verifySession(store.get(SESSION_COOKIE)?.value);
  if (!payload) return null;
  const user = await db.user.findUnique({ where: { id: payload.uid }, select: { id: true, isActive: true, role: true, name: true, email: true } });
  if (!user || !user.isActive) return null;
  return { uid: user.id, role: user.role, name: user.name, email: user.email };
}

export type AuthResult =
  | { ok: true; session: SessionUser }
  | { ok: false; response: NextResponse };

/**
 * Server-side RBAC guard for every /api/admin/* handler (§5.2).
 * 401 when unauthenticated, 403 when role lacks the capability.
 */
export async function requireRole(capability: Capability): Promise<AuthResult> {
  const session = await getSession();
  if (!session) {
    return {
      ok: false,
      response: NextResponse.json({ error: "অনুমতি নেই — আগে লগইন করুন।" }, { status: 401 }),
    };
  }
  if (!can(session.role, capability)) {
    return {
      ok: false,
      response: NextResponse.json({ error: "এই কাজের অনুমতি আপনার নেই।" }, { status: 403 }),
    };
  }
  return { ok: true, session };
}
