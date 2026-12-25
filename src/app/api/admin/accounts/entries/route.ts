/**
 * /api/admin/accounts/entries — income/expense vouchers.
 * GET  — paginated list with filters and a filtered amount total.
 * POST — create an entry. Type must match the selected head; voucher number
 *        is server-generated (INC-YYYY-NNNN / EXP-YYYY-NNNN).
 * Capability: accounts. Activity-logged.
 */
import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { firstZodError } from "@/lib/validation";
import { accountEntriesQueryWithTypeSchema, accountEntryCreateWithTypeSchema } from "@/lib/validation-accounts";
import { nextVoucherNo, serializeAccountEntry, PAYMENT_MODE_LABELS_BN } from "@/lib/accounts";
import { stripHtml } from "@/lib/sanitize";
import { getClientIp, logActivity } from "@/lib/activity";

export const runtime = "nodejs";

const entryInclude = {
  head: { select: { nameBn: true } },
  subHead: { select: { nameBn: true } },
} as const;

export async function GET(req: NextRequest) {
  const guard = await requireRole("accounts");
  if (!guard.ok) return guard.response;

  const parsed = accountEntriesQueryWithTypeSchema.safeParse(Object.fromEntries(new URL(req.url).searchParams));
  if (!parsed.success) {
    return NextResponse.json({ error: firstZodError(parsed.error) }, { status: 400 });
  }

  const { page, pageSize, ...filters } = parsed.data;
  const where: Prisma.AccountEntryWhereInput = { deletedAt: null };

  if (filters.type) where.type = filters.type;
  if (filters.headId) where.headId = filters.headId;
  if (filters.subHeadId) where.subHeadId = filters.subHeadId;
  if (filters.paymentMode) where.paymentMode = filters.paymentMode;
  if (filters.dateFrom || filters.dateTo) {
    where.entryDate = {
      ...(filters.dateFrom ? { gte: filters.dateFrom } : {}),
      ...(filters.dateTo ? { lte: filters.dateTo } : {}),
    };
  }
  if (filters.q) {
    where.OR = [
      { voucherNo: { contains: filters.q } },
      { remarks: { contains: filters.q } },
    ];
  }

  const [rows, total, aggregate] = await Promise.all([
    db.accountEntry.findMany({
      where,
      include: entryInclude,
      orderBy: [{ entryDate: "desc" }, { id: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    db.accountEntry.count({ where }),
    db.accountEntry.aggregate({ where, _sum: { amount: true } }),
  ]);

  return NextResponse.json({
    entries: rows.map(serializeAccountEntry),
    total,
    page,
    pageSize,
    totalAmount: aggregate._sum.amount?.toString() ?? "0",
  });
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

  const parsed = accountEntryCreateWithTypeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: firstZodError(parsed.error) }, { status: 400 });
  }

  const head = await db.accountHead.findUnique({
    where: { id: parsed.data.headId },
    select: { id: true, nameBn: true, type: true, isActive: true },
  });
  if (!head) {
    return NextResponse.json({ error: "খাতটি পাওয়া যায়নি।" }, { status: 404 });
  }
  if (head.type !== parsed.data.type) {
    return NextResponse.json(
      { error: "নির্বাচিত খাতটি এই এন্ট্রির ধরনের সঙ্গে মেলে না — সঠিক খাত দিন।" },
      { status: 400 },
    );
  }
  if (!head.isActive) {
    return NextResponse.json({ error: "নিষ্ক্রিয় খাতে এন্ট্রি করা যাবে না।" }, { status: 400 });
  }

  let subHead: { id: number; nameBn: string } | null = null;
  if (parsed.data.subHeadId) {
    const found = await db.accountSubHead.findUnique({
      where: { id: parsed.data.subHeadId },
      select: { id: true, headId: true, nameBn: true, isActive: true },
    });
    if (!found) {
      return NextResponse.json({ error: "সাব-হেডটি পাওয়া যায়নি।" }, { status: 404 });
    }
    if (found.headId !== head.id) {
      return NextResponse.json(
        { error: "নির্বাচিত সাব-হেডটি এই খাতের নিচে নয় — সঠিক সাব-হেড দিন।" },
        { status: 400 },
      );
    }
    if (!found.isActive) {
      return NextResponse.json({ error: "নিষ্ক্রিয় সাব-হেডে এন্ট্রি করা যাবে না।" }, { status: 400 });
    }
    subHead = found;
  }

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const voucherNo = await nextVoucherNo(head.type as "INCOME" | "EXPENSE", parsed.data.entryDate);
    try {
      const created = await db.accountEntry.create({
        data: {
          voucherNo,
          type: head.type,
          headId: head.id,
          subHeadId: subHead?.id ?? null,
          amount: parsed.data.amount,
          entryDate: parsed.data.entryDate,
          remarks: stripHtml(parsed.data.remarks ?? ""),
          paymentMode: parsed.data.paymentMode,
          createdById: session.uid,
        },
        include: entryInclude,
      });

      await logActivity({
        userId: session.uid,
        action: "ACCOUNT_ENTRY_CREATE",
        entityType: "account_entry",
        entityId: created.id,
        description: `${session.name} ${PAYMENT_MODE_LABELS_BN[parsed.data.paymentMode]} মাধ্যমে ${voucherNo} ভাউচারে "${head.nameBn}" খাতে ${parsed.data.amount} টাকার ${head.type === "INCOME" ? "আয়" : "ব্যয়"} এন্ট্রি করেছেন`,
        ipAddress: getClientIp(req),
      });

      return NextResponse.json({ ok: true, entry: serializeAccountEntry(created) }, { status: 201 });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        if (attempt < 2) continue;
        return NextResponse.json(
          { error: "ভাউচার নম্বর তৈরি করা যায়নি — আবার চেষ্টা করুন।" },
          { status: 409 },
        );
      }
      throw error;
    }
  }

  return NextResponse.json({ error: "এন্ট্রি সংরক্ষণ করা যায়নি।" }, { status: 500 });
}
