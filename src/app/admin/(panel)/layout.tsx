import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { AdminShell } from "@/components/admin/AdminShell";

export const metadata: Metadata = {
  title: "প্রশাসক প্যানেল",
  robots: { index: false, follow: false },
};

export default async function AdminPanelLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session) {
    redirect("/admin/login?next=/admin");
  }

  return (
    <AdminShell user={{ name: session.name, email: session.email, role: session.role }}>{children}</AdminShell>
  );
}
