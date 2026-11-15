import { getSession } from "@/lib/auth";
import { NoAccess } from "@/components/admin/NoAccess";
import { DashboardView } from "@/components/admin/DashboardView";

export const metadata = { title: "ড্যাশবোর্ড | প্রশাসক প্যানেল" };

export default async function AdminDashboardPage() {
  const session = await getSession();
  if (!session) return <NoAccess />;

  return <DashboardView />;
}
