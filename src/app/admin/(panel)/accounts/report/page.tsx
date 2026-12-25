import type { Metadata } from "next";
import { AccountReportView } from "@/components/admin/AccountReportView";
import { accountReportRangeSchema } from "@/lib/validation-accounts";

export const metadata: Metadata = {
  title: "আয়-ব্যয় প্রতিবেদন | প্রশাসক প্যানেল",
  robots: { index: false, follow: false },
};

export default async function AccountReportPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  const params = await searchParams;
  const parsed = accountReportRangeSchema.safeParse({ from: params.from ?? "", to: params.to ?? "" });
  return (
    <AccountReportView
      initialFrom={parsed.success ? parsed.data.from : undefined}
      initialTo={parsed.success ? parsed.data.to : undefined}
    />
  );
}
