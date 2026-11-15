/**
 * Audit trail — PROJECT_PLAN.md §9: activity_logs record login, content
 * changes, status changes, user management — with IP. Never throws.
 */
import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export function getClientIp(req: Request | NextResponse): string {
  if (req instanceof NextResponse) return "unknown";
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return req.headers.get("x-real-ip") ?? "unknown";
}

export type ActivityInput = {
  userId?: number | null;
  action: string;
  entityType?: string;
  entityId?: number | null;
  description?: string;
  ipAddress?: string;
};

export async function logActivity(input: ActivityInput): Promise<void> {
  try {
    await db.activityLog.create({
      data: {
        userId: input.userId ?? null,
        action: input.action,
        entityType: input.entityType ?? null,
        entityId: input.entityId ?? null,
        description: input.description ?? null,
        ipAddress: input.ipAddress ?? null,
      },
    });
  } catch (error) {
    // Audit failures must never break the main flow.
    console.error("activity_log_failed", error);
  }
}
