/**
 * /api/admin/accounts/heads — income/expense head masters.
 * GET  — all heads in display order with sub-head and entry counts.
 * POST — create a head (unique name per type; appends to the end by default).
 * Capability: accounts. Activity-logged.
 */
import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { accountHeadCreateSchema, firstZodError } from "@/lib/validation";
import { ACCOUNT_TYPE_LABELS_BN, listAccountHeads, serializeAccountHead } from "@/lib/accounts";
import { getClientIp, logActivity } from "@/lib/activity";

export const runtime = "nodejs";

export async function GET() {
  const guard = await requireRole("accounts");
  if (!guard.ok) return guard.response;

  const heads = await listAccountHeads();
  return NextResponse.json({ heads });
}

export async function POST(req: NextRequest) {
  const guard = await requireRole("accounts");
  if (!guard.ok) return guard.response;
  const { session } = guard;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "অনুরোধটি সঠিক নয়।" }, { status: 400 });
  }

  const parsed = accountHeadCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: firstZodError(parsed.error) }, { status: 400 });
  }

  const last = await db.accountHead.findFirst({
    where: { type: parsed.data.type },
    orderBy: { sortOrder: "desc" },
    select: { sortOrder: true },
  });

  try {
    const created = await db.accountHead.create({
      data: {
        type: parsed.data.type,
        nameBn: parsed.data.nameBn,
        code: parsed.data.code,
        description: parsed.data.description,
        sortOrder: parsed.data.sortOrder > 0 ? parsed.data.sortOrder : (last?.sortOrder ?? 0) + 1,
        isActive: parsed.data.isActive,
      },
      include: { _count: { select: { subHeads: true, entries: true } } },
    });

    await logActivity({
      userId: session.uid,
      action: "ACCOUNT_HEAD_CREATE",
      entityType: "account_head",
      entityId: created.id,
      description: `${session.name} নতুন ${ACCOUNT_TYPE_LABELS_BN[created.type]} খাত যোগ করেছেন — "${created.nameBn}"`,
      ipAddress: getClientIp(req),
    });

    return NextResponse.json({ ok: true, head: serializeAccountHead(created) }, { status: 201 });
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
