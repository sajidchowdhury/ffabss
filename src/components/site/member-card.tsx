/**
 * Public directory member card (§S10) — a dignified, uniform card so every
 * member is presented equally. The whole card links to the member profile.
 * Server component (no interactivity needed).
 */
import Image from "next/image";
import Link from "next/link";
import { Store } from "lucide-react";

const FALLBACK_PHOTO = "/images/placeholder-avatar.png";

export type MemberCardData = {
  memberCode: string;
  name: string;
  businessName: string | null;
  businessType?: string | null;
  categoryNameBn: string;
  photoPath: string | null;
  isFeatured: boolean;
};

export function MemberCard({ member }: { member: MemberCardData }) {
  return (
    <Link
      href={`/members/${encodeURIComponent(member.memberCode)}`}
      className="group flex h-full flex-col items-center rounded-2xl border border-border bg-card p-5 text-center shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-gold/50 hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-2"
      aria-label={`${member.name} — সদস্য প্রোফাইল`}
    >
      <div className="relative size-24 shrink-0 overflow-hidden rounded-full border-2 border-primary/20 bg-muted shadow-sm transition-colors group-hover:border-gold/50">
        <Image
          src={member.photoPath?.trim() || FALLBACK_PHOTO}
          alt={member.name}
          fill
          sizes="96px"
          className="object-cover"
          unoptimized={(member.photoPath ?? "").startsWith("/uploads/")}
        />
      </div>

      <h3 className="mt-4 line-clamp-2 w-full font-heading text-base font-bold leading-snug text-foreground">
        {member.name}
      </h3>

      {member.businessName && (
        <p className="mt-1 line-clamp-2 w-full text-sm text-muted-foreground">
          {member.businessName}
        </p>
      )}

      <span className="mt-3 inline-flex max-w-full items-center gap-1.5 rounded-full bg-secondary px-3 py-1 text-xs font-semibold text-secondary-foreground">
        <Store className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
        <span className="truncate">{member.categoryNameBn}</span>
      </span>

      {member.isFeatured && (
        <span className="mt-2 inline-flex items-center rounded-full bg-gold/15 px-2.5 py-0.5 text-[11px] font-semibold text-gold">
          উল্লেখযোগ্য সদস্য
        </span>
      )}

      <span
        className="mt-3 inline-block rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-semibold tracking-wide text-primary"
        dir="ltr"
      >
        {member.memberCode}
      </span>
    </Link>
  );
}
