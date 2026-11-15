/**
 * Server-side committee data helpers (§S8) — public-page reads for the
 * executive committee directory and the former-committee archive. Only
 * members with showProfile=true are ever exposed publicly, and phone
 * numbers leave the database only when showPhone=true (§2.3 privacy).
 */
import { db } from "@/lib/db";

export type PublicCommitteeMember = {
  id: number;
  name: string;
  photoPath: string | null;
  businessName: string | null;
  bio: string | null;
  /** Null unless the member opted in via showPhone. */
  phone: string | null;
  positionBn: string;
};

export type PublicCommittee = {
  id: number;
  nameBn: string;
  tenureStart: string | null;
  tenureEnd: string | null;
  isCurrent: boolean;
  members: PublicCommitteeMember[];
};

type CommitteeRow = { id: number; nameBn: string; tenureStart: Date | null; tenureEnd: Date | null; isCurrent: boolean };

function toIso(value: Date | null): string | null {
  return value ? value.toISOString() : null;
}

async function membersOf(committeeId: number): Promise<PublicCommitteeMember[]> {
  const rows = await db.committeeMember.findMany({
    where: { committeeId, showProfile: true },
    include: { position: { select: { titleBn: true, sortOrder: true } } },
    orderBy: [{ position: { sortOrder: "asc" } }, { sortOrder: "asc" }],
  });
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    photoPath: row.photoPath,
    businessName: row.businessName,
    bio: row.bio,
    phone: row.showPhone ? row.phone : null,
    positionBn: row.position.titleBn,
  }));
}

/** The current committee with its visible members, position-rank ordered. */
export async function getCurrentCommittee(): Promise<PublicCommittee | null> {
  const committee: CommitteeRow | null = await db.committee.findFirst({
    where: { isCurrent: true },
    orderBy: { sortOrder: "asc" },
  });
  if (!committee) return null;
  return {
    id: committee.id,
    nameBn: committee.nameBn,
    tenureStart: toIso(committee.tenureStart),
    tenureEnd: toIso(committee.tenureEnd),
    isCurrent: true,
    members: await membersOf(committee.id),
  };
}

/** Former (archived) committees, newest tenure first, for the public archive. */
export async function getFormerCommittees(limit = 8): Promise<PublicCommittee[]> {
  const rows: CommitteeRow[] = await db.committee.findMany({
    where: { isCurrent: false },
    orderBy: [{ tenureEnd: "desc" }, { sortOrder: "asc" }],
    take: limit,
  });
  return Promise.all(
    rows.map(async (committee) => ({
      id: committee.id,
      nameBn: committee.nameBn,
      tenureStart: toIso(committee.tenureStart),
      tenureEnd: toIso(committee.tenureEnd),
      isCurrent: false,
      members: await membersOf(committee.id),
    })),
  );
}

/** President & general secretary rows from a committee's member list. */
export function findLeaders(members: PublicCommitteeMember[]): {
  president: PublicCommitteeMember | null;
  generalSecretary: PublicCommitteeMember | null;
} {
  return {
    president: members.find((m) => m.positionBn === "সভাপতি") ?? null,
    generalSecretary: members.find((m) => m.positionBn === "সাধারণ সম্পাদক") ?? null,
  };
}
