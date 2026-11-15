/**
 * Server-side member helpers — §S9 + §6.2 rule 4.
 * Member codes (FABSS-0001) are generated server-side and unique.
 * Import column model: fixed Bengali target fields, flexible source headers
 * with alias detection so a downloaded template imports 1:1 while foreign
 * spreadsheets can still be mapped in the UI.
 */
import { db } from "@/lib/db";
import { toEnDigits } from "@/lib/bangla";

/** Highest existing numeric suffix + 1, zero-padded to 4 digits. */
export async function nextMemberCode(): Promise<string> {
  const rows = await db.member.findMany({ select: { memberCode: true } });
  let max = 0;
  for (const row of rows) {
    const n = Number.parseInt(toEnDigits(row.memberCode).replace(/^FABSS-/i, ""), 10);
    if (Number.isFinite(n) && n > max) max = n;
  }
  return `FABSS-${String(max + 1).padStart(4, "0")}`;
}

// ─── Import column model ───────────────────────────────────────────────────

export const IMPORT_FIELD_KEYS = [
  "name",
  "businessName",
  "businessType",
  "categoryName",
  "businessAddress",
  "phone",
  "whatsapp",
  "description",
  "status",
  "isFeatured",
] as const;
export type ImportFieldKey = (typeof IMPORT_FIELD_KEYS)[number];

export const IMPORT_FIELD_LABELS_BN: Record<ImportFieldKey, string> = {
  name: "সদস্যের নাম",
  businessName: "প্রতিষ্ঠানের নাম",
  businessType: "ব্যবসার ধরন",
  categoryName: "ক্যাটাগরি",
  businessAddress: "ব্যবসার ঠিকানা",
  phone: "ফোন",
  whatsapp: "হোয়াটসঅ্যাপ",
  description: "বিবরণ",
  status: "অবস্থা",
  isFeatured: "উল্লেখযোগ্য",
};

export const IMPORT_REQUIRED_FIELDS: ImportFieldKey[] = ["name", "categoryName"];

/** Header aliases (lowercase, digits normalized) per target field. */
const FIELD_ALIASES: Record<ImportFieldKey, string[]> = {
  name: ["name", "member name", "সদস্যের নাম", "নাম", "সদস্য নাম"],
  businessName: ["business name", "business", "shop", "প্রতিষ্ঠানের নাম", "আড়তের নাম", "প্রতিষ্ঠান"],
  businessType: ["business type", "type", "ব্যবসার ধরন", "ধরন"],
  categoryName: ["category", "category name", "ক্যাটাগরি", "ক্যাটেগরি"],
  businessAddress: ["address", "business address", "ঠিকানা", "ব্যবসার ঠিকানা"],
  phone: ["phone", "mobile", "ফোন", "মোবাইল"],
  whatsapp: ["whatsapp", "wa", "হোয়াটসঅ্যাপ", "হোয়াটস অ্যাপ"],
  description: ["description", "details", "বিবরণ", "বিস্তারিত"],
  status: ["status", "অবস্থা"],
  isFeatured: ["featured", "is featured", "উল্লেখযোগ্য"],
};

/** Normalize a header cell for alias matching. */
function normalizeHeader(value: string): string {
  return toEnDigits(String(value ?? "")).trim().toLowerCase().replace(/\s+/g, " ");
}

/** Auto-map: exact alias match per field, each source column used once. */
export function detectMapping(headers: string[]): Partial<Record<ImportFieldKey, number>> {
  const normalized = headers.map(normalizeHeader);
  const used = new Set<number>();
  const mapping: Partial<Record<ImportFieldKey, number>> = {};

  for (const field of IMPORT_FIELD_KEYS) {
    const idx = normalized.findIndex((h, i) => !used.has(i) && FIELD_ALIASES[field].includes(h));
    if (idx >= 0) {
      mapping[field] = idx;
      used.add(idx);
    }
  }
  return mapping;
}

// ─── Row validation ────────────────────────────────────────────────────────

export type ImportRowError = { row: number; field: string; message: string };

export type ValidatedMemberRow = {
  name: string;
  businessName: string;
  businessType: string;
  categoryName: string;
  categoryId: number;
  businessAddress: string;
  phone: string;
  whatsapp: string;
  description: string;
  status: "ACTIVE" | "INACTIVE";
  isFeatured: boolean;
};

export type ImportValidationResult = {
  validRows: ValidatedMemberRow[];
  errors: ImportRowError[];
};

const PHONE_RE = /^[+0-9][0-9\s\-()]{5,23}$/;

const FEATURED_TRUE = new Set(["yes", "true", "1", "হ্যাঁ", "হাঁ"]);
const FEATURED_FALSE = new Set(["no", "false", "0", "না"]);
const STATUS_ACTIVE = new Set(["active", "সক্রিয়"]);
const STATUS_INACTIVE = new Set(["inactive", "নিষ্ক্রিয়"]);

export const IMPORT_MAX_ROWS = 500;

/**
 * Apply the column mapping to raw string rows and validate every row with
 * row-level Bengali errors. categoryName resolves against current categories.
 */
export function applyAndValidateRows(
  rows: Record<string, string>[],
  mapping: Partial<Record<ImportFieldKey, number>>,
  categories: { id: number; nameBn: string }[],
  headers: string[],
): ImportValidationResult {
  const validRows: ValidatedMemberRow[] = [];
  const errors: ImportRowError[] = [];

  for (const field of IMPORT_REQUIRED_FIELDS) {
    if (mapping[field] === undefined) {
      errors.push({ row: 0, field, message: `"${IMPORT_FIELD_LABELS_BN[field]}" কলাম ম্যাপ করা হয়নি — ম্যাপিং ঠিক করুন।` });
    }
  }
  if (errors.length > 0) return { validRows, errors };

  const categoryByAlias = new Map<string, { id: number; nameBn: string }>();
  for (const cat of categories) {
    categoryByAlias.set(normalizeHeader(cat.nameBn), cat);
  }

  rows.forEach((raw, index) => {
    const rowNumber = index + 1;
    const get = (field: ImportFieldKey): string => {
      const idx = mapping[field];
      const value = idx === undefined ? undefined : raw[headers[idx]];
      return toEnDigits(String(value ?? "")).trim();
    };

    const name = get("name");
    if (!name) {
      errors.push({ row: rowNumber, field: "name", message: "নাম খালি — সদস্যের নাম অবশ্যই দিতে হবে।" });
    } else if (name.length < 2 || name.length > 120) {
      errors.push({ row: rowNumber, field: "name", message: "নাম ২–১২০ অক্ষরের মধ্যে হতে হবে।" });
    }

    const categoryName = get("categoryName");
    const category = categoryByAlias.get(normalizeHeader(categoryName));
    if (!categoryName) {
      errors.push({ row: rowNumber, field: "categoryName", message: "ক্যাটাগরি খালি — ক্যাটাগরি অবশ্যই দিতে হবে।" });
    } else if (!category) {
      errors.push({
        row: rowNumber,
        field: "categoryName",
        message: `ক্যাটাগরি "${categoryName}" খুঁজে পাওয়া যায়নি — আগে ক্যাটাগরি তৈরি করুন অথবা নাম শুদ্ধ করুন।`,
      });
    }

    const phone = get("phone");
    if (phone && !PHONE_RE.test(phone)) {
      errors.push({ row: rowNumber, field: "phone", message: "ফোন নম্বর সঠিক নয় (শুধু অঙ্ক, +, - ও স্পেস)।" });
    }
    const whatsapp = get("whatsapp");
    if (whatsapp && !PHONE_RE.test(whatsapp)) {
      errors.push({ row: rowNumber, field: "whatsapp", message: "হোয়াটসঅ্যাপ নম্বর সঠিক নয় (শুধু অঙ্ক, +, - ও স্পেস)।" });
    }

    const statusRaw = normalizeHeader(get("status"));
    let status: "ACTIVE" | "INACTIVE" = "ACTIVE";
    if (statusRaw) {
      if (STATUS_ACTIVE.has(statusRaw)) status = "ACTIVE";
      else if (STATUS_INACTIVE.has(statusRaw)) status = "INACTIVE";
      else errors.push({ row: rowNumber, field: "status", message: `অবস্থা "${get("status")}" বোঝা যায়নি — সক্রিয় অথবা নিষ্ক্রিয় লিখুন।` });
    }

    const featuredRaw = normalizeHeader(get("isFeatured"));
    let isFeatured = false;
    if (featuredRaw) {
      if (FEATURED_TRUE.has(featuredRaw)) isFeatured = true;
      else if (FEATURED_FALSE.has(featuredRaw)) isFeatured = false;
      else errors.push({ row: rowNumber, field: "isFeatured", message: `উল্লেখযোগ্য "${get("isFeatured")}" বোঝা যায়নি — হ্যাঁ অথবা না লিখুন।` });
    }

    const businessName = get("businessName");
    if (businessName.length > 150) {
      errors.push({ row: rowNumber, field: "businessName", message: "প্রতিষ্ঠানের নাম খুব লম্বা (সর্বোচ্চ ১৫০ অক্ষর)।" });
    }
    const description = get("description");
    if (description.length > 3000) {
      errors.push({ row: rowNumber, field: "description", message: "বিবরণ খুব লম্বা (সর্বোচ্চ ৩,০০০ অক্ষর)।" });
    }
    const businessAddress = get("businessAddress");
    if (businessAddress.length > 400) {
      errors.push({ row: rowNumber, field: "businessAddress", message: "ঠিকানা খুব লম্বা (সর্বোচ্চ ৪০০ অক্ষর)।" });
    }

    if (errors.some((e) => e.row === rowNumber)) return;

    validRows.push({
      name,
      businessName,
      businessType: get("businessType"),
      categoryName,
      categoryId: category!.id,
      businessAddress,
      phone,
      whatsapp,
      description,
      status,
      isFeatured,
    });
  });

  return { validRows, errors };
}
