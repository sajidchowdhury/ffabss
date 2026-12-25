/**
 * /api/admin/accounts/subheads/[id] — one sub-head operations.
 * GET    — sub-head detail.
 * PATCH  — name/code/description/order/status (parent head is immutable).
 * DELETE — blocked while entries exist; deactivate instead.
 * Capability: accounts. Activity-logged.
 */
import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { accountSubHeadPatchSchema, firstZodError } from "@/lib/validation";
import { serializeAccountSubHead } from "@/lib/accounts";
import { getClientIp, logActivity } from "@/lib/activity";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ id: string }> };

async function findSubHead(id: number) {
  return db.accountSubHead.findUnique({
    where: { id },
    include: {
      head: { select: { nameBn: true } },
      _count: { select: { entries: true } },
    },
  });
}

export async function GET(_req: NextRequest, context: RouteContext) {
  const guard = await requireRole("accounts");
  if (!guard.ok) return guard.response;

  const { id } = await context.params;
  const subHeadId = Number(id);
  if (!Number.isInteger(subHeadId) || subHeadId <= 0) {
    return NextResponse.json({ error: "সাব-হেডটি পাওয়া যায়নি।" }, { status: 404 });
  }

  const subHead = await findSubHead(subHeadId);
  if (!subHead) {
    return NextResponse.json({ error: "সাব-হেডটি পাওয়া যায়নি।" }, { status: 404 });
  }

  return NextResponse.json({ subhead: serializeAccountSubHead(subHead), headNameBn: subHead.head.nameBn });
}

export async function PATCH(req: NextRequest, context: RouteContext) {
  const guard = await requireRole("accounts");
  if (!guard.ok) return guard.response;
  const { session } = guard;

  const { id } = await context.params;
  const subHeadId = Number(id);
  if (!Number.isInteger(subHeadId) || subHeadId <= 0) {
    return NextResponse.json({ error: "সাব-হেডটি পাওয়া যায়নি।" }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "অনুরোধটি সঠিক নয়।" }, { status: 400 });
  }

  const parsed = accountSubHeadPatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: firstZodError(parsed.error) }, { status: 400 });
  }

  const existing = await findSubHead(subHeadId);
  if (!existing) {
    return NextResponse.json({ error: "সাব-হেডটি পাওয়া যায়নি।" }, { status: 404 });
  }

  try {
    const updated = await db.accountSubHead.update({
      where: { id: subHeadId },
      data: {
        nameBn: parsed.data.nameBn,
        code: parsed.data.code,
        description: parsed.data.description,
        sortOrder: parsed.data.sortOrder,
        isActive: parsed.data.isActive,
      },
      include: { _count: { select: { entries: true } } },
    });

    await logActivity({
      userId: session.uid,
      action: "ACCOUNT_SUBHEAD_UPDATE",
      entityType: "account_sub_head",
      entityId: updated.id,
      description: `${session.name} "${existing.head.nameBn}" খাতের "${existing.nameBn}" সাব-হেড হালনাগাদ করেছেন`,
      ipAddress: getClientIp(req),
    });

    return NextResponse.json({ ok: true, subhead: serializeAccountSubHead(updated) });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json(
        { error: "এই নামের সাব-হেড এই খাতে আগে থেকেই আছে — অন্য নাম দিন।" },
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
  const subHeadId = Number(id);
  if (!Number.isInteger(subHeadId) || subHeadId <= 0) {
    return NextResponse.json({ error: "সাব-হেডটি পাওয়া যায়নি।" }, { status: 404 });
  }

  const existing = await findSubHead(subHeadId);
  if (!existing) {
    return NextResponse.json({ error: "সাব-হেডটি পাওয়া যায়নি।" }, { status: 404 });
  }

  if (existing._count.entries > 0) {
    return NextResponse.json(
      { error: "এই সাব-হেডে এন্ট্রি আছে — মুছে ফেলা যাবে না। প্রয়োজনে সাব-হেডটি নিষ্ক্রিয় করুন।" },
      { status: 409 },
    );
  }

  try {
    await db.accountSubHead.delete({ where: { id: subHeadId } });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2003") {
      return NextResponse.json(
        { error: "এই সাব-হেড এখনো ব্যবহৃত হচ্ছে — মুছে ফেলা যাবে না।" },
        { status: 409 },
      );
    }
    throw error;
  }

  await logActivity({
    userId: session.uid,
    action: "ACCOUNT_SUBHEAD_DELETE",
    entityType: "account_sub_head",
    entityId: subHeadId,
    description: `${session.name} "${existing.head.nameBn}" খাতের "${existing.nameBn}" সাব-হেড মুছে ফেলেছেন`,
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({ ok: true });
}
