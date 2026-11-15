import { getSession } from "@/lib/auth";
import { NoAccess } from "@/components/admin/NoAccess";
import { UsersView } from "@/components/admin/UsersView";

export const metadata = { title: "ব্যবহারকারী ও ভূমিকা | প্রশাসক প্যানেল" };

export default async function AdminUsersPage() {
  const session = await getSession();
  if (!session || session.role !== "SUPER_ADMIN") return <NoAccess capabilityLabel="ব্যবহারকারী ও ভূমিকা" />;

  return <UsersView currentUserId={session.uid} />;
}
