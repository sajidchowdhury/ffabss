/**
 * GET /api/admin/me — current session info for the admin shell (S3).
 */
import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";

export const runtime = "nodejs";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "অনুমতি নেই — আগে লগইন করুন।" }, { status: 401 });
  }
  return NextResponse.json({ user: session });
}
