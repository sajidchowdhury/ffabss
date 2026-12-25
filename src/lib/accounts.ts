/**
 * Shared accounting helpers (admin-only) — labels, serialization and queries.
 * Kept free of React so both route handlers and server components can use it.
 */
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";

export const ACCOUNT_TYPE_LABELS_BN: Record<string, string> = {
  INCOME: "আয়",
  EXPENSE: "ব্যয়",
};

export const PAYMENT_MODE_LABELS_BN: Record<string, string> = {
  CASH: "নগদ",
  BANK: "ব্যাংক",
  BKASH: "বিকাশ",
};

const headWithCounts = Prisma.validator<Prisma.AccountHeadDefaultArgs>()({
  include: { _count: { select: { subHeads: true, entries: true } } },
});

export type AccountHeadWithCounts = Prisma.AccountHeadGetPayload<typeof headWithCounts>;

export type AccountHeadRow = {
  id: number;
  type: string;
  nameBn: string;
  code: string;
  description: string;
  sortOrder: number;
  isActive: boolean;
  subHeadCount: number;
  entryCount: number;
};

export function serializeAccountHead(row: AccountHeadWithCounts): AccountHeadRow {
  return {
    id: row.id,
    type: row.type,
    nameBn: row.nameBn,
    code: row.code ?? "",
    description: row.description ?? "",
    sortOrder: row.sortOrder,
    isActive: row.isActive,
    subHeadCount: row._count.subHeads,
    entryCount: row._count.entries,
  };
}

export async function listAccountHeads(): Promise<AccountHeadRow[]> {
  const rows = await db.accountHead.findMany({
    ...headWithCounts,
    orderBy: [{ type: "asc" }, { sortOrder: "asc" }, { id: "asc" }],
  });
  return rows.map(serializeAccountHead);
}

const subHeadWithCount = Prisma.validator<Prisma.AccountSubHeadDefaultArgs>()({
  include: { _count: { select: { entries: true } } },
});

export type AccountSubHeadWithCount = Prisma.AccountSubHeadGetPayload<typeof subHeadWithCount>;

export type AccountSubHeadRow = {
  id: number;
  headId: number;
  nameBn: string;
  code: string;
  description: string;
  sortOrder: number;
  isActive: boolean;
  entryCount: number;
};

export function serializeAccountSubHead(row: AccountSubHeadWithCount): AccountSubHeadRow {
  return {
    id: row.id,
    headId: row.headId,
    nameBn: row.nameBn,
    code: row.code ?? "",
    description: row.description ?? "",
    sortOrder: row.sortOrder,
    isActive: row.isActive,
    entryCount: row._count.entries,
  };
}

export async function listAccountSubHeads(headId: number): Promise<AccountSubHeadRow[]> {
  const rows = await db.accountSubHead.findMany({
    ...subHeadWithCount,
    where: { headId },
    orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
  });
  return rows.map(serializeAccountSubHead);
}

const entryWithNames = Prisma.validator<Prisma.AccountEntryDefaultArgs>()({
  include: {
    head: { select: { nameBn: true } },
    subHead: { select: { nameBn: true } },
  },
});

export type AccountEntryWithNames = Prisma.AccountEntryGetPayload<typeof entryWithNames>;

export type AccountEntryRow = {
  id: number;
  voucherNo: string;
  type: string;
  headId: number;
  headNameBn: string;
  subHeadId: number | null;
  subHeadNameBn: string;
  amount: string;
  entryDate: string;
  remarks: string;
  paymentMode: string;
  createdAt: string;
  updatedAt: string;
};

export function serializeAccountEntry(row: AccountEntryWithNames): AccountEntryRow {
  return {
    id: row.id,
    voucherNo: row.voucherNo,
    type: row.type,
    headId: row.headId,
    headNameBn: row.head.nameBn,
    subHeadId: row.subHeadId,
    subHeadNameBn: row.subHead?.nameBn ?? "",
    amount: row.amount.toString(),
    entryDate: row.entryDate,
    remarks: row.remarks ?? "",
    paymentMode: row.paymentMode,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

/** Next voucher number per type and entry year: INC-2026-0001 / EXP-2026-0001. */
export async function nextVoucherNo(type: "INCOME" | "EXPENSE", entryDate: string): Promise<string> {
  const year = entryDate.slice(0, 4);
  const prefix = type === "INCOME" ? "INC" : "EXP";
  const last = await db.accountEntry.findFirst({
    where: { type, voucherNo: { startsWith: `${prefix}-${year}-` } },
    orderBy: { voucherNo: "desc" },
    select: { voucherNo: true },
  });
  const next = last ? Number(last.voucherNo.slice(-4)) + 1 : 1;
  return `${prefix}-${year}-${String(next).padStart(4, "0")}`;
}
