import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, CalendarDays, Download, Eye, FileText, Image as ImageIcon, Pin, Star } from "lucide-react";
import { MarkdownContent } from "@/components/site/markdown-content";
import { NoticeCard } from "@/components/site/notice-card";
import { NoticeViewCounter } from "@/components/site/notice-view-counter";
import { PageHero } from "@/components/site/page-hero";
import { Reveal } from "@/components/site/reveal";
import { formatBnDateTime, toBn } from "@/lib/bangla";
import { getPublicNoticeBySlug, getRelatedNotices } from "@/lib/notices-public";
import { buildPageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

type PageProps = { params: Promise<{ slug: string }> };

// ─── SEO metadata per notice (§S11-b) ──────────────────────────────────────

export async function generateMetadata({ params }: PageProps) {
  const { slug } = await params;
  const notice = await getPublicNoticeBySlug(decodeURIComponent(slug));

  if (!notice) {
    return {
      title: "নোটিশ পাওয়া যায়নি",
      robots: { index: false, follow: false },
    };
  }

  const description =
    notice.excerpt?.trim() ||
    notice.content.replace(/[#*_>\-\n]/g, " ").replace(/\s+/g, " ").trim().slice(0, 160) ||
    "ফল আড়তদার ব্যবসায়ী সমবায় সমিতির বিজ্ঞপ্তি।";

  return buildPageMetadata({
    path: `/notices/${encodeURIComponent(notice.slug)}`,
    title: notice.titleBn,
    description,
    type: "article",
    publishedTime: notice.date.toISOString(),
  });
}

// ─── JSON-LD Article (§S11-b) ──────────────────────────────────────────────

function NoticeJsonLd({ notice }: { notice: NonNullable<Awaited<ReturnType<typeof getPublicNoticeBySlug>>> }) {
  const json = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: notice.titleBn,
    description: notice.excerpt || undefined,
    datePublished: notice.date.toISOString(),
    inLanguage: "bn",
    author: {
      "@type": "Organization",
      name: "ফল আড়তদার ব্যবসায়ী সমবায় সমিতি",
    },
    publisher: {
      "@type": "Organization",
      name: "ফল আড়তদার ব্যবসায়ী সমবায় সমিতি",
    },
  };
  return (
    <script
      type="application/ld+json"
      // Structured data built solely from published DB fields.
      dangerouslySetInnerHTML={{ __html: JSON.stringify(json) }}
    />
  );
}

// ─── Page ──────────────────────────────────────────────────────────────────

export default async function NoticeDetailPage({ params }: PageProps) {
  const { slug } = await params;
  const notice = await getPublicNoticeBySlug(decodeURIComponent(slug));

  // Drafts, archived and scheduled-not-yet notices are hidden publicly.
  if (!notice) notFound();

  const related = await getRelatedNotices(notice.categoryId, notice.id, 3);

  return (
    <>
      <NoticeJsonLd notice={notice} />
      <NoticeViewCounter slug={notice.slug} />

      <PageHero title="নোটিশ বোর্ড" subtitle="সমিতির বিজ্ঞপ্তি, ঘোষণা ও নির্দেশনাবলি" />

      <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 md:py-14 lg:px-8">
        {/* Back link */}
        <Reveal>
          <Link
            href="/notices"
            className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-primary transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-2"
          >
            <ArrowRight className="size-4" aria-hidden="true" />
            সব নোটিশ
          </Link>
        </Reveal>

        {/* ─── Notice article ──────────────────────────────────────────── */}
        <Reveal delay={80}>
          <article className="mt-4 overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
            {/* Meta band */}
            <div className="border-b border-border bg-secondary/40 px-5 py-4 sm:px-8">
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span className="rounded-full bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground">
                  {notice.categoryNameBn}
                </span>
                {notice.isPinned && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-gold/15 px-2.5 py-1 text-xs font-semibold text-gold">
                    <Pin className="size-3.5" aria-hidden="true" /> পিন করা
                  </span>
                )}
                {notice.isImportant && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-destructive/10 px-2.5 py-1 text-xs font-semibold text-destructive">
                    <Star className="size-3.5" aria-hidden="true" /> গুরুত্বপূর্ণ
                  </span>
                )}
                <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                  <CalendarDays className="size-3.5 text-gold" aria-hidden="true" />
                  {formatBnDateTime(notice.date)}
                </span>
                <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                  <Eye className="size-3.5" aria-hidden="true" />
                  {toBn(notice.views)} বার পঠিত
                </span>
              </div>
            </div>

            <div className="px-5 py-6 sm:px-8 sm:py-8">
              <h1 className="font-heading text-2xl font-bold leading-snug text-foreground sm:text-3xl">
                {notice.titleBn}
              </h1>
              {notice.excerpt?.trim() && (
                <p className="mt-3 rounded-xl bg-secondary/50 px-4 py-3 text-[15px] leading-relaxed text-foreground/85">
                  {notice.excerpt}
                </p>
              )}

              <div className="mt-6">
                <MarkdownContent content={notice.content} />
              </div>

              {/* Attachments */}
              {notice.attachments.length > 0 && (
                <section aria-labelledby="notice-attachments" className="mt-8">
                  <h2 id="notice-attachments" className="font-heading text-lg font-bold text-foreground">
                    সংযুক্ত ফাইল ({toBn(notice.attachments.length)})
                  </h2>
                  <ul className="mt-3 space-y-2">
                    {notice.attachments.map((attachment) => (
                      <li key={attachment.id}>
                        <a
                          href={attachment.filePath}
                          download={attachment.originalName}
                          className="flex items-center gap-3 rounded-xl border border-border bg-background px-4 py-3 transition-colors hover:border-gold/50 hover:bg-gold/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-2"
                        >
                          <span
                            className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"
                            aria-hidden="true"
                          >
                            {attachment.mimeType === "application/pdf" ? (
                              <FileText className="size-5" />
                            ) : (
                              <ImageIcon className="size-5" />
                            )}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-semibold text-foreground">
                              {attachment.originalName}
                            </span>
                            <span className="block text-xs text-muted-foreground">
                              {attachment.mimeType === "application/pdf" ? "পিডিএফ ফাইল" : "ছবি"} ·{" "}
                              {attachment.size < 1024 * 1024
                                ? `${toBn((attachment.size / 1024).toFixed(1))} কিলোবাইট`
                                : `${toBn((attachment.size / (1024 * 1024)).toFixed(1))} মেগাবাইট`}
                            </span>
                          </span>
                          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground">
                            <Download className="size-3.5" aria-hidden="true" />
                            ডাউনলোড
                          </span>
                        </a>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>
          </article>
        </Reveal>

        {/* ─── Related notices ─────────────────────────────────────────── */}
        {related.length > 0 && (
          <Reveal delay={160}>
            <section aria-labelledby="related-notices" className="mt-10">
              <h2 id="related-notices" className="font-heading text-xl font-bold text-foreground">
                এই ক্যাটাগরির আরও নোটিশ
              </h2>
              <span className="mt-2 block h-1 w-12 rounded-full bg-gold" aria-hidden="true" />
              <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {related.map((item) => (
                  <NoticeCard key={item.slug} notice={item} />
                ))}
              </div>
            </section>
          </Reveal>
        )}
      </div>
    </>
  );
}
