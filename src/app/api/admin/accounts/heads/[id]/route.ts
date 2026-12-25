/**
 * /api/admin/accounts/heads/[id] — one head operations.
 * GET    — head detail with counts.
 * PATCH  — name/code/description/order/status (type is immutable).
 * DELETE — blocked while sub-heads or entries exist; deactivate instead.
 * Capability: accounts. Activity-logged.
 */
import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { accountHeadPatchSchema, firstZodError } from "@/lib/validation";
import { serializeAccountHead } from "@/lib/accounts";
import { getClientIp, logActivity } from "@/lib/activity";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ id: string }> };

const includeCounts = { _count: { select: { subHeads: true, entries: true } } } as const;

async function findHead(id: number) {
  return db.accountHead.findUnique({ where: { id }, include: includeCounts });
}

export async function GET(_req: NextRequest, context: RouteContext) {
  const guard = await requireRole("accounts");
  if (!guard.ok) return guard.response;

  const { id } = await context.params;
  const headId = Number(id);
  if (!Number.isInteger(headId) || headId <= 0) {
    return NextResponse.json({ error: "খাতটি পাওয়া যায়নি।" }, { status: 404 });
  }

  const head = await findHead(headId);
  if (!head) {
    return NextResponse.json({ error: "খাতটি পাওয়া যায়নি।" }, { status: 404 });
  }

  return NextResponse.json({ head: serializeAccountHead(head) });
}

export async function PATCH(req: NextRequest, context: RouteContext) {
  const guard = await requireRole("accounts");
  if (!guard.ok) return guard.response;
  const { session } = guard;

  const { id } = await context.params;
  const headId = Number(id);
  if (!Number.isInteger(headId) || headId <= 0) {
    return NextResponse.json({ error: "খাতটি পাওয়া যায়নি।" }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "অনুরোধটি সঠিক নয়।" }, { status: 400 });
  }

  const parsed = accountHeadPatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: firstZodError(parsed.error) }, { status: 400 });
  }

  const existing = await findHead(headId);
  if (!existing) {
    return NextResponse.json({ error: "খাতটি পাওয়া যায়নি।" }, { status: 404 });
  }

  try {
    const updated = await db.accountHead.update({
      where: { id: headId },
      data: {
        nameBn: parsed.data.nameBn,
        code: parsed.data.code,
        description: parsed.data.description,
        sortOrder: parsed.data.sortOrder,
        isActive: parsed.data.isActive,
      },
      include: includeCounts,
    });

    await logActivity({
      userId: session.uid,
      action: "ACCOUNT_HEAD_UPDATE",
      entityType: "account_head",
      entityId: updated.id,
      description: `${session.name} "${existing.nameBn}" খাত হালনাগাদ করেছেন`,
      ipAddress: getClientIp(req),
    });

    return NextResponse.json({ ok: true, head: serializeAccountHead(updated) });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json(
        { error: "এই নামের খাত এই ধরনে আগে থেকেই আছে — অন্য নাম দিন।" },
        { status: 409 },
      );
    }
    throw error;
  }
}

export async function DELETE(req: NextRequest, context: RouteContext) {
  const guard = await requireRole("accounts");
  if (!guard.ok) return guard.response;
  const { session } = guard;

  const { id } = await context.params;
  const headId = Number(id);
  if (!Number.isInteger(headId) || headId <= 0) {
    return NextResponse.json({ error: "খাতটি পাওয়া যায়নি।" }, { status: 404 });
  }

  const existing = await findHead(headId);
  if (!existing) {
    return NextResponse.json({ error: "খাতটি পাওয়া যায়নি।" }, { status: 404 });
  }

  if (existing._count.subHeads > 0 || existing._count.entries > 0) {
    return NextResponse.json(
      {
        error:
          existing._count.entries > 0
            ? "এই খাতে এন্ট্রি আছে — মুছে ফেলা যাবে না। প্রয়োজনে খাতটি নিষ্ক্রিয় করুন।"
            : "এই খাতের নিচে সাব-হেড আছে — আগে সাব-হেড সরান বা খাতটি নিষ্ক্রিয় করুন।",
      },
      { status: 409 },
    );
  }

  try {
    await db.accountHead.delete({ where: { id: headId } });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2003") {
      return NextResponse.json(
        { error: "এই খাত এখনো ব্যবহৃত হচ্ছে — মুছে ফেলা যাবে না।" },
        { status: 409 },
      );
    }
    throw error;
  }

  await logActivity({
    userId: session.uid,
    action: "ACCOUNT_HEAD_DELETE",
    entityType: "account_head",
    entityId: headId,
    description: `${session.name} "${existing.nameBn}" খাত মুছে ফেলেছেন`,
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({ ok: true });
}
