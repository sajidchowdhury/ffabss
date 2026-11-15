/**
 * Server-side auth core — PROJECT_PLAN.md §5.2 (RBAC matrix) + §9 (security).
 * bcrypt hashing, cookie helpers, DB-backed session, requireRole() guard.
 */
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { compare, hash } from "bcryptjs";
import { db } from "@/lib/db";
import { SESSION_COOKIE, SESSION_MAX_AGE_SECONDS, signSession, verifySession, type SessionPayload } from "@/lib/jwt";

export const BCRYPT_ROUNDS = 10;

export const ROLES = ["SUPER_ADMIN", "ADMIN", "EDITOR", "COMMITTEE_MANAGER", "COMPLAINT_MANAGER"] as const;
export type Role = (typeof ROLES)[number];

export type SessionUser = SessionPayload;

// §5.2 permission matrix — capability → allowed roles.
export const CAPABILITIES = {
  dashboard: ROLES,
  homepage: ["SUPER_ADMIN", "ADMIN", "EDITOR"],
  about: ["SUPER_ADMIN", "ADMIN", "EDITOR"],
  notices: ["SUPER_ADMIN", "ADMIN", "EDITOR"],
  committees: ["SUPER_ADMIN", "ADMIN", "COMMITTEE_MANAGER"],
  members: ["SUPER_ADMIN", "ADMIN", "COMMITTEE_MANAGER"],
  complaints: ["SUPER_ADMIN", "ADMIN", "COMPLAINT_MANAGER"],
  media: ROLES,
  settings: ["SUPER_ADMIN", "ADMIN"],
  users: ["SUPER_ADMIN"],
  logs: ["SUPER_ADMIN", "ADMIN"],
} satisfies Record<string, readonly Role[]>;

export type Capability = keyof typeof CAPABILITIES;

export function can(role: Role | string, capability: Capability): boolean {
  return (CAPABILITIES[capability] as readonly string[]).includes(role);
}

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
