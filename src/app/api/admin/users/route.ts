/**
 * /api/admin/users — Super Admin only (§5.2). List + create, activity-logged.
 */
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { hashPassword, requireRole } from "@/lib/auth";
import { firstZodError, userCreateSchema } from "@/lib/validation";
import { getClientIp, logActivity } from "@/lib/activity";

export const runtime = "nodejs";

export async function GET() {
  const guard = await requireRole("users");
  if (!guard.ok) return guard.response;

  const users = await db.user.findMany({
    orderBy: { id: "asc" },
    select: { id: true, name: true, email: true, role: true, isActive: true, lastLoginAt: true, createdAt: true },
  });
  return NextResponse.json({ users });
}

export async function POST(req: NextRequest) {
  const guard = await requireRole("users");
  if (!guard.ok) return guard.response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "অনুরোধটি সঠিক নয়।" }, { status: 400 });
  }

  const parsed = userCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: firstZodError(parsed.error) }, { status: 400 });
  }

  const email = parsed.data.email.toLowerCase();
  const exists = await db.user.findUnique({ where: { email } });
  if (exists) {
    return NextResponse.json({ error: "এই ইমেইল দিয়ে ইতিমধ্যে একটি অ্যাকাউন্ট আছে।" }, { status: 409 });
  }

  const user = await db.user.create({
    data: {
      name: parsed.data.name,
      email,
      passwordHash: await hashPassword(parsed.data.password),
      role: parsed.data.role,
      isActive: parsed.data.isActive,
    },
  });

  await logActivity({
    userId: guard.session.uid,
    action: "USER_CREATE",
    entityType: "user",
    entityId: user.id,
    description: `${guard.session.name} নতুন ব্যবহারকারী যোগ করেছেন: ${user.name} (${user.role})`,
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({ ok: true, user: { id: user.id, name: user.name } }, { status: 201 });
}
