/**
 * SEO metadata factory (§10) — every public page composes its metadata
 * through buildPageMetadata() so that title/description templates come from
 * site settings while canonical + Open Graph (+ Twitter card) are emitted
 * consistently with og:locale=bn_BD.
 */
import type { Metadata } from "next";
import { getPublicSiteConfig } from "@/lib/settings";

export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export type PageMetaInput = {
  /** Canonical path, e.g. "/members" or "/notices/<slug>". "/" for home. */
  path: string;
  /** Page title; omit on home to use the settings-driven default title. */
  title?: string;
  /** Page description; falls back to the settings-driven site description. */
  description?: string;
  /** Per-page OG image override; falls back to the settings OG image. */
  image?: string | null;
  /** OG type — "article" for notices. */
  type?: "website" | "article";
  /** Extra robots directives (e.g. noindex for not-found fallbacks). */
  robots?: Metadata["robots"];
  /** Article published time (notices). */
  publishedTime?: string;
};

function absoluteUrl(pathOrUrl: string): string {
  if (/^https?:\/\//.test(pathOrUrl)) return pathOrUrl;
  return new URL(pathOrUrl, SITE_URL).toString();
}

export async function buildPageMetadata(input: PageMetaInput): Promise<Metadata> {
  const cfg = await getPublicSiteConfig();

  const description = input.description?.trim() || cfg.seoDescription;
  const image = input.image?.trim() || cfg.ogImage;
  const canonical = absoluteUrl(input.path);
  const ogType = input.type ?? "website";

  // Home (no explicit title) uses the full settings-driven title verbatim —
  // the layout template must NOT append the site name a second time.
  const title: Metadata["title"] = input.title
    ? input.title
    : { absolute: cfg.seoTitle };
  const ogTitle = input.title ?? cfg.seoTitle;

  return {
    title,
    description,
    alternates: { canonical },
    robots: input.robots,
    openGraph: {
      title: ogTitle,
      description,
      url: canonical,
      type: ogType,
      locale: "bn_BD",
      siteName: cfg.nameBn,
      images: [{ url: image, width: 1200, height: 630, alt: cfg.nameBn }],
      ...(ogType === "article" && input.publishedTime ? { publishedTime: input.publishedTime } : {}),
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [image],
    },
  };
}
