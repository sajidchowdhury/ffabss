/**
 * Edge-safe JWT session helpers (no Node-only deps) — used by both the
 * middleware and the server-side auth module. PROJECT_PLAN.md §9:
 * JWT HS256 via jose, 8h expiry, httpOnly cookie.
 */
import { SignJWT, jwtVerify } from "jose";

export const SESSION_COOKIE = "fabss_session";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 8; // 8 hours

export type SessionPayload = {
  uid: number;
  role: string;
  name: string;
  email: string;
};

function getSecret(): Uint8Array {
  const secret = process.env.AUTH_SECRET;
  if (!secret && process.env.NODE_ENV === "production") {
    throw new Error("AUTH_SECRET must be set in production");
  }
  return new TextEncoder().encode(secret ?? "fabss-dev-secret-do-not-use-in-production");
}

export async function signSession(payload: SessionPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("8h")
    .sign(getSecret());
}

export async function verifySession(token: string | undefined | null): Promise<SessionPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getSecret());
    if (typeof payload.uid !== "number" || typeof payload.role !== "string") return null;
    return {
      uid: payload.uid,
      role: payload.role,
      name: typeof payload.name === "string" ? payload.name : "",
      email: typeof payload.email === "string" ? payload.email : "",
    };
  } catch {
    return null;
  }
}
