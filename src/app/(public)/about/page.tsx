/**
 * Public /about (§S7) — association information page. Published sections
 * render in the admin-defined order with a sticky anchor sub-nav, rich
 * markdown typography and an optional PDF download (গঠনতন্ত্র). Unpublished
 * or missing content never renders — no placeholder text leaks publicly.
 */
import Image from "next/image";
import { Construction, FileDown } from "lucide-react";
import { db } from "@/lib/db";
import { buildPageMetadata } from "@/lib/seo";
import { getPublicSiteConfig } from "@/lib/settings";
import { toBn } from "@/lib/bangla";
import { EmptyState } from "@/components/site/empty-state";
import { PageHero } from "@/components/site/page-hero";
import { Reveal } from "@/components/site/reveal";
import { MarkdownContent } from "@/components/site/markdown-content";
import { Button } from "@/components/ui/button";

// Admin saves revalidate this page — render from fresh data every request
// for consistency with the rest of the public site.
export const dynamic = "force-dynamic";

export async function generateMetadata() {
  return buildPageMetadata({
    path: "/about",
    title: "আমাদের সম্পর্কে",
    description:
      "ফল আড়তদার ব্যবসায়ী সমবায় সমিতির পরিচিতি, লক্ষ্য ও উদ্দেশ্য, গঠনতন্ত্র এবং সংগঠনের ইতিহাস — একসঙ্গে ঐক্য ও মর্যাদা নিয়ে এগিয়ে চলার গল্প।",
  });
}

export default async function AboutPage() {
  const [sections, cfg] = await Promise.all([
    db.aboutSection.findMany({
      where: { isPublished: true },
      orderBy: { sortOrder: "asc" },
      select: { id: true, slug: true, titleBn: true, content: true, imagePath: true, pdfPath: true },
    }),
    getPublicSiteConfig(),
  ]);

  return (
    <>
      <PageHero
        title="আমাদের সম্পর্কে"
        subtitle="ফল আড়তদার ব্যবসায়ী সমবায় সমিতির পরিচিতি, ইতিহাস, লক্ষ্য ও উদ্দেশ্য, কার্যক্রম এবং গঠনতন্ত্র — এক পাতায়।"
      />

      {sections.length > 0 && (
        <nav
          aria-label="সেকশন তালিকা"
          className="sticky top-16 z-40 border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/85 md:top-20"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <ul className="flex items-center gap-1 overflow-x-auto py-2.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {sections.map((section, index) => (
                <li key={section.slug}>
                  <a
                    href={`#${section.slug}`}
                    className="flex items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
                  >
                    <span className="text-xs font-semibold text-gold" aria-hidden>
                      {toBn(index + 1)}
                    </span>
                    {section.titleBn}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </nav>
      )}

      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 md:py-16 lg:px-8">
        {sections.length === 0 ? (
          <EmptyState
            icon={Construction}
            title="বিভাগটি নির্মাণাধীন"
            description="সমিতির পরিচিতি ও তথ্য প্রশাসক প্যানেল থেকে প্রকাশ করা হলে এখানে দেখা যাবে।"
          />
        ) : (
          <div className="space-y-14 md:space-y-16">
            {sections.map((section, index) => (
              <Reveal key={section.id}>
                <section
                  id={section.slug}
                  aria-labelledby={`about-heading-${section.slug}`}
                  className="scroll-mt-36 rounded-2xl border border-border/70 bg-card p-5 shadow-sm sm:p-8 md:scroll-mt-44 md:p-10"
                >
                  <div className="mb-6 flex items-start gap-4">
                    <span
                      className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary font-heading text-lg font-bold text-primary-foreground shadow-sm"
                      aria-hidden
                    >
                      {toBn(index + 1)}
                    </span>
                    <div className="min-w-0">
                      <h2
                        id={`about-heading-${section.slug}`}
                        className="font-heading text-2xl font-bold leading-snug text-primary md:text-3xl"
                      >
                        {section.titleBn}
                      </h2>
                      <span className="mt-3 block h-1 w-14 rounded-full bg-gold" aria-hidden />
                    </div>
                  </div>

                  {section.imagePath && (
                    <div className="mb-6 overflow-hidden rounded-xl border border-border shadow-sm">
                      <Image
                        src={section.imagePath}
                        alt={`${section.titleBn} — সমিতির ছবি`}
                        width={960}
                        height={540}
                        sizes="(max-width: 768px) 100vw, 896px"
                        className="h-auto w-full max-h-[420px] object-cover"
                        unoptimized={section.imagePath.startsWith("/uploads/")}
                      />
                    </div>
                  )}

                  <MarkdownContent content={section.content} />

                  {section.pdfPath && (
                    <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-gold/40 bg-gold/10 p-4">
                      <div className="flex items-center gap-3">
                        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-gold/20 text-[#7a610f]" aria-hidden>
                          <FileDown className="size-5" />
                        </span>
                        <div>
                          <p className="text-sm font-semibold text-foreground">
                            {section.slug === "constitution" ? "সমিতির গঠনতন্ত্র" : "সংযুক্তি"}
                          </p>
                          <p className="text-xs text-muted-foreground">PDF ফাইল — নতুন ট্যাবে খুলবে</p>
                        </div>
                      </div>
                      <Button asChild className="min-h-11 gap-2 bg-gold text-[#241B02] hover:bg-gold/90">
                        <a href={section.pdfPath} download target="_blank" rel="noopener">
                          <FileDown className="size-4" aria-hidden />
                          ডাউনলোড করুন
                        </a>
                      </Button>
                    </div>
                  )}
                </section>
              </Reveal>
            ))}
          </div>
        )}

        <p className="mt-12 text-center text-sm text-muted-foreground">
          {cfg.nameBn} — {cfg.tagline}
        </p>
      </div>
    </>
  );
}
