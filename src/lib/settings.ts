/**
 * Site settings reader with an in-memory cache — PROJECT_PLAN.md §10.
 * Call invalidateSettingsCache() after any admin settings mutation.
 */
import { db } from "@/lib/db";
import { SITE_DESCRIPTION, SITE_NAME_BN, SITE_SHORT_NAME, SITE_TAGLINE } from "@/lib/site-defaults";

export type SettingsMap = Record<string, string>;

type CacheEntry = { values: SettingsMap; groups: Record<string, string[]> };

const globalForSettings = globalThis as unknown as { __fabssSettingsCache?: CacheEntry | null };

export function invalidateSettingsCache(): void {
  globalForSettings.__fabssSettingsCache = null;
}

async function load(): Promise<CacheEntry> {
  const cached = globalForSettings.__fabssSettingsCache;
  if (cached) return cached;

  const rows = await db.siteSetting.findMany({ select: { key: true, value: true, group: true } });
  const values: SettingsMap = {};
  const groups: Record<string, string[]> = {};
  for (const row of rows) {
    values[row.key] = row.value;
    (groups[row.group] ??= []).push(row.key);
  }
  const entry: CacheEntry = { values, groups };
  globalForSettings.__fabssSettingsCache = entry;
  return entry;
}

export async function getSettings(): Promise<SettingsMap> {
  return (await load()).values;
}

export async function getSetting(key: string, fallback = ""): Promise<string> {
  const { values } = await load();
  return values[key] || fallback;
}

export async function getSettingsGroup(group: string): Promise<SettingsMap> {
  const { values, groups } = await load();
  const result: SettingsMap = {};
  for (const key of groups[group] ?? []) result[key] = values[key];
  return result;
}

// ─── Public site config (§S4) ──────────────────────────────────────────────

export type PublicSiteConfig = {
  nameBn: string;
  nameEn: string;
  shortName: string;
  tagline: string;
  establishedYear: string;
  address: string;
  phone: string;
  whatsapp: string;
  email: string;
  facebook: string;
  youtube: string;
  whatsappLink: string;
  logoPath: string;
  footerText: string;
  seoTitle: string;
  seoDescription: string;
  ogImage: string;
};

const FALLBACK_SITE_CONFIG: PublicSiteConfig = {
  nameBn: SITE_NAME_BN,
  nameEn: "Fruit Aratdar Business Cooperative Society",
  shortName: SITE_SHORT_NAME,
  tagline: SITE_TAGLINE,
  establishedYear: "",
  address: "",
  phone: "",
  whatsapp: "",
  email: "",
  facebook: "",
  youtube: "",
  whatsappLink: "",
  logoPath: "/images/logo.jpg",
  footerText: "",
  seoTitle: `${SITE_NAME_BN} | FABSS`,
  seoDescription: SITE_DESCRIPTION,
  ogImage: "/images/hero-market.jpg",
};

/**
 * Settings-driven public branding/contact/SEO with safe fallbacks — the
 * public site must render even if the DB is briefly unavailable.
 */
export async function getPublicSiteConfig(): Promise<PublicSiteConfig> {
  try {
    const s = await getSettings();
    return {
      nameBn: s.site_name_bn?.trim() || FALLBACK_SITE_CONFIG.nameBn,
      nameEn: s.site_name_en?.trim() || FALLBACK_SITE_CONFIG.nameEn,
      shortName: s.short_name?.trim() || FALLBACK_SITE_CONFIG.shortName,
      tagline: s.tagline_bn?.trim() || FALLBACK_SITE_CONFIG.tagline,
      establishedYear: s.established_year?.trim() || "",
      address: s.address_bn?.trim() || "",
      phone: s.phone?.trim() || "",
      whatsapp: s.whatsapp?.trim() || "",
      email: s.email?.trim() || "",
      facebook: s.facebook_url?.trim() || "",
      youtube: s.youtube_url?.trim() || "",
      whatsappLink: s.whatsapp_link?.trim() || "",
      logoPath: s.logo_path?.trim() || FALLBACK_SITE_CONFIG.logoPath,
      footerText: s.footer_text_bn?.trim() || "",
      seoTitle: s.seo_title?.trim() || FALLBACK_SITE_CONFIG.seoTitle,
      seoDescription: s.seo_description?.trim() || FALLBACK_SITE_CONFIG.seoDescription,
      ogImage: s.og_image?.trim() || FALLBACK_SITE_CONFIG.ogImage,
    };
  } catch {
    return FALLBACK_SITE_CONFIG;
  }
}
