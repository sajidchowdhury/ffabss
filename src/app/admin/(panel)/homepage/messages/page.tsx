import { can } from "@/lib/rbac";
import { getSession } from "@/lib/auth";
import { NoAccess } from "@/components/admin/NoAccess";
import { MessagesView } from "@/components/admin/MessagesView";

export const metadata = { title: "সভাপতি ও সম্পাদকের বাণী | প্রশাসক প্যানেল" };

export default async function AdminLeaderMessagesPage() {
  const session = await getSession();
  if (!session || !can(session.role, "homepage")) return <NoAccess capabilityLabel="সভাপতি ও সম্পাদকের বাণী" />;

  return <MessagesView />;
}
