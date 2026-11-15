const BN_DIGITS = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"];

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

/** Format a date as "১৫ নভেম্বর ২০২৫" */
export function formatBnDate(value: Date | string | number): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return `${toBn(date.getDate())} ${BN_MONTHS[date.getMonth()]} ${toBn(
    date.getFullYear()
  )}`;
}

/** Format a date with a Bengali day-part, e.g. "১৫ নভেম্বর ২০২৫, বিকাল ০৪:৩০" */
export function formatBnDateTime(value: Date | string | number): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  const hour = date.getHours();
  const dayPart =
    hour < 4 ? "রাত" : hour < 6 ? "ভোর" : hour < 12 ? "সকাল" : hour < 16 ? "দুপুর" : hour < 18 ? "বিকাল" : hour < 20 ? "সন্ধ্যা" : "রাত";
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;
  const minutes = String(date.getMinutes()).padStart(2, "0");

  return `${formatBnDate(date)}, ${dayPart} ${toBn(hour12)}:${toBn(minutes)}`;
}
