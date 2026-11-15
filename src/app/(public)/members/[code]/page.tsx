import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, BadgeCheck, MapPin, MessageCircle, Phone, Store, Tag } from "lucide-react";
import { PageHero } from "@/components/site/page-hero";
import { Reveal } from "@/components/site/reveal";
import { getPublicMemberByCode, waMeHref } from "@/lib/members-public";

export const dynamic = "force-dynamic";

const FALLBACK_PHOTO = "/images/placeholder-avatar.png";

type PageProps = { params: Promise<{ code: string }> };

// ─── SEO metadata per member (§S10 task 3) ─────────────────────────────────

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { code } = await params;
  const member = await getPublicMemberByCode(decodeURIComponent(code));

  if (!member) {
    return {
      title: "সদস্য পাওয়া যায়নি",
      robots: { index: false, follow: false },
    };
  }

  const descriptionParts = [
    member.businessName ? `প্রতিষ্ঠান: ${member.businessName}` : null,
    member.businessType ? `ব্যবসার ধরন: ${member.businessType}` : null,
    member.description?.slice(0, 140) ?? null,
  ].filter(Boolean);

  return {
    title: `${member.name} — সদস্য প্রোফাইল`,
    description:
      descriptionParts.length > 0
        ? `${member.name} (${member.memberCode}) — ${descriptionParts.join(" • ")}`
        : `${member.name} (${member.memberCode}) — ফল আড়তদার ব্যবসায়ী সমবায় সমিতির সম্মানিত সদস্য।`,
    openGraph: {
      title: `${member.name} — সদস্য প্রোফাইল`,
      description:
        descriptionParts.length > 0
          ? descriptionParts.join(" • ")
          : "ফল আড়তদার ব্যবসায়ী সমবায় সমিতির সম্মানিত সদস্য।",
      locale: "bn_BD",
      images: member.photoPath ? [{ url: member.photoPath }] : undefined,
    },
  };
}

// ─── JSON-LD structured data (§S10 task 2) ─────────────────────────────────

function MemberJsonLd({
  member,
}: {
  member: NonNullable<Awaited<ReturnType<typeof getPublicMemberByCode>>>;
}) {
  const json = {
    "@context": "https://schema.org",
    "@type": "Person",
    name: member.name,
    identifier: member.memberCode,
    image: member.photoPath || undefined,
    description: member.description || undefined,
    jobTitle: member.businessType || undefined,
    worksFor: member.businessName
      ? {
          "@type": "Organization",
          name: member.businessName,
          address: member.businessAddress || undefined,
          telephone: member.phone || undefined,
        }
      : undefined,
    telephone: member.phone || undefined,
  };

  return (
    <script
      type="application/ld+json"
      // Structured data built solely from already visibility-gated DB fields.
      dangerouslySetInnerHTML={{ __html: JSON.stringify(json) }}
    />
  );
}

// ─── Page ──────────────────────────────────────────────────────────────────

export default async function MemberProfilePage({ params }: PageProps) {
  const { code } = await params;
  const member = await getPublicMemberByCode(decodeURIComponent(code));

  // Unknown or INACTIVE members are hidden publicly (§S10) — 404 status +
  // the dignified route-level not-found page.
  if (!member) notFound();

  const infoItems = [
    { icon: Store, label: "প্রতিষ্ঠানের নাম", value: member.businessName },
    { icon: Tag, label: "ব্যবসার ধরন", value: member.businessType },
    { icon: MapPin, label: "ব্যবসার ঠিকানা", value: member.businessAddress },
  ].filter((item) => item.value);

  const whatsappHref = member.whatsapp ? waMeHref(member.whatsapp) : null;

  return (
    <>
      <MemberJsonLd member={member} />

      <PageHero
        title="সদস্য প্রোফাইল"
        subtitle="সমিতির সম্মানিত সদস্যের পরিচিতি ও ব্যবসাসংক্রান্ত তথ্য"
      />

      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 md:py-14 lg:px-8">
        {/* Back link */}
        <Reveal>
          <Link
            href="/members"
            className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-primary transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-2"
          >
            <ArrowRight className="size-4" aria-hidden="true" />
            সকল সদস্য
          </Link>
        </Reveal>

        {/* ─── Identity card ───────────────────────────────────────────── */}
        <Reveal delay={80}>
          <article className="mt-4 overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
            {/* Cover: business photo when available, dignified band otherwise */}
            <div className="relative h-40 bg-secondary sm:h-52">
              {member.businessPhotoPath?.trim() ? (
                <Image
                  src={member.businessPhotoPath}
                  alt={`${member.name} — ব্যবসাপ্রতিষ্ঠানের ছবি`}
                  fill
                  sizes="(max-width: 640px) 100vw, 1024px"
                  className="object-cover"
                  unoptimized={member.businessPhotoPath.startsWith("/uploads/")}
                  priority
                />
              ) : (
                <div
                  className="absolute inset-0 bg-gradient-to-r from-primary/90 via-primary/70 to-primary/40"
                  aria-hidden="true"
                />
              )}
              <div
                className="absolute inset-0 bg-gradient-to-t from-card via-transparent to-transparent"
                aria-hidden="true"
              />
            </div>

            <div className="px-5 pb-6 sm:px-8">
              <div className="-mt-16 flex flex-col items-center text-center sm:flex-row sm:items-end sm:text-left">
                <div className="relative size-32 shrink-0 overflow-hidden rounded-full border-4 border-card bg-muted shadow-lg">
                  <Image
                    src={member.photoPath?.trim() || FALLBACK_PHOTO}
                    alt={member.name}
                    fill
                    sizes="128px"
                    className="object-cover"
                    unoptimized={(member.photoPath ?? "").startsWith("/uploads/")}
                    priority
                  />
                </div>
                <div className="mt-4 sm:ml-6 sm:mt-0 sm:pb-1">
                  <h1 className="font-heading text-2xl font-bold leading-snug text-foreground sm:text-3xl">
                    {member.name}
                  </h1>
                  <div className="mt-3 flex flex-wrap items-center justify-center gap-2 sm:justify-start">
                    <span
                      className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3 py-1 text-xs font-bold tracking-wide text-primary-foreground"
                      dir="ltr"
                    >
                      <BadgeCheck className="size-3.5" aria-hidden="true" />
                      {member.memberCode}
                    </span>
                    <span className="inline-flex items-center rounded-full bg-secondary px-3 py-1 text-xs font-semibold text-secondary-foreground">
                      {member.categoryNameBn}
                    </span>
                    {member.isFeatured && (
                      <span className="inline-flex items-center rounded-full bg-gold/15 px-3 py-1 text-xs font-semibold text-gold">
                        উল্লেখযোগ্য সদস্য
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Business details */}
              {infoItems.length > 0 && (
                <dl className="mt-8 grid gap-4 rounded-xl border border-border bg-background/60 p-5 sm:grid-cols-2 lg:grid-cols-3">
                  {infoItems.map((item) => (
                    <div key={item.label} className="flex items-start gap-3">
                      <span
                        className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"
                        aria-hidden="true"
                      >
                        <item.icon className="size-4" />
                      </span>
                      <div className="min-w-0">
                        <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          {item.label}
                        </dt>
                        <dd className="mt-1 break-words text-[15px] font-medium leading-relaxed text-foreground">
                          {item.value}
                        </dd>
                      </div>
                    </div>
                  ))}
                </dl>
              )}

              {/* Contact buttons — rendered only when the member opted in */}
              {(member.phone || whatsappHref) && (
                <div className="mt-6 flex flex-wrap items-center justify-center gap-3 sm:justify-start">
                  {member.phone && (
                    <a
                      href={`tel:${member.phone.replace(/[^+0-9]/g, "")}`}
                      className="inline-flex h-12 min-h-12 items-center gap-2 rounded-lg border border-primary/40 bg-background px-5 text-[15px] font-semibold text-primary transition-colors hover:bg-primary hover:text-primary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-2"
                    >
                      <Phone className="size-4" aria-hidden="true" />
                      ফোন করুন
                    </a>
                  )}
                  {whatsappHref && (
                    <a
                      href={whatsappHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-12 min-h-12 items-center gap-2 rounded-lg bg-gold px-5 text-[15px] font-semibold text-[#241B02] transition-colors hover:bg-gold/85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-2"
                    >
                      <MessageCircle className="size-4" aria-hidden="true" />
                      হোয়াটসঅ্যাপ
                    </a>
                  )}
                </div>
              )}
            </div>
          </article>
        </Reveal>

        {/* ─── Description ─────────────────────────────────────────────── */}
        {member.description?.trim() && (
          <Reveal delay={160}>
            <section
              aria-labelledby="member-about-heading"
              className="mt-6 rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-8"
            >
              <h2 id="member-about-heading" className="font-heading text-xl font-bold text-foreground">
                পরিচিতি
              </h2>
              <span className="mt-2 block h-1 w-12 rounded-full bg-gold" aria-hidden="true" />
              <div className="mt-4 space-y-3 text-[15px] leading-relaxed text-foreground/90">
                {member.description
                  .split(/\r?\n/)
                  .map((line) => line.trim())
                  .filter(Boolean)
                  .map((line, index) => (
                    <p key={index}>{line}</p>
                  ))}
              </div>
            </section>
          </Reveal>
        )}
      </div>
    </>
  );
}
