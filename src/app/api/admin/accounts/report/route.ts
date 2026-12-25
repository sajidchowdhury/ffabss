/**
 * /api/admin/accounts/report — date-wise income/expense statement.
 * Opening balance is per payment mode (নগদ / ব্যাংক / বিকাশ) with one shared
 * opening date. Entries before the opening date are ignored.
 * Capability: accounts.
 */
import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { firstZodError } from "@/lib/validation";
import { accountReportRangeSchema } from "@/lib/validation-accounts";
import { getSettings } from "@/lib/settings";

export const runtime = "nodejs";

const MODES = ["CASH", "BANK", "BKASH"] as const;
type Mode = (typeof MODES)[number];

const MODE_LABELS: Record<Mode, string> = {
  CASH: "নগদ",
  BANK: "ব্যাংক",
  BKASH: "বিকাশ",
};

const OPENING_KEYS: Record<Mode, string> = {
  CASH: "accounts_opening_cash",
  BANK: "accounts_opening_bank",
  BKASH: "accounts_opening_bkash",
};

type EntryRow = {
  entryDate: string;
  type: string;
  paymentMode: string;
  amount: Prisma.Decimal;
};

export async function GET(req: NextRequest) {
  const guard = await requireRole("accounts");
  if (!guard.ok) return guard.response;

  const parsed = accountReportRangeSchema.safeParse(Object.fromEntries(new URL(req.url).searchParams));
  if (!parsed.success) {
    return NextResponse.json({ error: firstZodError(parsed.error) }, { status: 400 });
  }

  const { from, to } = parsed.data;
  const settings = await getSettings();
  const openingDate = settings.accounts_opening_date?.trim() || "";

  const rows: EntryRow[] = await db.accountEntry.findMany({
    where: {
      deletedAt: null,
      entryDate: {
        lte: to,
        ...(openingDate ? { gte: openingDate } : {}),
      },
    },
    select: { entryDate: true, type: true, paymentMode: true, amount: true },
    orderBy: { entryDate: "asc" },
  });

  const zero = new Prisma.Decimal(0);
  const sum = (predicate: (row: EntryRow) => boolean): Prisma.Decimal =>
    rows.reduce((acc, row) => (predicate(row) ? acc.plus(row.amount) : acc), zero);

  const modes = MODES.map((mode) => {
    const openingBalance = new Prisma.Decimal(settings[OPENING_KEYS[mode]] || "0");
    const beforeIncome = sum(
      (row) => row.paymentMode === mode && row.type === "INCOME" && row.entryDate < from,
    );
    const beforeExpense = sum(
      (row) => row.paymentMode === mode && row.type === "EXPENSE" && row.entryDate < from,
    );
    const opening = openingBalance.plus(beforeIncome).minus(beforeExpense);

    const income = sum(
      (row) =>
        row.paymentMode === mode &&
        row.type === "INCOME" &&
        row.entryDate >= from &&
        row.entryDate <= to,
    );
    const expense = sum(
      (row) =>
        row.paymentMode === mode &&
        row.type === "EXPENSE" &&
        row.entryDate >= from &&
        row.entryDate <= to,
    );
    const closing = opening.plus(income).minus(expense);

    return {
      mode,
      label: MODE_LABELS[mode],
      opening: opening.toString(),
      income: income.toString(),
      expense: expense.toString(),
      closing: closing.toString(),
    };
  });

  const totalOpening = modes.reduce((acc, mode) => acc.plus(mode.opening), zero);
  const totalIncome = modes.reduce((acc, mode) => acc.plus(mode.income), zero);
  const totalExpense = modes.reduce((acc, mode) => acc.plus(mode.expense), zero);
  const totalClosing = totalOpening.plus(totalIncome).minus(totalExpense);

  const byMode = Object.fromEntries(modes.map((mode) => [mode.mode, mode])) as Record<
    Mode,
    (typeof modes)[number]
  >;

  const dayMap = new Map<string, { income: Prisma.Decimal; expense: Prisma.Decimal }>();
  for (const row of rows) {
    if (row.entryDate < from || row.entryDate > to) continue;
    const day = dayMap.get(row.entryDate) ?? { income: zero, expense: zero };
    if (row.type === "INCOME") day.income = day.income.plus(row.amount);
    else if (row.type === "EXPENSE") day.expense = day.expense.plus(row.amount);
    dayMap.set(row.entryDate, day);
  }

  let running = totalOpening;
  const days = [...dayMap.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, day]) => {
      running = running.plus(day.income).minus(day.expense);
      return {
        date,
        income: day.income.toString(),
        expense: day.expense.toString(),
        balance: running.toString(),
      };
    });

  return NextResponse.json({
    from,
    to,
    openingDate,
    opening: {
      cash: byMode.CASH.opening,
      bank: byMode.BANK.opening,
      bkash: byMode.BKASH.opening,
      total: totalOpening.toString(),
    },
    totals: {
      income: totalIncome.toString(),
      expense: totalExpense.toString(),
      closing: totalClosing.toString(),
    },
    modes,
    days,
  });
}
