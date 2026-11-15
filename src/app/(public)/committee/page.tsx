import { Network, UsersRound } from "lucide-react";
import { EmptyState } from "@/components/site/empty-state";
import { PageHero } from "@/components/site/page-hero";
import { Reveal } from "@/components/site/reveal";
import { SectionHeading } from "@/components/site/section-heading";
import { CommitteeMemberCard, SpotlightMemberCard, type CommitteeCardMember } from "@/components/site/committee-member-card";
import { FormerCommitteeArchive } from "@/components/site/former-committee-archive";
import { findLeaders, getCurrentCommittee, getFormerCommittees, type PublicCommittee, type PublicCommitteeMember } from "@/lib/committee";
import { toBn } from "@/lib/bangla";
import { buildPageMetadata } from "@/lib/seo";

export async function generateMetadata() {
  return buildPageMetadata({
    path: "/committee",
    title: "কার্যনির্বাহী কমিটি",
    description:
      "ফল আড়তদার ব্যবসায়ী সমবায় সমিতির বর্তমান ও পূর্ববর্তী কার্যনির্বাহী কমিটির সদস্যবৃন্দ — নেতৃত্ব, পদ ও মেয়াদের পূর্ণ তালিকা।",
  });
}

export const dynamic = "force-dynamic";

function toCardMember(member: PublicCommitteeMember): CommitteeCardMember {
  return {
    id: member.id,
    name: member.name,
    photoPath: member.photoPath,
    businessName: member.businessName,
    bio: member.bio,
    phone: member.phone,
    positionBn: member.positionBn,
  };
}

function TenureBand({ committee }: { committee: PublicCommittee }) {
  const from = committee.tenureStart ? toBn(committee.tenureStart.slice(0, 4)) : null;
  const to = committee.tenureEnd ? toBn(committee.tenureEnd.slice(0, 4)) : null;
  const tenure = from && to ? `${from}–${to}` : null;
  return (
    <div className="flex flex-wrap items-center justify-center gap-3">
      <span className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-1.5 text-sm font-semibold text-primary-foreground shadow-sm">
        <Network className="size-4" aria-hidden /> {committee.nameBn}
      </span>
      {tenure && (
        <span className="rounded-full border border-gold/50 bg-gold/10 px-4 py-1.5 text-sm font-semibold text-gold">
          মেয়াদ: {tenure}
        </span>
      )}
    </div>
  );
}

export default async function CommitteePage() {
  const [current, former] = await Promise.all([getCurrentCommittee(), getFormerCommittees()]);

  const members = current?.members ?? [];
  const { president, generalSecretary } = findLeaders(members);
  const restMembers = members.filter((m) => m.id !== president?.id && m.id !== generalSecretary?.id);

  return (
    <>
      <PageHero
        title="কার্যনির্বাহী কমিটি"
        subtitle="সমিতির নেতৃত্ব ও পরিচালনা পর্ষদের সদস্যবৃন্দ"
      />

      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        {/* ─── Current committee ─────────────────────────────────────────── */}
        {current && members.length > 0 ? (
          <div className="space-y-12">
            <Reveal>
              <TenureBand committee={current} />
            </Reveal>

            {(president || generalSecretary) && (
              <section aria-labelledby="leadership-heading">
                <SectionHeading
                  eyebrow="নেতৃত্ব"
                  title="সভাপতি ও সাধারণ সম্পাদক"
                  description="সমিতির প্রধান দুই নেতৃত্বের পরিচিতি"
                />
                <div id="leadership-heading" className="mt-10 grid gap-6 lg:grid-cols-2">
                  {president && (
                    <Reveal className="h-full">
                      <SpotlightMemberCard member={toCardMember(president)} />
                    </Reveal>
                  )}
                  {generalSecretary && (
                    <Reveal delay={120} className="h-full">
                      <SpotlightMemberCard member={toCardMember(generalSecretary)} />
                    </Reveal>
                  )}
                </div>
              </section>
            )}

            {restMembers.length > 0 && (
              <section aria-labelledby="members-heading">
                <SectionHeading
                  eyebrow="পরিচালনা পর্ষদ"
                  title="কমিটির সদস্যবৃন্দ"
                  description="পদের ক্রম অনুযায়ী সদস্যদের তালিকা"
                />
                <div id="members-heading" className="mt-10 grid grid-cols-2 gap-4 sm:grid-cols-3 md:gap-6 lg:grid-cols-4">
                  {restMembers.map((member, index) => (
                    <Reveal key={member.id} delay={(index % 4) * 90} className="h-full">
                      <CommitteeMemberCard member={toCardMember(member)} index={index} />
                    </Reveal>
                  ))}
                </div>
              </section>
            )}
          </div>
        ) : (
          <EmptyState
            icon={UsersRound}
            title="কমিটির তথ্য শীঘ্রই প্রকাশিত হবে"
            description="বর্তমান কার্যনির্বাহী কমিটির সদস্যদের তথ্য প্রশাসক কর্তৃক যোগ করা হলে এখানে দেখা যাবে।"
          />
        )}

        {/* ─── Former committees archive ─────────────────────────────────── */}
        {former.length > 0 && (
          <section aria-labelledby="archive-heading" className="mt-16 border-t border-border pt-14">
            <SectionHeading
              eyebrow="ইতিহাস"
              title="পূর্ববর্তী কমিটিসমূহ"
              description="সমিতির সেবায় অবদান রাখা প্রাক্তন কার্যনির্বাহী কমিটির সদস্যবৃন্দ"
            />
            <div id="archive-heading" className="mt-10">
              <FormerCommitteeArchive
                committees={former.map((committee) => ({
                  id: committee.id,
                  nameBn: committee.nameBn,
                  tenureStart: committee.tenureStart,
                  tenureEnd: committee.tenureEnd,
                  members: committee.members.map((member) => ({
                    id: member.id,
                    name: member.name,
                    photoPath: member.photoPath,
                    businessName: member.businessName,
                    positionBn: member.positionBn,
                  })),
                }))}
              />
            </div>
          </section>
        )}
      </div>
    </>
  );
}
