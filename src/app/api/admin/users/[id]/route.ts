/**
 * /api/admin/users/[id] — Super Admin only. Edit / activate / deactivate /
 * delete, with self- and last-super-admin protections. Activity-logged.
 */
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { hashPassword, requireRole } from "@/lib/auth";
import { firstZodError, userUpdateSchema } from "@/lib/validation";
import { getClientIp, logActivity } from "@/lib/activity";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ id: string }> };

async function parseId(context: RouteContext): Promise<number | null> {
  const { id } = await context.params;
  const parsed = Number(id);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

/** The target is the last active SUPER_ADMIN and the change would remove that status. */
async function wouldRemoveLastSuperAdmin(
  target: { id: number; role: string; isActive: boolean },
  change: { role?: string; isActive?: boolean },
): Promise<boolean> {
  if (target.role !== "SUPER_ADMIN") return false;
  const newRole = change.role ?? target.role;
  const newActive = change.isActive ?? target.isActive;
  if (newRole === "SUPER_ADMIN" && newActive) return false;

  const otherActiveSuperAdmins = await db.user.count({
    where: { role: "SUPER_ADMIN", isActive: true, id: { not: target.id } },
  });
  return otherActiveSuperAdmins === 0;
}

export async function PATCH(req: NextRequest, context: RouteContext) {
  const guard = await requireRole("users");
  if (!guard.ok) return guard.response;

  const id = await parseId(context);
  if (!id) return NextResponse.json({ error: "অবৈধ ব্যবহারকারী।" }, { status: 400 });

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "অনুরোধটি সঠিক নয়।" }, { status: 400 });
  }

  const parsed = userUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: firstZodError(parsed.error) }, { status: 400 });
  }

  const target = await db.user.findUnique({ where: { id }, select: { id: true, name: true, role: true, isActive: true } });
  if (!target) return NextResponse.json({ error: "ব্যবহারকারী পাওয়া যায়নি।" }, { status: 404 });

  const { name, email, password, role, isActive } = parsed.data;
  const change: { role?: string; isActive?: boolean } = {};
  if (role !== undefined) change.role = role;
  if (isActive !== undefined) change.isActive = isActive;

  if (target.id === guard.session.uid) {
    if (change.isActive === false) {
      return NextResponse.json({ error: "আপনি নিজেকে নিষ্ক্রিয় করতে পারবেন না।" }, { status: 400 });
    }
    if (change.role && change.role !== "SUPER_ADMIN") {
      return NextResponse.json({ error: "আপনি নিজের প্রধান প্রশাসক ভূমিকা বদলাতে পারবেন না।" }, { status: 400 });
    }
  }

  if (await wouldRemoveLastSuperAdmin(target, change)) {
    return NextResponse.json(
      { error: "শেষ সক্রিয় প্রধান প্রশাসককে অক্ষম বা ভূমিকা বদল করা যাবে না — আগে অন্য একজন সক্রিয় প্রধান প্রশাসক করুন।" },
      { status: 400 },
    );
  }

  if (email) {
    const normalized = email.toLowerCase();
    if (normalized !== (await db.user.findUnique({ where: { id } }))?.email) {
      const exists = await db.user.findUnique({ where: { email: normalized } });
      if (exists) {
        return NextResponse.json({ error: "এই ইমেইল দিয়ে ইতিমধ্যে একটি অ্যাকাউন্ট আছে।" }, { status: 409 });
      }
    }
  }

  const data: Record<string, unknown> = {};
  if (name !== undefined) data.name = name;
  if (email !== undefined) data.email = email.toLowerCase();
  if (role !== undefined) data.role = role;
  if (isActive !== undefined) data.isActive = isActive;
  if (password) data.passwordHash = await hashPassword(password);

  if (Object.keys(data).length === 0) {
    return NextResponse.json({ error: "পরিবর্তনের কিছু দেওয়া হয়নি।" }, { status: 400 });
  }

  await db.user.update({ where: { id }, data });

  const parts: string[] = [];
  if (name !== undefined && name !== target.name) parts.push("নাম");
  if (email !== undefined) parts.push("ইমেইল");
  if (role !== undefined && role !== target.role) parts.push("ভূমিকা");
  if (isActive !== undefined && isActive !== target.isActive) parts.push(isActive ? "সক্রিয়করণ" : "নিষ্ক্রিয়করণ");
  if (password) parts.push("পাসওয়ার্ড");

  await logActivity({
    userId: guard.session.uid,
    action: "USER_UPDATE",
    entityType: "user",
    entityId: id,
    description: `${guard.session.name} ${target.name}-এর তথ্য হালনাগাদ করেছেন (${parts.join(", ") || "সম্পাদনা"})`,
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest, context: RouteContext) {
  const guard = await requireRole("users");
  if (!guard.ok) return guard.response;

  const id = await parseId(context);
  if (!id) return NextResponse.json({ error: "অবৈধ ব্যবহারকারী।" }, { status: 400 });

  if (id === guard.session.uid) {
    return NextResponse.json({ error: "আপনি নিজেকে মুছে ফেলতে পারবেন না।" }, { status: 400 });
  }

  const target = await db.user.findUnique({ where: { id }, select: { id: true, name: true, email: true, role: true, isActive: true } });
  if (!target) return NextResponse.json({ error: "ব্যবহারকারী পাওয়া যায়নি।" }, { status: 404 });

  if (await wouldRemoveLastSuperAdmin(target, {})) {
    return NextResponse.json(
      { error: "শেষ সক্রিয় প্রধান প্রশাসককে মুছে ফেলা যাবে না — আগে অন্য একজন সক্রিয় প্রধান প্রশাসক করুন।" },
      { status: 400 },
    );
  }

  await db.user.delete({ where: { id } });
  await logActivity({
    userId: guard.session.uid,
    action: "USER_DELETE",
    entityType: "user",
    entityId: id,
    description: `${guard.session.name} ব্যবহারকারী মুছে ফেলেছেন: ${target.name} (${target.email})`,
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({ ok: true });
}
