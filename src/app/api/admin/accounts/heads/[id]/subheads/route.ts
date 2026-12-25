/**
 * /api/admin/accounts/heads/[id]/subheads — sub-heads under one head.
 * GET  — head summary + sub-heads in display order with entry counts.
 * POST — create a sub-head (unique name within the head).
 * Capability: accounts. Activity-logged.
 */
import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { accountSubHeadCreateSchema, firstZodError } from "@/lib/validation";
import { listAccountSubHeads, serializeAccountSubHead } from "@/lib/accounts";
import { getClientIp, logActivity } from "@/lib/activity";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, context: RouteContext) {
  const guard = await requireRole("accounts");
  if (!guard.ok) return guard.response;

  const { id } = await context.params;
  const headId = Number(id);
  if (!Number.isInteger(headId) || headId <= 0) {
    return NextResponse.json({ error: "খাতটি পাওয়া যায়নি।" }, { status: 404 });
  }

  const head = await db.accountHead.findUnique({
    where: { id: headId },
    select: { id: true, nameBn: true, type: true, isActive: true },
  });
  if (!head) {
    return NextResponse.json({ error: "খাতটি পাওয়া যায়নি।" }, { status: 404 });
  }

  const subheads = await listAccountSubHeads(headId);
  return NextResponse.json({ head, subheads });
}

export async function POST(req: NextRequest, context: RouteContext) {
  const guard = await requireRole("accounts");
  if (!guard.ok) return guard.response;
  const { session } = guard;

  const { id } = await context.params;
  const headId = Number(id);
  if (!Number.isInteger(headId) || headId <= 0) {
    return NextResponse.json({ error: "খাতটি পাওয়া যায়নি।" }, { status: 404 });
  }

  const head = await db.accountHead.findUnique({
    where: { id: headId },
    select: { id: true, nameBn: true },
  });
  if (!head) {
    return NextResponse.json({ error: "খাতটি পাওয়া যায়নি।" }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "অনুরোধটি সঠিক নয়।" }, { status: 400 });
  }

  // The head comes from the URL; a body headId can never reparent the row.
  const parsed = accountSubHeadCreateSchema.safeParse({ ...(body as object), headId });
  if (!parsed.success) {
    return NextResponse.json({ error: firstZodError(parsed.error) }, { status: 400 });
  }

  const last = await db.accountSubHead.findFirst({
    where: { headId },
    orderBy: { sortOrder: "desc" },
    select: { sortOrder: true },
  });

  try {
    const created = await db.accountSubHead.create({
      data: {
        headId,
        nameBn: parsed.data.nameBn,
        code: parsed.data.code,
        description: parsed.data.description,
        sortOrder: parsed.data.sortOrder > 0 ? parsed.data.sortOrder : (last?.sortOrder ?? 0) + 1,
        isActive: parsed.data.isActive,
      },
      include: { _count: { select: { entries: true } } },
    });

    await logActivity({
      userId: session.uid,
      action: "ACCOUNT_SUBHEAD_CREATE",
      entityType: "account_sub_head",
      entityId: created.id,
      description: `${session.name} "${head.nameBn}" খাতের নিচে নতুন সাব-হেড যোগ করেছেন — "${created.nameBn}"`,
      ipAddress: getClientIp(req),
    });

    return NextResponse.json({ ok: true, subhead: serializeAccountSubHead(created) }, { status: 201 });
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
