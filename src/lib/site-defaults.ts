/**
 * Brand and navigation constants for FABSS.
 * From Session S4 these become DB-backed (site settings table); until then
 * this file is the single fallback source used by header/footer.
 */

export const SITE_NAME_BN = "ফল আড়তদার ব্যবসায়ী সমবায় সমিতি";
export const SITE_NAME_BN_LINE1 = "ফল আড়তদার ব্যবসায়ী";
export const SITE_NAME_BN_LINE2 = "সমবায় সমিতি";
export const SITE_SHORT_NAME = "FABSS";
export const SITE_TAGLINE = "ঐক্য, সম্মান ও সহযোগিতায় এগিয়ে যাই";
export const SITE_DESCRIPTION =
  "ফল ব্যবসায়ীদের অধিকার, মর্যাদা ও পারস্পরিক সহযোগিতা নিশ্চিত করতে আমরা একসঙ্গে কাজ করছি।";

/** Default slogan shown on every hero slide (per-slide captions may override). */
export const DEFAULT_HERO_TAGLINE = "একতাই আমাদের শক্তি, সম্মানই আমাদের প্রতিশ্রুতি";

export type NavItem = {
  href: string;
  label: string;
};

export const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "হোম" },
  { href: "/about", label: "আমাদের সম্পর্কে" },
  { href: "/committee", label: "কার্যনির্বাহী কমিটি" },
  { href: "/members", label: "সদস্য পরিচিতি" },
  { href: "/notices", label: "নোটিশ বোর্ড" },
  { href: "/complaints", label: "অভিযোগ ও সহযোগিতা" },
];

/**
 * Contact information — intentionally empty until the administrator fills it
 * in through the admin panel (Session S4: site settings). Footer renders the
 * contact column only when a value exists; no invented facts.
 */
export const SITE_CONTACT = {
  address: "",
  phone: "",
  email: "",
  whatsapp: "",
  facebook: "",
  youtube: "",
};

/**
 * Split the (possibly admin-edited) Bengali association name into two balanced
 * display lines for the header/footer brand block. The seeded 5-word name
 * splits exactly as the original design: "ফল আড়তদার ব্যবসায়ী" / "সমবায় সমিতি".
 */
export function splitSiteNameBn(name: string): [string, string] {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return ["", ""];
  if (words.length <= 2) return [words.join(" "), ""];
  const cut = Math.ceil(words.length / 2);
  return [words.slice(0, cut).join(" "), words.slice(cut).join(" ")];
}
