import type { Metadata } from "next";
import { AccountReportView } from "@/components/admin/AccountReportView";

export const metadata: Metadata = {
  title: "আয়-ব্যয় প্রতিবেদন | প্রশাসক প্যানেল",
  robots: { index: false, follow: false },
};

export default function AccountReportPage() {
  return <AccountReportView />;
}
