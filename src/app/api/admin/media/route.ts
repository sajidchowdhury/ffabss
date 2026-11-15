/**
 * /api/admin/media — §8.2, every admin role (media capability).
 * GET lists the library newest-first with a best-effort "usedIn" scan so the
 * UI can warn before deleting a file that is referenced elsewhere.
 */
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";

export const runtime = "nodejs";

const LIBRARY_LIMIT = 200;

type MediaRow = {
  id: number;
  filename: string;
  originalName: string;
  mimeType: string;
  size: number;
  folder: string;
  createdAt: Date;
};

async function findUsage(url: string): Promise<string[]> {
  const labels: string[] = [];

  const [setting, homepage, about, leader, committee, member, attachment] = await Promise.all([
    db.siteSetting.findFirst({ where: { value: { contains: url } }, select: { key: true } }),
    db.homepageSection.findFirst({ where: { config: { contains: url } }, select: { key: true } }),
    db.aboutSection.findFirst({
      where: { OR: [{ imagePath: url }, { pdfPath: url }, { content: { contains: url } }] },
      select: { id: true },
    }),
    db.leaderMessage.findFirst({
      where: { OR: [{ photoPath: url }, { shortMessage: { contains: url } }, { fullMessage: { contains: url } }] },
      select: { id: true },
    }),
    db.committeeMember.findFirst({
      where: { OR: [{ photoPath: url }, { bio: { contains: url } }] },
      select: { id: true },
    }),
    db.member.findFirst({
      where: { OR: [{ photoPath: url }, { businessPhotoPath: url }, { description: { contains: url } }] },
      select: { id: true },
    }),
    db.noticeAttachment.findFirst({ where: { filePath: url }, select: { id: true } }),
  ]);

  if (setting) labels.push("সাইট সেটিংস");
  if (homepage) labels.push("হোমপেজ সেকশন");
  if (about) labels.push("আমাদের সম্পর্কে পাতা");
  if (leader) labels.push("সভাপতি/সম্পাদকের বাণী");
  if (committee) labels.push("কমিটি সদস্য");
  if (member) labels.push("সদস্য প্রোফাইল");
  if (attachment) labels.push("নোটিশ সংযুক্তি");

  return labels;
}

export async function GET() {
  const guard = await requireRole("media");
  if (!guard.ok) return guard.response;

  const rows: MediaRow[] = await db.media.findMany({
    orderBy: { createdAt: "desc" },
    take: LIBRARY_LIMIT,
  });

  const media = await Promise.all(
    rows.map(async (row) => {
      const url = `/uploads/${row.folder}/${row.filename}`;
      const usedIn = await findUsage(url);
      return {
        id: row.id,
        filename: row.filename,
        originalName: row.originalName,
        mimeType: row.mimeType,
        size: row.size,
        folder: row.folder,
        url,
        createdAt: row.createdAt,
        usedIn,
      };
    }),
  );

  return NextResponse.json({ media });
}
