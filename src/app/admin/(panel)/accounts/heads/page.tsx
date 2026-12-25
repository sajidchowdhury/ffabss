import type { Metadata } from "next";
import { AccountHeadsView } from "@/components/admin/AccountHeadsView";

export const metadata: Metadata = {
  title: "খাত ব্যবস্থাপনা | প্রশাসক প্যানেল",
  robots: { index: false, follow: false },
};

export default function AccountHeadsPage() {
  return <AccountHeadsView />;
}
