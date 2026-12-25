/**
 * Account report calculation — shared by the JSON API and the print page.
 * Opening balance is per payment mode with one shared opening date.
 */
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { getSettings } from "@/lib/settings";

export const ACCOUNT_MODES = ["CASH", "BANK", "BKASH"] as const;
export type AccountMode = (typeof ACCOUNT_MODES)[number];

export const ACCOUNT_MODE_LABELS_BN: Record<AccountMode, string> = {
  CASH: "নগদ",
  BANK: "ব্যাংক",
  BKASH: "বিকাশ",
};

const OPENING_KEYS: Record<AccountMode, string> = {
  CASH: "accounts_opening_cash",
  BANK: "accounts_opening_bank",
  BKASH: "accounts_opening_bkash",
};

export type AccountReportMode = {
  mode: AccountMode;
  label: string;
  opening: string;
  income: string;
  expense: string;
  closing: string;
};

export type AccountReportDay = {
  date: string;
  income: string;
  expense: string;
  balance: string;
};

export type AccountReport = {
  from: string;
  to: string;
  openingDate: string;
  opening: { cash: string; bank: string; bkash: string; total: string };
  totals: { income: string; expense: string; closing: string };
  modes: AccountReportMode[];
  days: AccountReportDay[];
};

export type AccountReportEntry = {
  id: number;
  voucherNo: string;
  entryDate: string;
  type: string;
  paymentMode: string;
  amount: string;
  remarks: string;
  headNameBn: string;
  subHeadNameBn: string;
};

type EntryRow = {
  entryDate: string;
  type: string;
  paymentMode: string;
  amount: Prisma.Decimal;
};

export async function getAccountReport(from: string, to: string): Promise<AccountReport> {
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

  const modes: AccountReportMode[] = ACCOUNT_MODES.map((mode) => {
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
      label: ACCOUNT_MODE_LABELS_BN[mode],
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
    AccountMode,
    AccountReportMode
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
  const days: AccountReportDay[] = [...dayMap.entries()]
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

  return {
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
  };
}

/** Detailed entries for the printable statement (opening date respected). */
export async function getAccountReportEntries(
  from: string,
  to: string,
  openingDate: string,
): Promise<AccountReportEntry[]> {
  const start = openingDate && openingDate > from ? openingDate : from;
  const rows = await db.accountEntry.findMany({
    where: { deletedAt: null, entryDate: { gte: start, lte: to } },
    include: {
      head: { select: { nameBn: true } },
      subHead: { select: { nameBn: true } },
    },
    orderBy: [{ entryDate: "asc" }, { id: "asc" }],
  });

  return rows.map((row) => ({
    id: row.id,
    voucherNo: row.voucherNo,
    entryDate: row.entryDate,
    type: row.type,
    paymentMode: row.paymentMode,
    amount: row.amount.toString(),
    remarks: row.remarks ?? "",
    headNameBn: row.head.nameBn,
    subHeadNameBn: row.subHead?.nameBn ?? "",
  }));
}
