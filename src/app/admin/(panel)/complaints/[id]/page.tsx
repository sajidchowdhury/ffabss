import { can } from "@/lib/rbac";
import { getSession } from "@/lib/auth";
import { NoAccess } from "@/components/admin/NoAccess";
import { ComplaintDetailView } from "@/components/admin/ComplaintDetailView";

export const metadata = { title: "অভিযোগের বিস্তারিত | প্রশাসক প্যানেল" };

export default async function AdminComplaintDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session || !can(session.role, "complaints")) return <NoAccess capabilityLabel="অভিযোগ ব্যবস্থাপনা" />;

  const { id } = await params;
  const complaintId = Number(id);
  if (!Number.isInteger(complaintId) || complaintId <= 0) {
    return <NoAccess capabilityLabel="অভিযোগ ব্যবস্থাপনা" />;
  }

  return <ComplaintDetailView complaintId={complaintId} />;
}
