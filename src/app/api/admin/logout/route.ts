/**
 * POST /api/admin/logout — clears the session cookie and logs the event.
 */
import { NextResponse } from "next/server";
import { clearSessionCookie, getSession } from "@/lib/auth";
import { logActivity } from "@/lib/activity";

export const runtime = "nodejs";

export async function POST() {
  const session = await getSession();
  await clearSessionCookie();
  if (session) {
    await logActivity({
      userId: session.uid,
      action: "LOGOUT",
      entityType: "user",
      entityId: session.uid,
      description: `${session.name} লগআউট করেছেন`,
    });
  }
  return NextResponse.json({ ok: true });
}
