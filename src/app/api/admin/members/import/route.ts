/**
 * /api/admin/members/import — §S9 CSV/XLSX import (create-only; member codes
 * are always server-generated per §6.2 rule 4).
 *
 * Two phases, distinguished by Content-Type:
 *  1. multipart/form-data {file}  → parse the workbook and return
 *     { headers, rows, mapping } for the column-mapping UI.
 *  2. application/json {headers, rows, mapping, dryRun} → validate every row
 *     with row-level Bengali errors. dryRun=true returns the report only;
 *     dryRun=false commits the valid rows (rejected if any row has an error).
 *
 * Capability: members. Rate-limited. Activity-logged on commit.
 */
import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import * as XLSX from "xlsx";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";
import { IMPORT_MAX_ROWS, IMPORT_FIELD_KEYS, IMPORT_FIELD_LABELS_BN, detectMapping, applyAndValidateRows, type ImportFieldKey } from "@/lib/members";
import { toEnDigits } from "@/lib/bangla";
import { getClientIp, logActivity } from "@/lib/activity";

export const runtime = "nodejs";

const MAX_FILE_BYTES = 2 * 1024 * 1024;

type RawRowsPayload = {
  headers: string[];
  rows: Record<string, string>[];
  mapping: Partial<Record<ImportFieldKey, number>>;
  dryRun: boolean;
};

/** Phase 1 — parse the uploaded CSV/XLSX into header + string rows. */
async function handleParse(req: NextRequest, session: { uid: number; name: string }) {
  const limit = rateLimit(`import:${session.uid}`, 10, 60 * 60 * 1000);
  if (!limit.ok) {
    return NextResponse.json(
      { error: "ইমপোর্টের সীমা শেষ — এক ঘণ্টা পরে আবার চেষ্টা করুন।" },
      { status: 429, headers: { "retry-after": String(limit.retryAfter ?? 3600) } },
    );
  }

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: "অনুরোধটি সঠিক নয়।" }, { status: 400 });
  }

  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "ফাইল নির্বাচন করুন।" }, { status: 400 });
  }
  if (file.size > MAX_FILE_BYTES) {
    return NextResponse.json({ error: "ফাইল খুব বড় — সর্বোচ্চ ২ মেগাবাইট।" }, { status: 400 });
  }
  const lowerName = file.name.toLowerCase();
  if (!lowerName.endsWith(".csv") && !lowerName.endsWith(".xlsx") && !lowerName.endsWith(".xls")) {
    return NextResponse.json({ error: "শুধু CSV অথবা XLSX ফাইল আপলোড করা যাবে।" }, { status: 400 });
  }

  let rows: Record<string, string>[] = [];
  let headers: string[] = [];
  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    // CSV files are decoded explicitly as UTF-8 — SheetJS guesses a Latin
    // codepage for BOM-less files, which corrupts Bengali text. XLSX keeps
    // its internal encoding, so the binary path is fine.
    const isCsv = lowerName.endsWith(".csv");
    const workbook = isCsv
      ? XLSX.read(new TextDecoder("utf-8").decode(buffer), { type: "string", raw: false })
      : XLSX.read(buffer, { type: "buffer", raw: false });
    const sheetName = workbook.SheetNames[0];
    if (!sheetName) {
      return NextResponse.json({ error: "ফাইলে কোনো শিট পাওয়া যায়নি।" }, { status: 400 });
    }
    const sheet = workbook.Sheets[sheetName];
    const aoa = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: "", blankrows: false });
    if (aoa.length < 2) {
      return NextResponse.json({ error: "ফাইলে শুধু হেডার আছে — অন্তত একটি সদস্যের তথ্য সারি দিন।" }, { status: 400 });
    }

    headers = aoa[0].map((cell, i) => {
      const label = String(cell ?? "").trim();
      return label || `কলাম ${i + 1}`;
    });
    // De-duplicate identical header labels so mapping stays unambiguous.
    const seen = new Map<string, number>();
    headers = headers.map((label) => {
      const count = seen.get(label) ?? 0;
      seen.set(label, count + 1);
      return count === 0 ? label : `${label} (${count + 1})`;
    });

    rows = aoa.slice(1).map((cells) => {
      const row: Record<string, string> = {};
      headers.forEach((header, i) => {
        row[header] = String(cells[i] ?? "").trim();
      });
      return row;
    });
  } catch {
    return NextResponse.json({ error: "ফাইলটি পড়া যায়নি — সঠিক CSV অথবা XLSX ফাইল দিন।" }, { status: 400 });
  }

  if (rows.length > IMPORT_MAX_ROWS) {
    return NextResponse.json(
      { error: `একবারে সর্বোচ্চ ${IMPORT_MAX_ROWS} সারি আমদানি করা যাবে — ফাইলে ${rows.length} সারি আছে। ফাইল ভাগ করে আমদানি করুন।` },
      { status: 400 },
    );
  }

  return NextResponse.json({
    ok: true,
    headers,
    rows,
    mapping: detectMapping(headers),
    fieldKeys: IMPORT_FIELD_KEYS,
    fieldLabels: IMPORT_FIELD_LABELS_BN,
  });
}

/** Phase 2 — validate (always) + commit (dryRun=false, zero errors). */
async function handleValidateCommit(req: NextRequest, session: { uid: number; name: string }) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "অনুরোধটি সঠিক নয়।" }, { status: 400 });
  }

  const raw = body as Partial<RawRowsPayload>;
  if (!Array.isArray(raw.headers) || !Array.isArray(raw.rows) || typeof raw.mapping !== "object" || raw.mapping === null) {
    return NextResponse.json({ error: "অনুরোধের তথ্য অসম্পূর্ণ — ফাইল আবার আপলোড করুন।" }, { status: 400 });
  }

  const headers = raw.headers.filter((h): h is string => typeof h === "string");
  const rows = (raw.rows as Record<string, unknown>[]).slice(0, IMPORT_MAX_ROWS).map((row) => {
    const clean: Record<string, string> = {};
    for (const header of headers) clean[header] = String(row[header] ?? "");
    return clean;
  });
  const mapping: Partial<Record<ImportFieldKey, number>> = {};
  for (const field of IMPORT_FIELD_KEYS) {
    const idx = (raw.mapping as Record<string, unknown>)[field];
    if (typeof idx === "number" && Number.isInteger(idx) && idx >= 0 && idx < headers.length) {
      mapping[field] = idx;
    }
  }

  const categories = await db.memberCategory.findMany({ select: { id: true, nameBn: true } });
  const { validRows, errors } = applyAndValidateRows(rows, mapping, categories, headers);

  if (errors.some((e) => e.row === 0)) {
    return NextResponse.json({ error: "ম্যাপিং অসম্পূর্ণ — প্রয়োজনীয় কলাম নির্বাচন করুন।" }, { status: 400 });
  }

  const report = {
    totalRows: rows.length,
    validCount: validRows.length,
    errorCount: errors.length,
    errors,
  };

  if (raw.dryRun !== false) {
    return NextResponse.json({ ok: true, report, committed: false });
  }

  if (errors.length > 0) {
    return NextResponse.json(
      { error: `${errors.length}টি সারিতে ত্রুটি আছে — রিপোর্ট দেখে ফাইল ঠিক করুন অথবা শুধু শুধু বৈধ সারি নিয়ে আমদানি করুন।`, report },
      { status: 400 },
    );
  }
  if (validRows.length === 0) {
    return NextResponse.json({ error: "আমদানি করার মতো কোনো বৈধ সারি নেই।", report }, { status: 400 });
  }

  // Codes are generated sequentially before the batch insert.
  const createdMembers: { id: number; memberCode: string }[] = [];
  await db.$transaction(async (tx) => {
    for (const row of validRows) {
      const memberCode = await nextMemberCodeIn(tx);
      const created = await tx.member.create({
        data: {
          memberCode,
          name: row.name,
          businessName: row.businessName || null,
          businessType: row.businessType || null,
          categoryId: row.categoryId,
          businessAddress: row.businessAddress || null,
          phone: row.phone || null,
          whatsapp: row.whatsapp || null,
          description: row.description || null,
          status: row.status,
          isFeatured: row.isFeatured,
        },
      });
      createdMembers.push({ id: created.id, memberCode });
    }
  });

  revalidatePath("/members");
  revalidatePath("/");

  await logActivity({
    userId: session.uid,
    action: "MEMBER_IMPORT",
    entityType: "member",
    description: `${session.name} ${createdMembers.length} জন সদস্য CSV/XLSX থেকে আমদানি করেছেন (মোট সারি: ${rows.length})`,
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({ ok: true, report, committed: true, created: createdMembers.length });
}

/** Same generator as lib/members.nextMemberCode but inside a transaction. */
async function nextMemberCodeIn(tx: {
  member: { findMany: (args: { select: { memberCode: true } }) => Promise<{ memberCode: string }[]> };
}): Promise<string> {
  const rows = await tx.member.findMany({ select: { memberCode: true } });
  let max = 0;
  for (const row of rows) {
    const n = Number.parseInt(toEnDigits(row.memberCode).replace(/^FABSS-/i, ""), 10);
    if (Number.isFinite(n) && n > max) max = n;
  }
  return `FABSS-${String(max + 1).padStart(4, "0")}`;
}

export async function POST(req: NextRequest) {
  const guard = await requireRole("members");
  if (!guard.ok) return guard.response;
  const { session } = guard;

  const contentType = req.headers.get("content-type") ?? "";
  if (contentType.includes("multipart/form-data")) {
    return handleParse(req, session);
  }
  return handleValidateCommit(req, session);
}
