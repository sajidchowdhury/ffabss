/**
 * Data migration — বর্তমান কার্যনির্বাহী কমিটি (২০২৪–২০২৭)
 *
 * Sources:
 * - নির্বাচন ২৩ অক্টোবর ২০২৪ (দৈনিক আমার সময়, ফেনী) — ৩ বছরের মেয়াদ:
 *   সভাপতি মো. ওমর ফারুক চৌধুরী, সাধারণ সম্পাদক রহিম উল্যাহ রিপন,
 *   সহ-সভাপতি সাইদুল ইসলাম শেখ সাব ও লকিয়ত উল্লাহ, কার্যনির্বাহী সদস্য
 *   জিয়া উদ্দিন, মোহাম্মদ শাহাজাহান, তাজুল ইসলাম, আমিরুল ইসলাম লাভলু,
 *   ছালেহ আহমদ ছুট্টু, মাঈন উদ্দিন খোকন।
 * - Every member cross-referenced to the member register
 *   (prisma/data/member-register.json) and identity confirmed by the
 *   society's administrator before import.
 *
 * What it does:
 * - Creates/updates the Committee "কার্যনির্বাহী কমিটি (২০২৪–২০২৭)" with
 *   tenureStart 2024-10-23, tenureEnd 2027-10-23 and isCurrent=true; every
 *   other committee is marked isCurrent=false (one current committee).
 * - Ensures the standard CommitteePosition rows exist (same list as seed).
 * - Creates CommitteeMember rows linked to the register members (memberId),
 *   snapshotting name/photo/business from the member record.
 *
 * Idempotent: safe to re-run. Run from repo root:
 *   bun scripts/import-current-committee.ts
 */
import { PrismaClient } from "@prisma/client";
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";

const db = new PrismaClient();

const COMMITTEE_NAME = "কার্যনির্বাহী কমিটি (২০২৪–২০২৭)";
const TENURE_START = new Date("2024-10-23T00:00:00+06:00");
const TENURE_END = new Date("2027-10-23T00:00:00+06:00");
const DATA_FILE = path.join(process.cwd(), "prisma/data/current-committee.json");

/** Canonical position order — must match prisma/seed.ts COMMITTEE_POSITIONS. */
const POSITION_ORDER = [
  "সভাপতি",
  "সহ-সভাপতি",
  "সাধারণ সম্পাদক",
  "সহ-সাধারণ সম্পাদক",
  "সাংগঠনিক সম্পাদক",
  "কোষাধ্যক্ষ",
  "প্রচার ও প্রকাশনা সম্পাদক",
  "খেলাধুলা ও সাংস্কৃতিক সম্পাদক",
  "অফিস সম্পাদক",
  "কার্যনির্বাহী সদস্য",
] as const;

type CommitteeRow = { position: string; memberCode: string };

async function ensurePosition(titleBn: string): Promise<{ id: number; titleBn: string }> {
  const existing = await db.committeePosition.findFirst({ where: { titleBn } });
  if (existing) return existing;
  const idx = POSITION_ORDER.indexOf(titleBn as (typeof POSITION_ORDER)[number]);
  return db.committeePosition.create({ data: { titleBn, sortOrder: idx >= 0 ? idx + 1 : 99 } });
}

async function main() {
  if (!existsSync(DATA_FILE)) {
    console.error(`ডেটা ফাইল পাওয়া যায়নি: ${DATA_FILE} — রিপোজিটরি রুট থেকে চালান।`);
    process.exit(1);
  }
  const rows: CommitteeRow[] = JSON.parse(readFileSync(DATA_FILE, "utf8"));

  // Committee — single current committee enforced after upsert.
  // (Committee.nameBn has no unique constraint, so find-then-update/create.)
  let committee = await db.committee.findFirst({ where: { nameBn: COMMITTEE_NAME } });
  if (committee) {
    committee = await db.committee.update({
      where: { id: committee.id },
      data: { tenureStart: TENURE_START, tenureEnd: TENURE_END },
    });
  } else {
    committee = await db.committee.create({
      data: {
        nameBn: COMMITTEE_NAME,
        tenureStart: TENURE_START,
        tenureEnd: TENURE_END,
        isCurrent: true,
        sortOrder: 1,
      },
    });
  }

  let created = 0;
  let updated = 0;
  const keptIds: number[] = [];

  for (const [i, row] of rows.entries()) {
    const position = await ensurePosition(row.position);
    const member = await db.member.findUnique({
      where: { memberCode: row.memberCode },
      select: { id: true, name: true, photoPath: true, businessName: true },
    });
    if (!member) {
      console.error(`⚠ সদস্য পাওয়া যায়নি: ${row.memberCode} — আগে member-register ইমপোর্ট চালান।`);
      continue;
    }
    const data = {
      committeeId: committee.id,
      positionId: position.id,
      memberId: member.id,
      name: member.name,
      photoPath: member.photoPath,
      businessName: member.businessName,
      sortOrder: i + 1,
    };
    const existing = await db.committeeMember.findFirst({
      where: { committeeId: committee.id, positionId: position.id, memberId: member.id },
      select: { id: true },
    });
    if (existing) {
      await db.committeeMember.update({ where: { id: existing.id }, data });
      keptIds.push(existing.id);
      updated += 1;
    } else {
      const rowCreated = await db.committeeMember.create({ data });
      keptIds.push(rowCreated.id);
      created += 1;
    }
  }

  // Full sync — drop rows of this committee no longer in the data file
  // (e.g. after a corrected mapping), keeping the migration truly idempotent.
  const removed = await db.committeeMember.deleteMany({
    where: { committeeId: committee.id, id: { notIn: keptIds } },
  });

  // Only one বর্তমান কমিটি — archive everything else (নমুনা কমিটি included).
  await db.committee.updateMany({
    where: { id: { not: committee.id } },
    data: { isCurrent: false },
  });

  console.log(`✅ বর্তমান কমিটি ইমপোর্ট সম্পন্ন — "${COMMITTEE_NAME}"`);
  console.log(`   নতুন সদস্য পদ: ${created}, হালনাগাদ: ${updated}, অপসারিত: ${removed.count} (মোট ${rows.length})`);
  console.log(`   অন্যান্য কমিটি isCurrent=false করা হয়েছে`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => void db.$disconnect());
