/**
 * Complaint center server helpers — §S12.
 *
 * Tracking IDs are `FABSS-C-YYYY-NNNN`, generated server-side per year with
 * a collision retry. Public tracking returns ONLY privacy-safe data (status,
 * timeline, dates) — never the submitter's name, phone, description
 * or admin notes (§6.2 / §9).
 */
import { db } from "@/lib/db";
import {
  COMPLAINT_STATUSES,
  COMPLAINT_STATUS_LABELS_BN,
  COMPLAINT_WORKFLOW,
  type ComplaintStatus,
} from "@/lib/validation";

export { COMPLAINT_STATUSES, COMPLAINT_STATUS_LABELS_BN, COMPLAINT_WORKFLOW };
export type { ComplaintStatus };

export type PublicComplaintHistoryEntry = {
  id: number;
  toStatus: ComplaintStatus;
  createdAt: Date;
};

export type PublicComplaintTrackResult = {
  trackingId: string;
  status: ComplaintStatus;
  categoryNameBn: string;
  submittedAt: Date;
  lastUpdatedAt: Date;
  history: PublicComplaintHistoryEntry[];
};

/** Generate the next `FABSS-C-YYYY-NNNN` for the current year (unique-safe). */
export async function generateTrackingId(): Promise<string> {
  const year = new Date().getFullYear();
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const count = await db.complaint.count({
      where: { trackingId: { startsWith: `FABSS-C-${year}-` } },
    });
    const candidate = `FABSS-C-${year}-${String(count + 1 + attempt).padStart(4, "0")}`;
    const exists = await db.complaint.findUnique({
      where: { trackingId: candidate },
      select: { id: true },
    });
    if (!exists) return candidate;
  }
  // Practically unreachable fallback that still honours the format.
  return `FABSS-C-${year}-${(Date.now() % 10000).toString().padStart(4, "0")}`;
}

/**
 * Look up a complaint by tracking ID + submitter mobile. A miss on either
 * field returns null so wrong phones are indistinguishable from wrong IDs.
 */
export async function trackComplaint(
  trackingId: string,
  phone: string,
): Promise<PublicComplaintTrackResult | null> {
  const complaint = await db.complaint.findFirst({
    where: { trackingId, phone },
    select: {
      trackingId: true,
      status: true,
      createdAt: true,
      updatedAt: true,
      category: { select: { nameBn: true } },
      statusHistory: {
        orderBy: { createdAt: "asc" },
        select: { id: true, toStatus: true, createdAt: true },
      },
    },
  });
  if (!complaint) return null;

  return {
    trackingId: complaint.trackingId,
    status: complaint.status as ComplaintStatus,
    categoryNameBn: complaint.category.nameBn,
    submittedAt: complaint.createdAt,
    lastUpdatedAt: complaint.updatedAt,
    history: complaint.statusHistory.map((entry) => ({
      id: entry.id,
      toStatus: entry.toStatus as ComplaintStatus,
      createdAt: entry.createdAt,
    })),
  };
}
