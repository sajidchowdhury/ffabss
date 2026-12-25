import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { can } from "@/lib/rbac";
import { NoAccess } from "@/components/admin/NoAccess";
import { PrintReportButton } from "@/components/admin/PrintReportButton";
import { Button } from "@/components/ui/button";
import { getAccountReport, getAccountReportEntries, type AccountReportEntry } from "@/lib/account-report";
import { accountReportRangeSchema } from "@/lib/validation-accounts";
import { getPublicSiteConfig } from "@/lib/settings";
import { formatBnDateOnly, formatBnDateTime, formatTaka } from "@/lib/bangla";

export const metadata: Metadata = {
  title: "প্রিন্ট: আয়-ব্যয় প্রতিবেদন | প্রশাসক প্যানেল",
  robots: { index: false, follow: false },
};

export default async function AccountReportPrintPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  const params = await searchParams;
  const parsed = accountReportRangeSchema.safeParse({ from: params.from ?? "", to: params.to ?? "" });
  if (!parsed.success) notFound();
  const { from, to } = parsed.data;

  const session = await getSession();
  const next = encodeURIComponent(`/admin/accounts/report/print?from=${from}&to=${to}`);
  if (!session) redirect(`/admin/login?next=${next}`);
  if (!can(session.role, "accounts")) return <NoAccess capabilityLabel="হিসাবরক্ষণ" />;

  const report = await getAccountReport(from, to);
  const [entries, site] = await Promise.all([
    getAccountReportEntries(from, to, report.openingDate),
    getPublicSiteConfig(),
  ]);

  const byDate = new Map<string, { income: AccountReportEntry[]; expense: AccountReportEntry[] }>();
  for (const entry of entries) {
    const day = byDate.get(entry.entryDate) ?? { income: [], expense: [] };
    if (entry.type === "INCOME") day.income.push(entry);
    else if (entry.type === "EXPENSE") day.expense.push(entry);
    byDate.set(entry.entryDate, day);
  }
  const days = [...byDate.entries()].sort(([a], [b]) => a.localeCompare(b));

  return (
    <div className="account-print mx-auto max-w-4xl bg-white p-6 text-black sm:p-8">
      <div className="account-print-no-print mb-4 flex flex-wrap items-center justify-between gap-3">
        <Button asChild variant="outline" size="sm">
          <Link href={`/admin/accounts/report?from=${from}&to=${to}`}>← প্রতিবেদনে ফিরে যান</Link>
        </Button>
        <PrintReportButton />
      </div>

      <header className="border-b pb-4 text-center">
        <div className="flex items-center justify-center gap-3">
          {site.logoPath.startsWith("/") && (
            <Image
              src={site.logoPath}
              alt=""
              width={56}
              height={56}
              unoptimized
              className="size-14 rounded-full object-contain"
            />
          )}
          <div>
            <h1 className="font-heading text-xl font-bold sm:text-2xl">{site.nameBn}</h1>
            {site.address && <p className="text-xs text-gray-700">{site.address}</p>}
          </div>
        </div>
        <h2 className="mt-3 font-heading text-lg font-semibold">আয়-ব্যয় প্রতিবেদন</h2>
        <p className="text-xs text-gray-700">
          সময়কাল: {formatBnDateOnly(from)} – {formatBnDateOnly(to)}
        </p>
        <p className="text-[11px] text-gray-500">প্রস্তুতকারীর তারিখ: {formatBnDateTime(new Date())}</p>
      </header>

      <div className="mt-4 flex items-center justify-between border-y py-2 text-sm font-medium">
        <span>প্রারম্ভিক ব্যালেন্স</span>
        <span>{formatTaka(report.opening.total)}</span>
      </div>

      <table className="account-print mt-4 w-full border-collapse text-xs sm:text-sm">
        <thead>
          <tr className="bg-gray-100">
            <th className="border px-2 py-1.5 text-left font-semibold">তারিখ</th>
            <th className="border px-2 py-1.5 text-left font-semibold">আয়ের বিবরণ</th>
            <th className="border px-2 py-1.5 text-right font-semibold">পরিমাণ</th>
            <th className="border px-2 py-1.5 text-left font-semibold">ব্যয়ের বিবরণ</th>
            <th className="border px-2 py-1.5 text-right font-semibold">পরিমাণ</th>
          </tr>
        </thead>
        <tbody>
          {days.length === 0 ? (
            <tr>
              <td colSpan={5} className="border px-2 py-6 text-center text-gray-500">
                এই সময়কালে কোনো এন্ট্রি নেই।
              </td>
            </tr>
          ) : (
            days.map(([date, day]) => {
              const rowCount = Math.max(day.income.length, day.expense.length);
              return Array.from({ length: rowCount }).map((_, index) => {
                const income = day.income[index];
                const expense = day.expense[index];
                return (
                  <tr key={`${date}-${index}`}>
                    <td className="border px-2 py-1.5 align-top">{index === 0 ? formatBnDateOnly(date) : ""}</td>
                    <td className="border px-2 py-1.5">{income ? entryLabel(income) : ""}</td>
                    <td className="border px-2 py-1.5 text-right">{income ? formatTaka(income.amount) : ""}</td>
                    <td className="border px-2 py-1.5">{expense ? entryLabel(expense) : ""}</td>
                    <td className="border px-2 py-1.5 text-right">{expense ? formatTaka(expense.amount) : ""}</td>
                  </tr>
                );
              });
            })
          )}
          <tr className="bg-gray-100 font-semibold">
            <td colSpan={2} className="border px-2 py-1.5 text-right">মোট আয়</td>
            <td className="border px-2 py-1.5 text-right">{formatTaka(report.totals.income)}</td>
            <td className="border px-2 py-1.5 text-right">মোট ব্যয়</td>
            <td className="border px-2 py-1.5 text-right">{formatTaka(report.totals.expense)}</td>
          </tr>
        </tbody>
      </table>

      <div className="mt-2 flex items-center justify-between border-y py-2 text-sm font-semibold">
        <span>সমাপনী ব্যালেন্স</span>
        <span>{formatTaka(report.totals.closing)}</span>
      </div>

      <h3 className="mt-6 font-heading text-base font-semibold">মাধ্যমভিত্তিক সারসংক্ষেপ</h3>
      <table className="account-print mt-2 w-full border-collapse text-xs sm:text-sm">
        <thead>
          <tr className="bg-gray-100">
            <th className="border px-2 py-1.5 text-left font-semibold">মাধ্যম</th>
            <th className="border px-2 py-1.5 text-right font-semibold">প্রারম্ভিক</th>
            <th className="border px-2 py-1.5 text-right font-semibold">আয়</th>
            <th className="border px-2 py-1.5 text-right font-semibold">ব্যয়</th>
            <th className="border px-2 py-1.5 text-right font-semibold">সমাপনী</th>
          </tr>
        </thead>
        <tbody>
          {report.modes.map((mode) => (
            <tr key={mode.mode}>
              <td className="border px-2 py-1.5 font-medium">{mode.label}</td>
              <td className="border px-2 py-1.5 text-right">{formatTaka(mode.opening)}</td>
              <td className="border px-2 py-1.5 text-right">{formatTaka(mode.income)}</td>
              <td className="border px-2 py-1.5 text-right">{formatTaka(mode.expense)}</td>
              <td className="border px-2 py-1.5 text-right font-medium">{formatTaka(mode.closing)}</td>
            </tr>
          ))}
          <tr className="bg-gray-100 font-semibold">
            <td className="border px-2 py-1.5">মোট</td>
            <td className="border px-2 py-1.5 text-right">{formatTaka(report.opening.total)}</td>
            <td className="border px-2 py-1.5 text-right">{formatTaka(report.totals.income)}</td>
            <td className="border px-2 py-1.5 text-right">{formatTaka(report.totals.expense)}</td>
            <td className="border px-2 py-1.5 text-right">{formatTaka(report.totals.closing)}</td>
          </tr>
        </tbody>
      </table>

      <div className="account-print print-signatures mt-12 grid grid-cols-3 gap-8 text-center text-xs sm:text-sm">
        <div>সভাপতি ____________</div>
        <div>সাধারণ সম্পাদক ____________</div>
        <div>হিসাবরক্ষক ____________</div>
      </div>
    </div>
  );
}

function entryLabel(entry: AccountReportEntry): string {
  const head = entry.subHeadNameBn ? `${entry.headNameBn} — ${entry.subHeadNameBn}` : entry.headNameBn;
  return entry.remarks ? `${head} (${entry.remarks})` : head;
}
