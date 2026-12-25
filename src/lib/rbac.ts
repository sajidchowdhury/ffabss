/**
 * Client-safe RBAC definitions (no DB imports) — PROJECT_PLAN.md §5.2.
 * Shared by server guards (lib/auth.ts), admin shell UI, and API handlers.
 */

export const ROLES = ["SUPER_ADMIN", "ADMIN", "EDITOR", "COMMITTEE_MANAGER", "COMPLAINT_MANAGER"] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABELS_BN: Record<Role, string> = {
  SUPER_ADMIN: "প্রধান প্রশাসক",
  ADMIN: "প্রশাসক",
  EDITOR: "সম্পাদক",
  COMMITTEE_MANAGER: "কমিটি ব্যবস্থাপক",
  COMPLAINT_MANAGER: "অভিযোগ ব্যবস্থাপক",
};

/** §5.2 permission matrix — capability → allowed roles. */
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
  accounts: ["SUPER_ADMIN", "ADMIN"],
  users: ["SUPER_ADMIN"],
  logs: ["SUPER_ADMIN", "ADMIN"],
} satisfies Record<string, readonly Role[]>;

export type Capability = keyof typeof CAPABILITIES;

export function can(role: string, capability: Capability): boolean {
  return (CAPABILITIES[capability] as readonly string[]).includes(role);
}
