import { Search, SearchX, UsersRound } from "lucide-react";
import { EmptyState } from "@/components/site/empty-state";
import { ListPagination } from "@/components/site/list-pagination";
import { PageHero } from "@/components/site/page-hero";
import { Reveal } from "@/components/site/reveal";
import { MemberCard } from "@/components/site/member-card";
import { Button } from "@/components/ui/button";
import { toBn, toEnDigits } from "@/lib/bangla";
import {
  countActiveMembers,
  getPublicMemberCategories,
  getPublicMembers,
  PUBLIC_MEMBER_PAGE_SIZE,
} from "@/lib/members-public";
import { cn } from "@/lib/utils";
import { buildPageMetadata } from "@/lib/seo";

export async function generateMetadata() {
  return buildPageMetadata({
    path: "/members",
    title: "সদস্য পরিচিতি",
    description:
      "ফল আড়তদার ব্যবসায়ী সমবায় সমিতির সকল সদস্য ও তাঁদের ব্যবসাপ্রতিষ্ঠানের তালিকা — নাম, ব্যবসা অথবা সদস্য নম্বর দিয়ে খুঁজুন, ক্যাটাগরি অনুযায়ী দেখুন।",
  });
}

export const dynamic = "force-dynamic";

type RawSearchParams = Record<string, string | string[] | undefined>;

function single(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

/** Build a query string preserving search/category across chips & pages. */
function buildHref(params: { q: string; categoryId?: number; page: number }): string {
  const sp = new URLSearchParams();
  if (params.q) sp.set("q", params.q);
  if (params.categoryId !== undefined) sp.set("category", String(params.categoryId));
  if (params.page > 1) sp.set("page", String(params.page));
  const qs = sp.toString();
  return qs ? `/members?${qs}` : "/members";
}

export default async function MembersPage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  const raw = await searchParams;

  const q = single(raw.q).trim().slice(0, 120);
  const categoryRaw = toEnDigits(single(raw.category)).trim();
  const categoryId = categoryRaw && /^\d+$/.test(categoryRaw) ? Number.parseInt(categoryRaw, 10) : undefined;
  const pageRaw = toEnDigits(single(raw.page)).trim();
  const page = pageRaw && /^\d+$/.test(pageRaw) ? Math.max(1, Number.parseInt(pageRaw, 10)) : 1;

  const [result, categories, totalActive] = await Promise.all([
    getPublicMembers({ q: q || undefined, categoryId, page, pageSize: PUBLIC_MEMBER_PAGE_SIZE }),
    getPublicMemberCategories(),
    countActiveMembers(),
  ]);

  const isFiltered = Boolean(q) || categoryId !== undefined;
  const activeCategory = categories.find((c) => c.id === categoryId);

  return (
    <>
      <PageHero
        title="সদস্য পরিচিতি"
        subtitle="সমিতির সকল সদস্য ও তাঁদের ব্যবসাপ্রতিষ্ঠানের তালিকা — নাম, প্রতিষ্ঠান অথবা সদস্য নম্বর দিয়ে অনুসন্ধান করুন।"
      />

      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 md:py-14 lg:px-8">
        {/* ─── Search + category chips ───────────────────────────────────── */}
        <Reveal>
          <div className="rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5">
            <form action="/members" method="GET" role="search" className="flex flex-col gap-3 sm:flex-row">
              {categoryId !== undefined && <input type="hidden" name="category" value={categoryId} />}
              <div className="relative flex-1">
                <Search
                  className="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <label htmlFor="member-search" className="sr-only">
                  সদস্যের নাম, প্রতিষ্ঠান অথবা সদস্য নম্বর লিখুন
                </label>
                <input
                  id="member-search"
                  type="search"
                  name="q"
                  defaultValue={q}
                  maxLength={120}
                  placeholder="নাম, প্রতিষ্ঠান অথবা সদস্য নম্বর (যেমন FABSS-0001)…"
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
                    : "border-border bg-background text-foreground hover:border-gold/60 hover:bg-gold/10"
                )}
              >
                সব সদস্য
                <span className={cn("rounded-full px-2 py-0.5 text-xs", categoryId === undefined ? "bg-primary-foreground/20" : "bg-secondary")}>
                  {toBn(totalActive)}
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
                        : "border-border bg-background text-foreground hover:border-gold/60 hover:bg-gold/10"
                    )}
                  >
                    {category.nameBn}
                    <span className={cn("rounded-full px-2 py-0.5 text-xs", isActive ? "bg-primary-foreground/20" : "bg-secondary")}>
                      {toBn(category.memberCount)}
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
                মোট <strong className="font-bold text-foreground">{toBn(result.total)}</strong> জন সদস্য পাওয়া গেছে
              </>
            ) : (
              <>
                মোট <strong className="font-bold text-foreground">{toBn(result.total)}</strong> জন নিবন্ধিত সদস্য
              </>
            )}
          </p>
        )}

        {/* ─── Directory grid ────────────────────────────────────────────── */}
        {result.members.length > 0 ? (
          <>
            <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 md:gap-6 lg:grid-cols-4">
              {result.members.map((member, index) => (
                <Reveal key={member.memberCode} delay={(index % 4) * 80} className="h-full">
                  <MemberCard
                    member={{
                      memberCode: member.memberCode,
                      name: member.name,
                      businessName: member.businessName,
                      businessType: member.businessType,
                      categoryNameBn: member.categoryNameBn,
                      photoPath: member.photoPath,
                      isFeatured: member.isFeatured,
                    }}
                  />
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
        ) : totalActive === 0 ? (
          <div className="mt-10">
            <EmptyState
              icon={UsersRound}
              title="সদস্য তালিকা শীঘ্রই প্রকাশিত হবে"
              description="সমিতির সদস্যদের তথ্য প্রশাসক প্যানেল থেকে যুক্ত করা হলে এখানে প্রকাশ পাবে।"
            />
          </div>
        ) : (
          <div className="mt-10">
            <EmptyState
              icon={SearchX}
              title="কোনো সদস্য পাওয়া যায়নি"
              description="অনুসন্ধান শব্দ বা নির্বাচিত ক্যাটাগরি পরিবর্তন করে আবার চেষ্টা করুন।"
              action={
                <Button
                  asChild
                  variant="outline"
                  className="min-h-11 border-primary/40 font-semibold text-primary hover:bg-primary hover:text-primary-foreground"
                >
                  <a href="/members">সব সদস্য দেখুন</a>
                </Button>
              }
            />
          </div>
        )}
      </div>
    </>
  );
}
