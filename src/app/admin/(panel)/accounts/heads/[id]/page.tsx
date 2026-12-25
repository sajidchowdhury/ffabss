import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { AccountSubHeadsView } from "@/components/admin/AccountSubHeadsView";

export const metadata: Metadata = {
  title: "সাব-হেড ব্যবস্থাপনা | প্রশাসক প্যানেল",
  robots: { index: false, follow: false },
};

export default async function AccountSubHeadsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const headId = Number(id);
  if (!Number.isInteger(headId) || headId <= 0) notFound();

  const head = await db.accountHead.findUnique({ where: { id: headId }, select: { id: true } });
  if (!head) notFound();

  return <AccountSubHeadsView headId={headId} />;
}
