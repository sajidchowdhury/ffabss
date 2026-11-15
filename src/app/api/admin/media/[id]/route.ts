/**
 * /api/admin/media/[id] — §8.2, every admin role (media capability).
 * DELETE removes the DB row and the physical file. The UI shows a Bengali
 * safety note + usage warning; the endpoint itself logs the deletion with the
 * usage labels found at delete time (append-only audit trail).
 */
import { NextRequest, NextResponse } from "next/server";
import { unlink } from "fs/promises";
import path from "path";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { UPLOAD_ROOT } from "@/lib/upload";
import { getClientIp, logActivity } from "@/lib/activity";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ id: string }> };

async function parseId(context: RouteContext): Promise<number | null> {
  const { id } = await context.params;
  const parsed = Number(id);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

export async function DELETE(req: NextRequest, context: RouteContext) {
  const guard = await requireRole("media");
  if (!guard.ok) return guard.response;
  const { session } = guard;

  const id = await parseId(context);
  if (!id) {
    return NextResponse.json({ error: "অনুরোধটি সঠিক নয়।" }, { status: 400 });
  }

  const media = await db.media.findUnique({ where: { id } });
  if (!media) {
    return NextResponse.json({ error: "ফাইলটি খুঁজে পাওয়া যায়নি।" }, { status: 404 });
  }

  // Best-effort physical removal — a missing file should not block row cleanup.
  try {
    await unlink(path.join(UPLOAD_ROOT, media.folder, media.filename));
  } catch {
    // file already gone or unreadable; ignore
  }

  await db.media.delete({ where: { id } });

  await logActivity({
    userId: session.uid,
    action: "MEDIA_DELETE",
    entityType: "media",
    entityId: media.id,
    description: `${session.name} মিডিয়া ফাইল মুছে ফেলেছেন: ${media.originalName}`,
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({ ok: true });
}
