/**
 * /api/admin/settings/[group] — §8.2, Admin+ only (settings capability).
 * GET returns the group's rows; PATCH validates and saves values, busts the
 * settings cache so public pages pick changes up immediately. Activity-logged.
 */
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { SETTINGS_GROUPS, SETTINGS_GROUP_LABELS_BN, firstZodError, settingsPatchSchema, type SettingsGroup } from "@/lib/validation";
import { invalidateSettingsCache } from "@/lib/settings";
import { toBn } from "@/lib/bangla";
import { getClientIp, logActivity } from "@/lib/activity";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ group: string }> };

function isGroup(value: string): value is SettingsGroup {
  return (SETTINGS_GROUPS as readonly string[]).includes(value);
}

export async function GET(_req: NextRequest, context: RouteContext) {
  const guard = await requireRole("settings");
  if (!guard.ok) return guard.response;

  const { group } = await context.params;
  if (!isGroup(group)) {
    return NextResponse.json({ error: "অজানা সেটিংস গ্রুপ।" }, { status: 404 });
  }

  const settings = await db.siteSetting.findMany({
    where: { group },
    orderBy: { sortOrder: "asc" },
    select: { key: true, value: true, type: true, labelBn: true, sortOrder: true },
  });

  return NextResponse.json({ group, settings });
}

export async function PATCH(req: NextRequest, context: RouteContext) {
  const guard = await requireRole("settings");
  if (!guard.ok) return guard.response;
  const { session } = guard;

  const { group } = await context.params;
  if (!isGroup(group)) {
    return NextResponse.json({ error: "অজানা সেটিংস গ্রুপ।" }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "অনুরোধটি সঠিক নয়।" }, { status: 400 });
  }

  const parsed = settingsPatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: firstZodError(parsed.error) }, { status: 400 });
  }
  const values = parsed.data.values;

  // Keys must belong to this group (and already exist from the seed).
  const rows = await db.siteSetting.findMany({
    where: { group },
    select: { key: true },
  });
  const allowed = new Set(rows.map((row) => row.key));
  const entries = Object.entries(values).filter(([key]) => allowed.has(key));
  if (entries.length === 0) {
    return NextResponse.json({ error: "সংরক্ষণের জন্য কোনো বৈধ সেটিং পাওয়া যায়নি।" }, { status: 400 });
  }

  await db.$transaction(
    entries.map(([key, value]) =>
      db.siteSetting.update({ where: { key }, data: { value } }),
    ),
  );

  invalidateSettingsCache();

  const groupLabel = SETTINGS_GROUP_LABELS_BN[group];
  await logActivity({
    userId: session.uid,
    action: "SETTINGS_UPDATE",
    entityType: "setting",
    description: `${session.name} "${groupLabel}" গ্রুপের ${toBn(entries.length)}টি সেটিং হালনাগাদ করেছেন`,
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({ ok: true, updated: entries.length });
}
