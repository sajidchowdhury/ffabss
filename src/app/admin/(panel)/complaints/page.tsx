import { can } from "@/lib/rbac";
import { getSession } from "@/lib/auth";
import { NoAccess } from "@/components/admin/NoAccess";
import { ComplaintsView } from "@/components/admin/ComplaintsView";

export const metadata = { title: "সকল অভিযোগ | প্রশাসক প্যানেল" };

export default async function AdminComplaintsPage() {
  const session = await getSession();
  if (!session || !can(session.role, "complaints")) return <NoAccess capabilityLabel="অভিযোগ ব্যবস্থাপনা" />;

  return <ComplaintsView />;
}
