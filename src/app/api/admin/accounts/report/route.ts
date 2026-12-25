/**
 * /api/admin/accounts/report — date-wise income/expense statement.
 * Opening balance is per payment mode (নগদ / ব্যাংক / বিকাশ) with one shared
 * opening date. Entries before the opening date are ignored.
 * Capability: accounts.
 */
import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { firstZodError } from "@/lib/validation";
import { accountReportRangeSchema } from "@/lib/validation-accounts";
import { getAccountReport } from "@/lib/account-report";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const guard = await requireRole("accounts");
  if (!guard.ok) return guard.response;

  const parsed = accountReportRangeSchema.safeParse(Object.fromEntries(new URL(req.url).searchParams));
  if (!parsed.success) {
    return NextResponse.json({ error: firstZodError(parsed.error) }, { status: 400 });
  }

  const report = await getAccountReport(parsed.data.from, parsed.data.to);
  return NextResponse.json(report);
}
