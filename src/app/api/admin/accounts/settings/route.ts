/**
 * /api/admin/accounts/settings — per-mode opening balances + shared opening date.
 * GET — current values as strings (safe for the form).
 * PUT — validate, upsert site_settings rows, invalidate the settings cache.
 * Capability: accounts. Activity-logged.
 */
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { accountSettingsSchema, firstZodError } from "@/lib/validation";
import { getSettings, invalidateSettingsCache } from "@/lib/settings";
import { getClientIp, logActivity } from "@/lib/activity";

export const runtime = "nodejs";

const SETTING_ROWS = {
  accounts_opening_cash: { labelBn: "নগদ প্রারম্ভিক ব্যালেন্স", type: "number", sortOrder: 1 },
  accounts_opening_bank: { labelBn: "ব্যাংক প্রারম্ভিক ব্যালেন্স", type: "number", sortOrder: 2 },
  accounts_opening_bkash: { labelBn: "বিকাশ প্রারম্ভিক ব্যালেন্স", type: "number", sortOrder: 3 },
  accounts_opening_date: { labelBn: "হিসাব শুরুর তারিখ", type: "text", sortOrder: 4 },
} as const;

export async function GET() {
  const guard = await requireRole("accounts");
  if (!guard.ok) return guard.response;

  const settings = await getSettings();
  return NextResponse.json({
    openingCash: settings.accounts_opening_cash ?? "0",
    openingBank: settings.accounts_opening_bank ?? "0",
    openingBkash: settings.accounts_opening_bkash ?? "0",
    openingDate: settings.accounts_opening_date ?? "",
  });
}

export async function PUT(req: NextRequest) {
  const guard = await requireRole("accounts");
  if (!guard.ok) return guard.response;
  const { session } = guard;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "অনুরোধটি সঠিক নয়।" }, { status: 400 });
  }

  const parsed = accountSettingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: firstZodError(parsed.error) }, { status: 400 });
  }

  const values: Record<keyof typeof SETTING_ROWS, string> = {
    accounts_opening_cash: String(parsed.data.openingCash),
    accounts_opening_bank: String(parsed.data.openingBank),
    accounts_opening_bkash: String(parsed.data.openingBkash),
    accounts_opening_date: parsed.data.openingDate,
  };

  await db.$transaction(
    (Object.keys(values) as Array<keyof typeof SETTING_ROWS>).map((key) => {
      const meta = SETTING_ROWS[key];
      return db.siteSetting.upsert({
        where: { key },
        update: { value: values[key] },
        create: {
          key,
          value: values[key],
          group: "accounts",
          type: meta.type,
          labelBn: meta.labelBn,
          sortOrder: meta.sortOrder,
        },
      });
    }),
  );

  invalidateSettingsCache();

  await logActivity({
    userId: session.uid,
    action: "ACCOUNT_SETTINGS_UPDATE",
    entityType: "account_settings",
    description: `${session.name} হিসাবের প্রারম্ভিক ব্যালেন্স ও শুরুর তারিখ হালনাগাদ করেছেন`,
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({ ok: true });
}
