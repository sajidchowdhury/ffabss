/**
 * GET /api/admin/dashboard — §4.2: 8 live stat cards + chart + recent
 * activity. All admin roles (§5.2 dashboard row).
 */
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";

export const runtime = "nodejs";

export async function GET() {
  const guard = await requireRole("dashboard");
  if (!guard.ok) return guard.response;

  const [
    totalMembers,
    activeMembers,
    inactiveMembers,
    committeeMembers,
    publishedNotices,
    newComplaints,
    underReviewComplaints,
    inProgressComplaints,
    resolvedComplaints,
    closedComplaints,
    complaintsByStatus,
    recentActivity,
  ] = await Promise.all([
    db.member.count(),
    db.member.count({ where: { status: "ACTIVE" } }),
    db.member.count({ where: { status: "INACTIVE" } }),
    db.committeeMember.count({ where: { committee: { isCurrent: true } } }),
    db.notice.count({ where: { status: "PUBLISHED" } }),
    db.complaint.count({ where: { status: "NEW" } }),
    db.complaint.count({ where: { status: "UNDER_REVIEW" } }),
    db.complaint.count({ where: { status: "IN_PROGRESS" } }),
    db.complaint.count({ where: { status: "RESOLVED" } }),
    db.complaint.count({ where: { status: "CLOSED" } }),
    db.complaint.groupBy({ by: ["status"], _count: { _all: true } }),
    db.activityLog.findMany({
      orderBy: { id: "desc" },
      take: 8,
      include: { user: { select: { name: true } } },
    }),
  ]);

  return NextResponse.json({
    stats: {
      totalMembers,
      activeMembers,
      inactiveMembers,
      committeeMembers,
      publishedNotices,
      newComplaints,
      pendingComplaints: underReviewComplaints + inProgressComplaints,
      resolvedComplaints: resolvedComplaints + closedComplaints,
    },
    complaintsByStatus: complaintsByStatus.map((row) => ({ status: row.status, count: row._count._all })),
    recentActivity: recentActivity.map((log) => ({
      id: log.id,
      action: log.action,
      description: log.description,
      createdAt: log.createdAt,
      userName: log.user?.name ?? "মুছে ফেলা ব্যবহারকারী",
    })),
  });
}
