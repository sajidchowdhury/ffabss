import type { Metadata } from "next";
import { AccountSettingsView } from "@/components/admin/AccountSettingsView";

export const metadata: Metadata = {
  title: "হিসাব সেটিংস | প্রশাসক প্যানেল",
  robots: { index: false, follow: false },
};

export default function AccountSettingsPage() {
  return <AccountSettingsView />;
}
