import { can } from "@/lib/rbac";
import { getSession } from "@/lib/auth";
import { NoAccess } from "@/components/admin/NoAccess";
import { MediaView } from "@/components/admin/MediaView";

export const metadata = { title: "মিডিয়া লাইব্রেরি | প্রশাসক প্যানেল" };

export default async function AdminMediaPage() {
  const session = await getSession();
  if (!session || !can(session.role, "media")) return <NoAccess capabilityLabel="মিডিয়া লাইব্রেরি" />;

  return <MediaView />;
}
