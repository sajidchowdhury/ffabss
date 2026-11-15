/**
 * /api/admin/homepage/messages — president & general secretary message
 * editor (§S6). GET returns both positions (or null when unset); PUT upserts
 * one position's message and, when activated, deactivates any other rows for
 * the same position so only one is ever shown publicly. Homepage capability,
 * revalidates the public home, activity-logged.
 */
import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { firstZodError, leaderMessageSaveSchema } from "@/lib/validation";
import { getClientIp, logActivity } from "@/lib/activity";

export const runtime = "nodejs";

export async function GET() {
  const guard = await requireRole("homepage");
  if (!guard.ok) return guard.response;

  const rows = await db.leaderMessage.findMany({ orderBy: { updatedAt: "desc" } });

  const messages: Record<string, unknown> = { PRESIDENT: null, GENERAL_SECRETARY: null };
  for (const row of rows) {
    // Latest-updated row per position wins (PUT keeps a single active row,
    // but inactive historical rows may exist).
    if (row.isActive || messages[row.position] === null) {
      messages[row.position] = {
        position: row.position,
        name: row.name,
        photoPath: row.photoPath ?? "",
        shortMessage: row.shortMessage,
        fullMessage: row.fullMessage,
        isActive: row.isActive,
      };
    }
  }

  return NextResponse.json({ messages });
}

export async function PUT(req: NextRequest) {
  const guard = await requireRole("homepage");
  if (!guard.ok) return guard.response;
  const { session } = guard;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "অনুরোধটি সঠিক নয়।" }, { status: 400 });
  }

  const parsed = leaderMessageSaveSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: firstZodError(parsed.error) }, { status: 400 });
  }
  const input = parsed.data;

  // When shown publicly, deactivate any other row for this position.
  if (input.isActive) {
    await db.leaderMessage.updateMany({
      where: { position: input.position, isActive: true },
      data: { isActive: false },
    });
  }

  const existing = await db.leaderMessage.findFirst({
    where: { position: input.position },
    orderBy: { updatedAt: "desc" },
  });

  const data = {
    name: input.name,
    photoPath: input.photoPath || null,
    shortMessage: input.shortMessage,
    fullMessage: input.fullMessage,
    isActive: input.isActive,
  };

  const saved = existing
    ? await db.leaderMessage.update({ where: { id: existing.id }, data })
    : await db.leaderMessage.create({ data: { position: input.position, ...data } });

  revalidatePath("/");

  await logActivity({
    userId: session.uid,
    action: "LEADER_MESSAGE_UPDATE",
    entityType: "leader_message",
    entityId: saved.id,
    description: `${session.name} "${input.position === "PRESIDENT" ? "সভাপতির" : "সাধারণ সম্পাদকের"} বাণী" হালনাগাদ করেছেন`,
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({ ok: true });
}
