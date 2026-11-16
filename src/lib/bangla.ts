const BN_DIGITS = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"];

/** All public-facing timestamps render in Bangladesh time (§S15 sweep). */
export const SITE_TIME_ZONE = "Asia/Dhaka";

export const BN_MONTHS = [
  "জানুয়ারি",
  "ফেব্রুয়ারি",
  "মার্চ",
  "এপ্রিল",
  "মে",
  "জুন",
  "জুলাই",
  "আগস্ট",
  "সেপ্টেম্বর",
  "অক্টোবর",
  "নভেম্বর",
  "ডিসেম্বর",
];

/**
 * Convert Latin digits to Bengali digits.
 * toBn(1234) -> "১২৩৪", toBn("FABSS-0001") -> "FABSS-০০০১"
 */
export function toBn(input: number | string): string {
  return String(input).replace(/[0-9]/g, (digit) => BN_DIGITS[Number(digit)]);
}

/** Convert Bengali digits back to Latin digits (for input validation). */
export function toEnDigits(input: string): string {
  return input.replace(/[০-৯]/g, (digit) => String(BN_DIGITS.indexOf(digit)));
}

/** Human readable file size in Bengali — "১.২ মেগাবাইট", "৩৪৫ কিলোবাইট". */
export function formatBnBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "—";
  if (bytes >= 1024 * 1024) {
    return `${toBn((bytes / (1024 * 1024)).toFixed(1))} মেগাবাইট`;
  }
  if (bytes >= 1024) {
    return `${toBn(Math.round(bytes / 1024))} কিলোবাইট`;
  }
  return `${toBn(bytes)} বাইট`;
}

/** Resolve a date's wall-clock parts in the site timezone (Asia/Dhaka). */
function dhakaParts(date: Date): { day: number; monthIndex: number; year: number; hour: number; minute: number } {
  const fmt = new Intl.DateTimeFormat("en-GB", {
    timeZone: SITE_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  const parts = Object.fromEntries(fmt.formatToParts(date).map((p) => [p.type, p.value]));
  return {
    day: Number(parts.day),
    monthIndex: Number(parts.month) - 1,
    year: Number(parts.year),
    hour: Number(parts.hour),
    minute: Number(parts.minute),
  };
}

/** Format a date as "১৫ নভেম্বর ২০২৫" (Asia/Dhaka) */
export function formatBnDate(value: Date | string | number): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const { day, monthIndex, year } = dhakaParts(date);
  return `${toBn(day)} ${BN_MONTHS[monthIndex]} ${toBn(year)}`;
}

/** Format a date with a Bengali day-part, e.g. "১৫ নভেম্বর ২০২৫, বিকাল ০৪:৩০" (Asia/Dhaka) */
export function formatBnDateTime(value: Date | string | number): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  const { hour, minute } = dhakaParts(date);
  const dayPart =
    hour < 4 ? "রাত" : hour < 6 ? "ভোর" : hour < 12 ? "সকাল" : hour < 16 ? "দুপুর" : hour < 18 ? "বিকাল" : hour < 20 ? "সন্ধ্যা" : "রাত";
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;

  return `${formatBnDate(date)}, ${dayPart} ${toBn(hour12)}:${toBn(minute)}`;
}
