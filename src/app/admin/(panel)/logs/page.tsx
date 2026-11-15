import { getSession } from "@/lib/auth";
import { NoAccess } from "@/components/admin/NoAccess";
import { LogsView } from "@/components/admin/LogsView";

export const metadata = { title: "কার্যক্রম লগ | প্রশাসক প্যানেল" };

export default async function AdminLogsPage() {
  const session = await getSession();
  if (!session || !["SUPER_ADMIN", "ADMIN"].includes(session.role)) {
    return <NoAccess capabilityLabel="কার্যক্রম লগ" />;
  }

  return <LogsView />;
}
