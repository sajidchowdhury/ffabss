"use client";

/**
 * Committee member cards (§S8-b public). Elegant responsive cards with gold
 * designation badges, a bio read-more dialog and a contact chip that appears
 * only when the member opted in (showPhone). Two variants:
 *  - CommitteeMemberCard: compact grid card for regular members.
 *  - SpotlightMemberCard: large leadership profile for the president and the
 *    general secretary.
 */
import { useState } from "react";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toBn } from "@/lib/bangla";
import { Building2, Phone, Quote, UserRound } from "lucide-react";

const FALLBACK_PHOTO = "/images/placeholder-avatar.png";

export type CommitteeCardMember = {
  id: number;
  name: string;
  photoPath: string | null;
  businessName: string | null;
  bio: string | null;
  /** Already null unless the member opted in — never rendered otherwise. */
  phone: string | null;
  positionBn: string;
};

function BioDialog({
  member,
  open,
  onOpenChange,
  spotlight,
}: {
  member: CommitteeCardMember;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  spotlight?: boolean;
}) {
  const paragraphs = (member.bio ?? "").split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader className="items-start sm:items-center">
          <div className="flex items-center gap-4">
            <span className={`relative shrink-0 overflow-hidden rounded-full border-2 border-gold/40 bg-muted ${spotlight ? "size-16" : "size-14"}`}>
              <Image
                src={member.photoPath?.trim() || FALLBACK_PHOTO}
                alt={member.name}
                fill
                sizes="64px"
                className="object-cover"
                unoptimized={(member.photoPath ?? "").startsWith("/uploads/")}
              />
            </span>
            <div className="min-w-0 text-left">
              <DialogTitle className="font-heading text-xl">{member.name}</DialogTitle>
              <DialogDescription className="mt-1">
                <span className="inline-block rounded-full bg-gold/15 px-3 py-1 text-xs font-semibold text-gold">
                  {member.positionBn}
                </span>
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>
        <div className="space-y-3 text-[15px] leading-7 text-foreground">
          {paragraphs.length > 0 ? (
            paragraphs.map((paragraph, index) => <p key={index}>{paragraph}</p>)
          ) : (
            <p className="text-muted-foreground">পরিচিতি এখনো যোগ করা হয়নি।</p>
          )}
        </div>
        {member.businessName && (
          <p className="flex items-center gap-2 rounded-lg bg-muted/50 px-3 py-2 text-sm text-muted-foreground">
            <Building2 className="size-4 shrink-0 text-primary" aria-hidden /> {member.businessName}
          </p>
        )}
        {member.phone && (
          <a
            href={`tel:${member.phone}`}
            className="flex items-center justify-center gap-2 rounded-lg border border-primary/30 bg-primary/5 px-3 py-2.5 text-sm font-semibold text-primary transition hover:bg-primary hover:text-primary-foreground"
          >
            <Phone className="size-4" aria-hidden /> {toBn(member.phone)}
          </a>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function CommitteeMemberCard({ member, index }: { member: CommitteeCardMember; index: number }) {
  const [open, setOpen] = useState(false);
  const hasBio = !!member.bio?.trim();

  return (
    <div className="group h-full rounded-2xl border border-border bg-card p-5 text-center shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-lg">
      <div className="relative mx-auto size-24 overflow-hidden rounded-full border-2 border-gold/40 bg-muted shadow-sm">
        <Image
          src={member.photoPath?.trim() || FALLBACK_PHOTO}
          alt={member.name}
          fill
          sizes="96px"
          className="object-cover"
          unoptimized={(member.photoPath ?? "").startsWith("/uploads/")}
        />
      </div>
      <h3 className="mt-4 truncate font-heading text-base font-bold text-foreground">{member.name}</h3>
      <p className="mt-1.5 inline-block rounded-full bg-gold/15 px-3 py-1 text-xs font-semibold text-gold">
        {member.positionBn}
      </p>
      {member.businessName && (
        <p className="mt-2 truncate text-sm text-muted-foreground">{member.businessName}</p>
      )}
      {hasBio && (
        <Button
          type="button"
          variant="link"
          size="sm"
          className="mt-2 h-auto p-0 text-primary hover:text-gold"
          onClick={() => setOpen(true)}
        >
          পরিচিতি পড়ুন
        </Button>
      )}
      {member.phone && (
        <a
          href={`tel:${member.phone}`}
          className="mt-3 flex min-h-11 items-center justify-center gap-2 rounded-lg border border-primary/25 bg-primary/5 px-3 py-2 text-sm font-semibold text-primary transition hover:bg-primary hover:text-primary-foreground"
        >
          <Phone className="size-4 shrink-0" aria-hidden /> {toBn(member.phone)}
        </a>
      )}
      <BioDialog member={member} open={open} onOpenChange={setOpen} />
      <span className="sr-only">{toBn(index + 1)}</span>
    </div>
  );
}

export function SpotlightMemberCard({ member }: { member: CommitteeCardMember }) {
  const [open, setOpen] = useState(false);
  const hasBio = !!member.bio?.trim();

  return (
    <div className="relative overflow-hidden rounded-3xl border border-border bg-card shadow-md transition-shadow hover:shadow-xl">
      <div className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-gold/70 via-gold to-gold/70" aria-hidden />
      <div className="flex flex-col items-center gap-6 p-6 sm:flex-row sm:items-start sm:p-8">
        <div className="relative size-36 shrink-0 overflow-hidden rounded-2xl border-2 border-gold/50 bg-muted shadow-lg sm:size-44">
          <Image
            src={member.photoPath?.trim() || FALLBACK_PHOTO}
            alt={member.name}
            fill
            sizes="(max-width: 640px) 144px, 176px"
            className="object-cover"
            unoptimized={(member.photoPath ?? "").startsWith("/uploads/")}
          />
        </div>
        <div className="min-w-0 flex-1 text-center sm:text-left">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-gold/15 px-3 py-1 text-xs font-bold uppercase tracking-wide text-gold">
            <Quote className="size-3.5" aria-hidden /> {member.positionBn}
          </span>
          <h3 className="mt-3 font-heading text-2xl font-bold text-primary sm:text-3xl">{member.name}</h3>
          {member.businessName && (
            <p className="mt-1.5 flex items-center justify-center gap-2 text-sm text-muted-foreground sm:justify-start">
              <Building2 className="size-4 shrink-0" aria-hidden /> {member.businessName}
            </p>
          )}
          {hasBio && (
            <p className="mt-3 line-clamp-3 text-[15px] leading-7 text-muted-foreground">{member.bio}</p>
          )}
          <div className="mt-4 flex flex-wrap items-center justify-center gap-3 sm:justify-start">
            {hasBio && (
              <Button
                type="button"
                className="min-h-11 bg-primary px-5 text-primary-foreground hover:bg-primary/90"
                onClick={() => setOpen(true)}
              >
                <UserRound className="size-4" aria-hidden /> পরিচিতি পড়ুন
              </Button>
            )}
            {member.phone && (
              <a
                href={`tel:${member.phone}`}
                className="flex min-h-11 items-center gap-2 rounded-lg border border-primary/25 bg-primary/5 px-4 py-2.5 text-sm font-semibold text-primary transition hover:bg-primary hover:text-primary-foreground"
              >
                <Phone className="size-4" aria-hidden /> {toBn(member.phone)}
              </a>
            )}
          </div>
        </div>
      </div>
      <BioDialog member={member} open={open} onOpenChange={setOpen} spotlight />
    </div>
  );
}
