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
