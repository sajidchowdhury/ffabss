import type { Metadata } from "next";
import { AccountEntriesView } from "@/components/admin/AccountEntriesView";

export const metadata: Metadata = {
  title: "ব্যয়ের এন্ট্রি | প্রশাসক প্যানেল",
  robots: { index: false, follow: false },
};

export default function ExpenseEntriesPage() {
  return <AccountEntriesView type="EXPENSE" />;
}
