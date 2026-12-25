/**
 * /api/admin/accounts/entries/[id] — one income/expense entry.
 * GET    — entry detail.
 * PATCH  — edit. Voucher number and INCOME/EXPENSE type are immutable.
 * DELETE — soft delete (deletedAt/deletedById); reports and lists exclude it.
 * Capability: accounts. Activity-logged.
 */
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { accountEntryPatchSchema, firstZodError } from "@/lib/validation";
import { serializeAccountEntry } from "@/lib/accounts";
import { stripHtml } from "@/lib/sanitize";
import { getClientIp, logActivity } from "@/lib/activity";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ id: string }> };

const entryInclude = {
  head: { select: { id: true, nameBn: true } },
  subHead: { select: { id: true, nameBn: true } },
} as const;

async function findEntry(id: number) {
  return db.accountEntry.findFirst({
    where: { id, deletedAt: null },
    include: entryInclude,
  });
}

export async function GET(_req: NextRequest, context: RouteContext) {
  const guard = await requireRole("accounts");
  if (!guard.ok) return guard.response;

  const { id } = await context.params;
  const entryId = Number(id);
  if (!Number.isInteger(entryId) || entryId <= 0) {
    return NextResponse.json({ error: "এন্ট্রিটি পাওয়া যায়নি।" }, { status: 404 });
  }

  const entry = await findEntry(entryId);
  if (!entry) {
    return NextResponse.json({ error: "এন্ট্রিটি পাওয়া যায়নি।" }, { status: 404 });
  }

  return NextResponse.json({ entry: serializeAccountEntry(entry) });
}

export async function PATCH(req: NextRequest, context: RouteContext) {
  const guard = await requireRole("accounts");
  if (!guard.ok) return guard.response;
  const { session } = guard;

  const { id } = await context.params;
  const entryId = Number(id);
  if (!Number.isInteger(entryId) || entryId <= 0) {
    return NextResponse.json({ error: "এন্ট্রিটি পাওয়া যায়নি।" }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "অনুরোধটি সঠিক নয়।" }, { status: 400 });
  }

  const parsed = accountEntryPatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: firstZodError(parsed.error) }, { status: 400 });
  }

  const existing = await findEntry(entryId);
  if (!existing) {
    return NextResponse.json({ error: "এন্ট্রিটি পাওয়া যায়নি।" }, { status: 404 });
  }

  // Head: only validate active/type when it actually changes.
  let newHead = existing.head;
  if (parsed.data.headId !== undefined && parsed.data.headId !== existing.headId) {
    const head = await db.accountHead.findUnique({
      where: { id: parsed.data.headId },
      select: { id: true, nameBn: true, type: true, isActive: true },
    });
    if (!head) {
      return NextResponse.json({ error: "খাতটি পাওয়া যায়নি।" }, { status: 404 });
    }
    if (head.type !== existing.type) {
      return NextResponse.json(
        { error: "নির্বাচিত খাতটি এই এন্ট্রির ধরনের সঙ্গে মেলে না — সঠিক খাত দিন।" },
        { status: 400 },
      );
    }
    if (!head.isActive) {
      return NextResponse.json({ error: "নিষ্ক্রিয় খাতে এন্ট্রি করা যাবে না।" }, { status: 400 });
    }
    newHead = head;
  }

  // Sub-head: validate active when it changes; keep an unchanged inactive one.
  let newSubHeadId: number | null;
  if (parsed.data.subHeadId !== undefined) {
    if (parsed.data.subHeadId === null) {
      newSubHeadId = null;
    } else {
      const subHead = await db.accountSubHead.findUnique({
        where: { id: parsed.data.subHeadId },
        select: { id: true, headId: true, nameBn: true, isActive: true },
      });
      if (!subHead) {
        return NextResponse.json({ error: "সাব-হেডটি পাওয়া যায়নি।" }, { status: 404 });
      }
      if (subHead.headId !== newHead.id) {
        return NextResponse.json(
          { error: "নির্বাচিত সাব-হেডটি এই খাতের নিচে নয় — সঠিক সাব-হেড দিন।" },
          { status: 400 },
        );
      }
      if (!subHead.isActive && subHead.id !== existing.subHeadId) {
        return NextResponse.json({ error: "নিষ্ক্রিয় সাব-হেডে এন্ট্রি করা যাবে না।" }, { status: 400 });
      }
      newSubHeadId = subHead.id;
    }
  } else if (newHead.id !== existing.headId) {
    // Head changed without a new sub-head: the old sub-head no longer belongs.
    newSubHeadId = null;
  } else {
    newSubHeadId = existing.subHeadId;
  }

  const updated = await db.accountEntry.update({
    where: { id: entryId },
    data: {
      headId: newHead.id,
      subHeadId: newSubHeadId,
      amount: parsed.data.amount ?? existing.amount,
      entryDate: parsed.data.entryDate ?? existing.entryDate,
      remarks: parsed.data.remarks !== undefined ? stripHtml(parsed.data.remarks) : existing.remarks,
      paymentMode: parsed.data.paymentMode ?? existing.paymentMode,
    },
    include: entryInclude,
  });

  await logActivity({
    userId: session.uid,
    action: "ACCOUNT_ENTRY_UPDATE",
    entityType: "account_entry",
    entityId: updated.id,
    description: `${session.name} ${existing.voucherNo} ভাউচার হালনাগাদ করেছেন — ${existing.amount.toString()} টাকা থেকে ${updated.amount.toString()} টাকা`,
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({ ok: true, entry: serializeAccountEntry(updated) });
}

export async function DELETE(req: NextRequest, context: RouteContext) {
  const guard = await requireRole("accounts");
  if (!guard.ok) return guard.response;
  const { session } = guard;

  const { id } = await context.params;
  const entryId = Number(id);
  if (!Number.isInteger(entryId) || entryId <= 0) {
    return NextResponse.json({ error: "এন্ট্রিটি পাওয়া যায়নি।" }, { status: 404 });
  }

  const existing = await findEntry(entryId);
  if (!existing) {
    return NextResponse.json({ error: "এন্ট্রিটি পাওয়া যায়নি।" }, { status: 404 });
  }

  await db.accountEntry.update({
    where: { id: entryId },
    data: { deletedAt: new Date(), deletedById: session.uid },
  });

  await logActivity({
    userId: session.uid,
    action: "ACCOUNT_ENTRY_DELETE",
    entityType: "account_entry",
    entityId: entryId,
    description: `${session.name} ${existing.voucherNo} ভাউচার মুছে ফেলেছেন — ${existing.amount.toString()} টাকা`,
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({ ok: true });
}
