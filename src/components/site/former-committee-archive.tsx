"use client";

/**
 * FormerCommitteeArchive — §S8-b public history archive. A selectable list of
 * archived committees (tenure-labelled chips); selecting one reveals its
 * members in a compact respectful grid. No phone numbers are shown here —
 * the archive is a historical record (§2.3 privacy).
 */
import { useState } from "react";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { History } from "lucide-react";
import { toBn } from "@/lib/bangla";
import { cn } from "@/lib/utils";

const FALLBACK_PHOTO = "/images/placeholder-avatar.png";

export type ArchiveMember = {
  id: number;
  name: string;
  photoPath: string | null;
  businessName: string | null;
  positionBn: string;
};

export type ArchiveCommittee = {
  id: number;
  nameBn: string;
  tenureStart: string | null;
  tenureEnd: string | null;
  members: ArchiveMember[];
};

function tenureLabel(start: string | null, end: string | null): string {
  if (!start && !end) return "";
  const years: string[] = [];
  if (start) years.push(start.slice(0, 4));
  if (end) years.push(end.slice(0, 4));
  return years.map((year) => toBn(year)).join("–");
}

export function FormerCommitteeArchive({ committees }: { committees: ArchiveCommittee[] }) {
  const [selectedId, setSelectedId] = useState<number | null>(committees[0]?.id ?? null);
  const selected = committees.find((committee) => committee.id === selectedId) ?? null;

  return (
    <div className="space-y-6">
      <div role="tablist" aria-label="পূর্ববর্তী কমিটি নির্বাচন" className="flex flex-wrap justify-center gap-2.5">
        {committees.map((committee) => {
          const active = committee.id === selectedId;
          return (
            <Button
              key={committee.id}
              type="button"
              role="tab"
              aria-selected={active}
              variant="outline"
              onClick={() => setSelectedId(committee.id)}
              className={cn(
                "min-h-11 rounded-full px-5 text-[15px] font-semibold transition-all",
                active
                  ? "border-primary bg-primary text-primary-foreground shadow-md hover:bg-primary/90"
                  : "border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-primary",
              )}
            >
              <History className="size-4" aria-hidden />
              {tenureLabel(committee.tenureStart, committee.tenureEnd) || committee.nameBn}
            </Button>
          );
        })}
      </div>

      {selected && (
        <div className="rounded-3xl border border-border bg-card p-5 shadow-sm sm:p-7">
          <h3 className="text-center font-heading text-lg font-bold text-primary sm:text-xl">{selected.nameBn}</h3>
          {selected.members.length === 0 ? (
            <p className="mt-6 text-center text-sm text-muted-foreground">এই কমিটির সদস্য তথ্য সংরক্ষিত নয়।</p>
          ) : (
            <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 md:gap-6 lg:grid-cols-4">
              {selected.members.map((member) => (
                <div
                  key={member.id}
                  className="rounded-2xl border border-border/70 bg-background p-4 text-center"
                >
                  <div className="relative mx-auto size-16 overflow-hidden rounded-full border border-gold/30 bg-muted">
                    <Image
                      src={member.photoPath?.trim() || FALLBACK_PHOTO}
                      alt={member.name}
                      fill
                      sizes="64px"
                      className="object-cover"
                      unoptimized={(member.photoPath ?? "").startsWith("/uploads/")}
                    />
                  </div>
                  <p className="mt-2.5 truncate text-sm font-bold text-foreground">{member.name}</p>
                  <p className="mt-1 inline-block rounded-full bg-gold/10 px-2.5 py-0.5 text-[11px] font-semibold text-gold">
                    {member.positionBn}
                  </p>
                  {member.businessName && (
                    <p className="mt-1.5 truncate text-xs text-muted-foreground">{member.businessName}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
