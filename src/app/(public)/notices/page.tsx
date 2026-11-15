import { Megaphone, Search, SearchX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/site/empty-state";
import { ListPagination } from "@/components/site/list-pagination";
import { NoticeCard } from "@/components/site/notice-card";
import { PageHero } from "@/components/site/page-hero";
import { Reveal } from "@/components/site/reveal";
import { toBn, toEnDigits } from "@/lib/bangla";
import {
  countPublishedNotices,
  getPublicNoticeCategories,
  getPublicNotices,
  PUBLIC_NOTICE_PAGE_SIZE,
} from "@/lib/notices-public";
import { cn } from "@/lib/utils";
import { buildPageMetadata } from "@/lib/seo";

export async function generateMetadata() {
  return buildPageMetadata({
    path: "/notices",
    title: "নোটিশ বোর্ড",
    description:
      "ফল আড়তদার ব্যবসায়ী সমবায় সমিতির সকল বিজ্ঞপ্তি ও ঘোষণা — সভা, সিদ্ধান্ত, সদস্য সংক্রান্ত নির্দেশনা ও গুরুত্বপূর্ণ তথ্য।",
  });
}

export const dynamic = "force-dynamic";

type RawSearchParams = Record<string, string | string[] | undefined>;

function single(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

function buildHref(params: { q: string; categoryId?: number; page: number }): string {
  const sp = new URLSearchParams();
  if (params.q) sp.set("q", params.q);
  if (params.categoryId !== undefined) sp.set("category", String(params.categoryId));
  if (params.page > 1) sp.set("page", String(params.page));
  const qs = sp.toString();
  return qs ? `/notices?${qs}` : "/notices";
}

export default async function NoticesPage({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const raw = await searchParams;

  const q = single(raw.q).trim().slice(0, 120);
  const categoryRaw = toEnDigits(single(raw.category)).trim();
  const categoryId = categoryRaw && /^\d+$/.test(categoryRaw) ? Number.parseInt(categoryRaw, 10) : undefined;
  const pageRaw = toEnDigits(single(raw.page)).trim();
  const page = pageRaw && /^\d+$/.test(pageRaw) ? Math.max(1, Number.parseInt(pageRaw, 10)) : 1;

  const [result, categories, totalPublished] = await Promise.all([
    getPublicNotices({ q: q || undefined, categoryId, page, pageSize: PUBLIC_NOTICE_PAGE_SIZE }),
    getPublicNoticeCategories(),
    countPublishedNotices(),
  ]);

  const isFiltered = Boolean(q) || categoryId !== undefined;
  const activeCategory = categories.find((c) => c.id === categoryId);

  return (
    <>
      <PageHero
        title="নোটিশ বোর্ড"
        subtitle="সমিতির বিজ্ঞপ্তি, ঘোষণা ও নির্দেশনাবলি — সভা, সিদ্ধান্ত ও সদস্য সংক্রান্ত সর্বশেষ তথ্য।"
      />

      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 md:py-14 lg:px-8">
        {/* ─── Search + category chips ───────────────────────────────────── */}
        <Reveal>
          <div className="rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5">
            <form action="/notices" method="GET" role="search" className="flex flex-col gap-3 sm:flex-row">
              {categoryId !== undefined && <input type="hidden" name="category" value={categoryId} />}
              <div className="relative flex-1">
                <Search
                  className="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <label htmlFor="notice-search" className="sr-only">
                  নোটিশের শিরোনাম বা বিষয়বস্তু লিখুন
                </label>
                <input
                  id="notice-search"
                  type="search"
                  name="q"
                  defaultValue={q}
                  maxLength={120}
                  placeholder="নোটিশের শিরোনাম অথবা বিষয়বস্তু দিয়ে খুঁজুন…"
                  className="h-12 w-full rounded-lg border border-border bg-background pl-11 pr-4 text-[15px] text-foreground placeholder:text-muted-foreground focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/40"
                />
              </div>
              <Button
                type="submit"
                size="lg"
                className="h-12 min-h-12 bg-primary px-6 text-[16px] font-semibold text-primary-foreground hover:bg-primary/90"
              >
                অনুসন্ধান
              </Button>
            </form>

            <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="ক্যাটাগরি অনুযায়ী ফিল্টার">
              <a
                href={buildHref({ q, page: 1 })}
                aria-current={categoryId === undefined ? "true" : undefined}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-2",
                  categoryId === undefined
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-background text-foreground hover:border-gold/60 hover:bg-gold/10",
                )}
              >
                সব নোটিশ
                <span className={cn("rounded-full px-2 py-0.5 text-xs", categoryId === undefined ? "bg-primary-foreground/20" : "bg-secondary")}>
                  {toBn(totalPublished)}
                </span>
              </a>
              {categories.map((category) => {
                const isActive = category.id === categoryId;
                return (
                  <a
                    key={category.id}
                    href={buildHref({ q, categoryId: category.id, page: 1 })}
                    aria-current={isActive ? "true" : undefined}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-2",
                      isActive
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-background text-foreground hover:border-gold/60 hover:bg-gold/10",
                    )}
                  >
                    {category.nameBn}
                    <span className={cn("rounded-full px-2 py-0.5 text-xs", isActive ? "bg-primary-foreground/20" : "bg-secondary")}>
                      {toBn(category.noticeCount)}
                    </span>
                  </a>
                );
              })}
            </div>
          </div>
        </Reveal>

        {/* ─── Result count ──────────────────────────────────────────────── */}
        {result.total > 0 && (
          <p className="mt-8 text-center text-[15px] font-medium text-muted-foreground" aria-live="polite">
            {isFiltered ? (
              <>
                {q && <>“{q}” অনুসন্ধানে</>}
                {q && activeCategory ? " ও " : ""}
                {activeCategory && <>{activeCategory.nameBn} ক্যাটাগরিতে</>}
                মোট <strong className="font-bold text-foreground">{toBn(result.total)}</strong>টি নোটিশ পাওয়া গেছে
              </>
            ) : (
              <>
                মোট <strong className="font-bold text-foreground">{toBn(result.total)}</strong>টি প্রকাশিত নোটিশ
              </>
            )}
          </p>
        )}

        {/* ─── Board grid ────────────────────────────────────────────────── */}
        {result.notices.length > 0 ? (
          <>
            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 md:gap-6">
              {result.notices.map((notice, index) => (
                <Reveal key={notice.slug} delay={(index % 3) * 90} className="h-full">
                  <NoticeCard notice={notice} />
                </Reveal>
              ))}
            </div>

            <ListPagination
              page={result.page}
              totalPages={result.totalPages}
              hrefFor={(p) => buildHref({ q, categoryId, page: p })}
              className="mt-10"
            />
          </>
        ) : totalPublished === 0 ? (
          <div className="mt-10">
            <EmptyState
              icon={Megaphone}
              title="এখনো কোনো নোটিশ প্রকাশিত হয়নি"
              description="সমিতির বিজ্ঞপ্তি প্রকাশ করা হলে এখানে দেখা যাবে।"
            />
          </div>
        ) : (
          <div className="mt-10">
            <EmptyState
              icon={SearchX}
              title="কোনো নোটিশ পাওয়া যায়নি"
              description="অনুসন্ধান শব্দ বা নির্বাচিত ক্যাটাগরি পরিবর্তন করে আবার চেষ্টা করুন।"
              action={
                <Button
                  asChild
                  variant="outline"
                  className="min-h-11 border-primary/40 font-semibold text-primary hover:bg-primary hover:text-primary-foreground"
                >
                  <a href="/notices">সব নোটিশ দেখুন</a>
                </Button>
              }
            />
          </div>
        )}
      </div>
    </>
  );
}
