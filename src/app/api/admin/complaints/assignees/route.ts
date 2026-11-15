/**
 * /api/admin/complaints/assignees — §S12-b assignment helper.
 * GET — minimal roster (id, name, role) of ACTIVE staff eligible for
 *       complaint assignment. Deliberately separate from /api/admin/users
 *       (Super-Admin only): complaint handlers must be able to assign
 *       without gaining the users capability — no emails exposed here.
 * Capability: complaints.
 */
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { ROLE_LABELS_BN, type Role } from "@/lib/rbac";

export const runtime = "nodejs";

const ASSIGNABLE_ROLES: Role[] = ["SUPER_ADMIN", "ADMIN", "COMPLAINT_MANAGER"];

export async function GET() {
  const guard = await requireRole("complaints");
  if (!guard.ok) return guard.response;

  const users = await db.user.findMany({
    where: { isActive: true, role: { in: ASSIGNABLE_ROLES } },
    orderBy: [{ role: "asc" }, { name: "asc" }],
    select: { id: true, name: true, role: true },
  });

  return NextResponse.json({
    assignees: users.map((user) => ({ id: user.id, name: user.name, role: user.role, roleLabelBn: ROLE_LABELS_BN[user.role as Role] })),
  });
}
