/**
 * Data migration — মহিপাল ফল আড়ৎদার ব্যবসায়ী সমবায় সমিতি লিঃ এর মেম্বার রেজিস্টার
 *
 * Imports the member register (170 members, extracted from the scanned
 * register document into prisma/data/member-register.json) into the members
 * table. Run from the repo root:
 *
 *   DATABASE_URL="file:./db/fabss.db" bun scripts/import-member-register.ts
 *
 * Rules (§6.2):
 * - memberCode follows the FABSS-#### format, derived from the official
 *   register number (সদস্য নং) so the software record always cross-references
 *   the physical register: FABSS-0002 … FABSS-0191. The server rule "next code
 *   = highest existing + 1" keeps working for members added later via admin.
 * - Category: every register row lists পেশা "ব্যবসা" only, so members are
 *   attached to the default "মিশ্র ফল আড়ত" category (create if missing).
 * - Register-only details (জন্ম তারিখ, পিতা/মাতা, ধর্ম, বাসস্থান, সভ্য হওয়ার
 *   তারিখ, মনোনীত ব্যক্তি) are composed into `description`.
 * - NOT imported anywhere: জাতীয় পরিচয়পত্র numbers and nominee NID/address
 *   details — the public profile page renders description, and this repo is
 *   public, so identity-document numbers stay out of the codebase (§2.3
 *   member dignity principle).
 * - photoPath: photos extracted from the register document, served statically
 *   from public/images/members/register/ (same pattern as the sample photos).
 * - showPhone stays false (contact gating §6.2) — phone is stored but not
 *   shown publicly until an administrator enables it per member.
 *
 * Idempotent: safe to re-run (upsert on memberCode).
 */
import { PrismaClient } from "@prisma/client";
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";

const db = new PrismaClient();

const DEFAULT_CATEGORY_NAME = "মিশ্র ফল আড়ত";
const DATA_FILE = path.join(process.cwd(), "prisma/data/member-register.json");

type RegisterMember = {
  memberCode: string;
  registerNo: string;
  name: string;
  dob: string;
  phone: string;
  father: string;
  mother: string;
  age: string;
  religion: string;
  homeAddress: string;
  businessType: string;
  businessName: string;
  businessAddress: string;
  joinDate: string;
  nominee: string;
  photoPath: string | null;
};

/** Compose the public description from the register's non-sensitive columns. */
function buildDescription(m: RegisterMember): string {
  const lines: string[] = [];
  if (m.registerNo) lines.push(`রেজিস্টার নং: ${m.registerNo}`);
  if (m.joinDate) lines.push(`সভ্য হওয়ার তারিখ: ${m.joinDate}`);
  if (m.father) lines.push(`পিতা: ${m.father}`);
  if (m.mother) lines.push(`মাতা: ${m.mother}`);
  if (m.dob) lines.push(`জন্ম তারিখ: ${m.dob}`);
  if (m.religion) lines.push(`ধর্ম: ${m.religion}`);
  if (m.homeAddress) lines.push(`বাসস্থান: ${m.homeAddress}`);
  if (m.nominee) lines.push(`মনোনীত ব্যক্তি: ${m.nominee}`);
  return lines.join("\n");
}

async function main() {
  if (!existsSync(DATA_FILE)) {
    console.error(`ডেটা ফাইল পাওয়া যায়নি: ${DATA_FILE} — রিপোজিটরি রুট থেকে চালান।`);
    process.exit(1);
  }
  const members: RegisterMember[] = JSON.parse(readFileSync(DATA_FILE, "utf8"));

  const category = await db.memberCategory.upsert({
    where: { nameBn: DEFAULT_CATEGORY_NAME },
    update: {},
    create: { nameBn: DEFAULT_CATEGORY_NAME, sortOrder: 99 },
  });

  let created = 0;
  let updated = 0;
  let photoMissing = 0;

  for (const m of members) {
    if (!m.name || !m.memberCode) {
      console.error(`⚠ অবৈধ সারি (নাম/কোড নেই): ${JSON.stringify(m.registerNo)}`);
      continue;
    }
    if (m.photoPath && !existsSync(path.join(process.cwd(), "public", m.photoPath))) {
      photoMissing += 1;
    }
    const data = {
      name: m.name,
      businessName: m.businessName || null,
      businessType: m.businessType || null,
      categoryId: category.id,
      businessAddress: m.businessAddress || null,
      phone: m.phone || null,
      description: buildDescription(m),
      photoPath: m.photoPath,
      status: "ACTIVE" as const,
    };
    const existing = await db.member.findUnique({ where: { memberCode: m.memberCode }, select: { id: true } });
    await db.member.upsert({ where: { memberCode: m.memberCode }, update: data, create: { memberCode: m.memberCode, ...data } });
    if (existing) updated += 1;
    else created += 1;
  }

  console.log(`✅ মেম্বার রেজিস্টার ইমপোর্ট সম্পন্ন — মোট ${members.length} সদস্য`);
  console.log(`   নতুন: ${created}, হালনাগাদ: ${updated}, ক্যাটাগরি: ${DEFAULT_CATEGORY_NAME} (id=${category.id})`);
  if (photoMissing > 0) console.log(`   ⚠ ${photoMissing} সদস্যের ছবির ফাইল public/ এ পাওয়া যায়নি`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => void db.$disconnect());
