/**
 * FABSS seed — PROJECT_PLAN.md §11 S2-a + §13 sample data policy.
 * Idempotent (upserts). Run: bun prisma/seed.ts  (or: bun run db:seed)
 *
 * Sample content is ALWAYS clearly labeled "নমুনা" and about sections ship
 * with "[প্রকৃত তথ্য প্রশাসক কর্তৃক যোগ করা হবে]" placeholders — no invented
 * facts, no fabricated people (member dignity principle §2.3).
 */
import { PrismaClient } from "@prisma/client";
import { hash } from "bcryptjs";
import { ABOUT_SECTION_DEFAULTS } from "../src/lib/about-defaults";

const db = new PrismaClient();

// ─── Site settings defaults ────────────────────────────────────────────────
type SettingRow = {
  key: string;
  value: string;
  group: string;
  type: string;
  labelBn: string;
  sortOrder: number;
};

const SITE_SETTINGS: SettingRow[] = [
  // general
  { key: "site_name_bn", value: "ফল আড়তদার ব্যবসায়ী সমবায় সমিতি", group: "general", type: "text", labelBn: "সমিতির নাম (বাংলা)", sortOrder: 1 },
  { key: "site_name_en", value: "Fruit Aratdar Business Cooperative Society", group: "general", type: "text", labelBn: "সমিতির নাম (ইংরেজি)", sortOrder: 2 },
  { key: "short_name", value: "FABSS", group: "general", type: "text", labelBn: "সংক্ষিপ্ত নাম", sortOrder: 3 },
  { key: "tagline_bn", value: "ঐক্য, সম্মান ও সহযোগিতায় এগিয়ে যাই", group: "general", type: "text", labelBn: "ট্যাগলাইন", sortOrder: 4 },
  { key: "established_year", value: "2010", group: "general", type: "text", labelBn: "প্রতিষ্ঠাকাল (সাল)", sortOrder: 5 },
  { key: "address_bn", value: "", group: "general", type: "textarea", labelBn: "ঠিকানা", sortOrder: 6 },
  // branding
  { key: "logo_path", value: "/images/logo.jpg", group: "branding", type: "image", labelBn: "লোগো", sortOrder: 1 },
  { key: "footer_text_bn", value: "", group: "branding", type: "textarea", labelBn: "ফুটার টেক্সট", sortOrder: 2 },
  // contact
  { key: "phone", value: "", group: "contact", type: "text", labelBn: "ফোন", sortOrder: 1 },
  { key: "whatsapp", value: "", group: "contact", type: "text", labelBn: "হোয়াটসঅ্যাপ", sortOrder: 2 },
  { key: "email", value: "", group: "contact", type: "text", labelBn: "ইমেইল", sortOrder: 3 },
  // social
  { key: "facebook_url", value: "", group: "social", type: "text", labelBn: "ফেসবুক পেজ", sortOrder: 1 },
  { key: "youtube_url", value: "", group: "social", type: "text", labelBn: "ইউটিউব", sortOrder: 2 },
  { key: "whatsapp_link", value: "", group: "social", type: "text", labelBn: "হোয়াটসঅ্যাপ লিংক", sortOrder: 3 },
  // seo
  { key: "seo_title", value: "ফল আড়তদার ব্যবসায়ী সমবায় সমিতি | FABSS", group: "seo", type: "text", labelBn: "ডিফল্ট টাইটেল", sortOrder: 1 },
  {
    key: "seo_description",
    value: "ফল ব্যবসায়ীদের অধিকার, মর্যাদা ও পারস্পরিক সহযোগিতা নিশ্চিত করতে আমরা একসঙ্গে কাজ করছি।",
    group: "seo",
    type: "textarea",
    labelBn: "ডিফল্ট বিবরণ",
    sortOrder: 2,
  },
  { key: "og_image", value: "/images/hero-market.jpg", group: "seo", type: "image", labelBn: "OG ইমেজ", sortOrder: 3 },
  // accounts — per-mode opening balances, edited from the accounting settings page
  { key: "accounts_opening_cash", value: "0", group: "accounts", type: "number", labelBn: "নগদ প্রারম্ভিক ব্যালেন্স", sortOrder: 1 },
  { key: "accounts_opening_bank", value: "0", group: "accounts", type: "number", labelBn: "ব্যাংক প্রারম্ভিক ব্যালেন্স", sortOrder: 2 },
  { key: "accounts_opening_bkash", value: "0", group: "accounts", type: "number", labelBn: "বিকাশ প্রারম্ভিক ব্যালেন্স", sortOrder: 3 },
  { key: "accounts_opening_date", value: "", group: "accounts", type: "text", labelBn: "হিসাব শুরুর তারিখ", sortOrder: 4 },
];

// ─── Accounting starter heads ──────────────────────────────────────────────
// Structure, not sample data: every environment gets the same starter set and
// administrators can rename/deactivate it. Upserts never overwrite edits.
type AccountHeadRow = { type: "INCOME" | "EXPENSE"; nameBn: string; sortOrder: number };

const ACCOUNT_HEADS: AccountHeadRow[] = [
  { type: "INCOME", nameBn: "সদস্য চাঁদা", sortOrder: 1 },
  { type: "INCOME", nameBn: "দান/অনুদান", sortOrder: 2 },
  { type: "INCOME", nameBn: "অন্যান্য আয়", sortOrder: 3 },
  { type: "EXPENSE", nameBn: "বেতন/পারিশ্রমিক", sortOrder: 1 },
  { type: "EXPENSE", nameBn: "অফিস ভাড়া", sortOrder: 2 },
  { type: "EXPENSE", nameBn: "বিদ্যুৎ/গ্যাস/পানি", sortOrder: 3 },
  { type: "EXPENSE", nameBn: "যাতায়াত", sortOrder: 4 },
  { type: "EXPENSE", nameBn: "মেরামত/রক্ষণাবেক্ষণ", sortOrder: 5 },
  { type: "EXPENSE", nameBn: "অন্যান্য ব্যয়", sortOrder: 6 },
];

// ─── Category defaults ─────────────────────────────────────────────────────
const NOTICE_CATEGORIES = [
  "সাধারণ নোটিশ",
  "সভা ও সমাবেশ",
  "নির্বাচন সংক্রান্ত",
  "সদস্য সংক্রান্ত",
  "বাজার ও ব্যবসা",
  "জরুরি ঘোষণা",
];

const COMPLAINT_CATEGORIES = [
  "সদস্য সংক্রান্ত অভিযোগ",
  "বাজার ব্যবস্থাপনা সংক্রান্ত",
  "আর্থিক লেনদেন সংক্রান্ত",
  "কমিটি কার্যক্রম সংক্রান্ত",
  "বহিঃস্থ পক্ষ সংক্রান্ত",
  "অন্যান্য",
];

const MEMBER_CATEGORIES = [
  "আম আড়ত",
  "কলা আড়ত",
  "লিচু আড়ত",
  "পেঁপে ও অন্যান্য ফল আড়ত",
  "সবজি আড়ত",
  "মিশ্র ফল আড়ত",
];

const COMMITTEE_POSITIONS = [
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
];

// ─── Homepage sections (8) ─────────────────────────────────────────────────
// Leader-message sections ship DISABLED until the administrator adds real
// people and messages — no fabricated officials (§13).
const HOMEPAGE_SECTIONS = [
  {
    key: "hero",
    titleBn: "হিরো ব্যানার",
    isEnabled: true,
    sortOrder: 1,
    config: {
      heading: "ফল আড়তদার ব্যবসায়ী সমবায় সমিতি",
      subheading: "ফল ব্যবসায়ীদের অধিকার, মর্যাদা ও পারস্পরিক সহযোগিতা নিশ্চিত করতে আমরা একসঙ্গে কাজ করছি।",
      imagePath: "/images/hero-market.jpg",
      slides: [
        { imagePath: "/images/hero-market.jpg", captionBn: "" },
        { imagePath: "/images/hero-market-2.jpg", captionBn: "" },
        { imagePath: "/images/hero-market-3.jpg", captionBn: "" },
      ],
      primaryCta: { label: "আমাদের সম্পর্কে", href: "/about" },
      secondaryCta: { label: "সদস্য পরিচিতি", href: "/members" },
    },
  },
  {
    key: "overview",
    titleBn: "সমিতি পরিচিতি",
    isEnabled: true,
    sortOrder: 2,
    config: {
      heading: "ফল আড়তদার ব্যবসায়ী সমবায় সমিতি",
      text: "ফল ব্যবসায়ীদের অধিকার রক্ষা, পারস্পরিক সহযোগিতা ও সুশৃঙ্খল বাজার ব্যবস্থাপনার লক্ষ্যে গঠিত এই সমবায় সমিতি — প্রতিটি আড়তদার সদস্যের সম্মানজনক প্রতিনিধিত্বই আমাদের অঙ্গীকার।",
    },
  },
  {
    key: "stats",
    titleBn: "পরিসংখ্যান",
    isEnabled: true,
    sortOrder: 3,
    config: {
      items: [
        { key: "members", labelBn: "নিবন্ধিত সদস্য", source: "db_members" },
        { key: "committee", labelBn: "কার্যনির্বাহী সদস্য", source: "db_committee" },
        { key: "founded", labelBn: "প্রতিষ্ঠাকাল", source: "setting:established_year" },
        { key: "notices", labelBn: "প্রকাশিত নোটিশ", source: "db_notices" },
      ],
    },
  },
  {
    key: "mission_vision",
    titleBn: "লক্ষ্য ও মূল্যবোধ",
    isEnabled: true,
    sortOrder: 4,
    config: {
      items: [
        { title: "ঐক্য", description: "সব আড়তদার এক পরিবার — সবাই মিলে সমস্যার সমাধান করি।" },
        { title: "সহযোগিতা", description: "একে অপরের ব্যবসা ও বিপদে পাশে থাকাই আমাদের অঙ্গীকার।" },
        { title: "অধিকার", description: "ব্যবসায়ীদের বৈধ অধিকার প্রতিষ্ঠায় আমরা সোচ্চার।" },
        { title: "সম্মান", description: "প্রতিটি সদস্য সমান মর্যাদার — কেউ বড়, কেউ ছোট নয়।" },
        { title: "স্বচ্ছতা", description: "সমিতির সব কার্যক্রম ও হিসাব সদস্যদের সামনে উন্মুক্ত।" },
        { title: "উন্নয়ন", description: "ব্যবসা ও সমাজ — দুই ক্ষেত্রেই টেকসই উন্নয়নই লক্ষ্য।" },
      ],
    },
  },
  { key: "president_message", titleBn: "সভাপতির বাণী", isEnabled: false, sortOrder: 5, config: { heading: "সভাপতির বাণী" } },
  { key: "gs_message", titleBn: "সাধারণ সম্পাদকের বাণী", isEnabled: false, sortOrder: 6, config: { heading: "সাধারণ সম্পাদকের বাণী" } },
  {
    key: "committee_preview",
    titleBn: "কমিটি প্রিভিউ",
    isEnabled: true,
    sortOrder: 7,
    config: { heading: "কার্যনির্বাহী কমিটি", limit: 4, viewAllHref: "/committee", viewAllLabel: "সকল সদস্য দেখুন" },
  },
  {
    key: "featured_members",
    titleBn: "উল্লেখযোগ্য সদস্য",
    isEnabled: true,
    sortOrder: 8,
    config: { heading: "উল্লেখযোগ্য সদস্যবৃন্দ", limit: 4, viewAllHref: "/members", viewAllLabel: "সব সদস্য দেখুন" },
  },
  {
    key: "notices_preview",
    titleBn: "সাম্প্রতিক নোটিশ",
    isEnabled: true,
    sortOrder: 9,
    config: { heading: "সাম্প্রতিক নোটিশ", limit: 3, viewAllHref: "/notices", viewAllLabel: "সব নোটিশ দেখুন" },
  },
  {
    key: "cta",
    titleBn: "শেষ আহ্বান (CTA)",
    isEnabled: true,
    sortOrder: 10,
    config: {
      heading: "সমিতির ঘোষণা ও কার্যক্রমে সবার আগে থাকুন",
      text: "নোটিশ বোর্ডে সমিতির সব বিজ্ঞপ্তি প্রকাশ করা হয় — সভা, নির্বাচন ও জরুরি ঘোষণা সবকিছু এক জায়গায়।",
      primaryCta: { label: "নোটিশ বোর্ড দেখুন", href: "/notices" },
      secondaryCta: { label: "কার্যনির্বাহী কমিটি", href: "/committee" },
    },
  },
];

// ─── About sections (placeholder content, unpublished) ─────────────────────
// (About-section definitions live in src/lib/about-defaults.ts — shared with
// the admin API self-heal so the rows always exist in every environment.)

const PLACEHOLDER_CONTENT = "[প্রকৃত তথ্য প্রশাসক কর্তৃক যোগ করা হবে]";

async function main() {
  console.log("🌱 Seeding FABSS database…");

  // Production policy (§S15): production seed = structure + admin user only.
  // Enable with --production flag or SEED_PRODUCTION=1 — skips every নমুনা
  // sample block (about placeholders, members, committees, notices, complaints).
  const PRODUCTION = process.argv.includes("--production") || process.env.SEED_PRODUCTION === "1";

  // Fail-safe policy (§13): production seeding NEVER installs default
  // credentials — explicit SEED_ADMIN_EMAIL + SEED_ADMIN_PASSWORD (min 8
  // chars) are required, otherwise the seed aborts before any write.
  const adminEmail = (process.env.SEED_ADMIN_EMAIL ?? "admin@fabss.org.bd").toLowerCase();
  const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? "Fabss@2025";
  if (PRODUCTION) {
    if (!process.env.SEED_ADMIN_EMAIL) {
      throw new Error("SEED_ADMIN_EMAIL is required when SEED_PRODUCTION=1 — refusing to seed with defaults.");
    }
    if (!process.env.SEED_ADMIN_PASSWORD || process.env.SEED_ADMIN_PASSWORD.length < 8) {
      throw new Error("SEED_ADMIN_PASSWORD (min 8 chars) is required when SEED_PRODUCTION=1 — refusing to seed with a default password.");
    }
  }

  // 1. Site settings
  for (const s of SITE_SETTINGS) {
    await db.siteSetting.upsert({
      where: { key: s.key },
      update: { group: s.group, type: s.type, labelBn: s.labelBn, sortOrder: s.sortOrder },
      create: s,
    });
  }
  console.log(`  ✓ site_settings: ${SITE_SETTINGS.length}`);

  // 1b. Accounting starter heads — structure, fully editable. The same starter
  //     set is created in production; sample data below stays development-only.
  for (const head of ACCOUNT_HEADS) {
    await db.accountHead.upsert({
      where: { type_nameBn: { type: head.type, nameBn: head.nameBn } },
      update: {},
      create: { type: head.type, nameBn: head.nameBn, sortOrder: head.sortOrder, isActive: true },
    });
  }
  console.log(`  ✓ account_heads: ${ACCOUNT_HEADS.length}`);

  // 2. Categories
  for (const [i, name] of NOTICE_CATEGORIES.entries()) {
    await db.noticeCategory.upsert({ where: { nameBn: name }, update: { sortOrder: i + 1 }, create: { nameBn: name, sortOrder: i + 1 } });
  }
  for (const [i, name] of COMPLAINT_CATEGORIES.entries()) {
    await db.complaintCategory.upsert({ where: { nameBn: name }, update: { sortOrder: i + 1 }, create: { nameBn: name, sortOrder: i + 1 } });
  }
  for (const [i, name] of MEMBER_CATEGORIES.entries()) {
    await db.memberCategory.upsert({ where: { nameBn: name }, update: { sortOrder: i + 1 }, create: { nameBn: name, sortOrder: i + 1 } });
  }
  console.log(`  ✓ notice/complaint/member categories: 6/6/6`);

  // 3. Committee positions
  for (const [i, title] of COMMITTEE_POSITIONS.entries()) {
    await db.committeePosition.upsert({
      where: { id: i + 1 },
      update: { titleBn: title, sortOrder: i + 1 },
      create: { titleBn: title, sortOrder: i + 1 },
    });
  }
  console.log(`  ✓ committee_positions: ${COMMITTEE_POSITIONS.length}`);

  // 4. Homepage sections
  for (const s of HOMEPAGE_SECTIONS) {
    await db.homepageSection.upsert({
      where: { key: s.key },
      update: { titleBn: s.titleBn, sortOrder: s.sortOrder },
      create: { ...s, config: JSON.stringify(s.config) },
    });
  }
  console.log(`  ✓ homepage_sections: ${HOMEPAGE_SECTIONS.length}`);

  // 5. About sections — ALWAYS created, in production too. The §8.2 editor
  //    can only edit existing slug-keyed rows; skipping production left a
  //    fresh database with an empty editor and no way to set up about
  //    content. Production rows ship with empty content (no invented facts,
  //    §2.3 data dignity); development gets the labeled placeholder.
  //    Re-seeding only touches missing rows / sort order — admin-customized
  //    titles and content are never overwritten.
  for (const a of ABOUT_SECTION_DEFAULTS) {
    await db.aboutSection.upsert({
      where: { slug: a.slug },
      update: { sortOrder: a.sortOrder },
      create: {
        slug: a.slug,
        titleBn: a.titleBn,
        sortOrder: a.sortOrder,
        content: PRODUCTION ? "" : PLACEHOLDER_CONTENT,
        isPublished: false,
      },
    });
  }
  console.log(
    `  ✓ about_sections: ${ABOUT_SECTION_DEFAULTS.length}${PRODUCTION ? " (empty, unpublished)" : " (placeholders, unpublished)"}`,
  );

  // 6. Super Admin
  const passwordHash = await hash(adminPassword, 10);
  const superAdmin = await db.user.upsert({
    where: { email: adminEmail },
    update: { role: "SUPER_ADMIN" },
    create: {
      name: "প্রধান প্রশাসক",
      email: adminEmail,
      passwordHash,
      role: "SUPER_ADMIN",
      isActive: true,
    },
  });
  console.log(`  ✓ super admin: ${adminEmail}`);

  if (PRODUCTION) {
    console.log("  (production mode — sample data skipped: about/members/committee/notices/complaints)");
  } else {
    await seedSampleData();
  }

  // Final counts
  const counts = {
    users: await db.user.count(),
    settings: await db.siteSetting.count(),
    homepageSections: await db.homepageSection.count(),
    members: await db.member.count(),
    committeeMembers: await db.committeeMember.count(),
    notices: await db.notice.count(),
    complaints: await db.complaint.count(),
    aboutSections: await db.aboutSection.count(),
  };
  console.log("✅ Seed complete:", counts);
  console.log(`   Super Admin → email: ${adminEmail}  password: (from SEED_ADMIN_PASSWORD or dev default — shown once)`);
  if (!process.env.SEED_ADMIN_PASSWORD) console.log(`   ⚠ Dev default password used: ${adminPassword} — never seed production without SEED_ADMIN_PASSWORD.`);
  void superAdmin;
}

/**
 * Blocks 7–10: নমুনা sample data — development/demo environments only.
 * Never runs with --production (§S15 seed policy).
 */
async function seedSampleData(): Promise<void> {
  // 7. Sample members (clearly labeled নমুনা) — varied visibility flags so the
  //    public profile page (§S10) demonstrates contact-gating out of the box.
  const mixedCat = await db.memberCategory.findUnique({ where: { nameBn: "মিশ্র ফল আড়ত" } });
  const mangoCat = await db.memberCategory.findUnique({ where: { nameBn: "আম আড়ত" } });
  const bananaCat = await db.memberCategory.findUnique({ where: { nameBn: "কলা আড়ত" } });
  const sampleMembersData = [
    {
      memberCode: "FABSS-0001",
      name: "নমুনা সদস্য ১",
      businessName: "নমুনা আড়ত ১",
      categoryId: mangoCat?.id,
      isFeatured: true,
      phone: "+88017110000001",
      whatsapp: "+88017110000001",
      businessAddress: "নমুনা ফল আড়ত, প্রথম গলি, শাহবাগ, ঢাকা",
      showPhone: true,
      showWhatsapp: true,
      showAddress: true,
    },
    {
      memberCode: "FABSS-0002",
      name: "নমুনা সদস্য ২",
      businessName: "নমুনা আড়ত ২",
      categoryId: bananaCat?.id,
      isFeatured: true,
      phone: "+88018110000002",
      whatsapp: "+88018110000002",
      businessAddress: "নমুনা কলা আড়ত, দ্বিতীয় গলি, শাহবাগ, ঢাকা",
      showPhone: true,
      showWhatsapp: false,
      showAddress: true,
    },
    {
      memberCode: "FABSS-0003",
      name: "নমুনা সদস্য ৩",
      businessName: "নমুনা আড়ত ৩",
      categoryId: mixedCat?.id,
      isFeatured: false,
      phone: "+88019110000003",
      whatsapp: "+88019110000003",
      businessAddress: "নমুনা মিশ্র আড়ত, তৃতীয় গলি, শাহবাগ, ঢাকা",
      showPhone: false,
      showWhatsapp: false,
      showAddress: false,
    },
  ] as const;
  // S13 imagery pass — fictional placeholder portraits (generated, not real people).
  const samplePhotoPaths = ["/images/samples/member-1.jpg", "/images/samples/member-2.jpg", "/images/samples/member-3.jpg"] as const;
  const sampleMembers: { id: number; name: string; photoPath: string | null }[] = [];
  for (const [idx, m] of sampleMembersData.entries()) {
    const photoPath = samplePhotoPaths[idx];
    const row = await db.member.upsert({
      where: { memberCode: m.memberCode },
      update: {
        photoPath,
        businessType: "নমুনা (প্রশাসক কর্তৃক সম্পাদিত হবে)",
        description: "নমুনা প্রোফাইল — প্রকৃত সদস্যের তথ্য প্রশাসক কর্তৃক যোগ করা হবে।",
        status: "ACTIVE",
        phone: m.phone,
        whatsapp: m.whatsapp,
        businessAddress: m.businessAddress,
        showPhone: m.showPhone,
        showWhatsapp: m.showWhatsapp,
        showAddress: m.showAddress,
      },
      create: {
        memberCode: m.memberCode,
        name: m.name,
        businessName: m.businessName,
        categoryId: m.categoryId ?? 1,
        isFeatured: m.isFeatured,
        photoPath,
        businessType: "নমুনা (প্রশাসক কর্তৃক সম্পাদিত হবে)",
        description: "নমুনা প্রোফাইল — প্রকৃত সদস্যের তথ্য প্রশাসক কর্তৃক যোগ করা হবে।",
        status: "ACTIVE",
        phone: m.phone,
        whatsapp: m.whatsapp,
        businessAddress: m.businessAddress,
        showPhone: m.showPhone,
        showWhatsapp: m.showWhatsapp,
        showAddress: m.showAddress,
      },
    });
    sampleMembers.push(row);
  }
  console.log(`  ✓ sample members: ${sampleMembers.length} (নমুনা লেবেলসহ)`);

  // 8. Sample committee (labeled নমুনা) with 10 positions filled
  const committeeName = "নমুনা কার্যনির্বাহী কমিটি (২০২৫–২০২৭)";
  let committee = await db.committee.findFirst({ where: { nameBn: committeeName } });
  if (!committee) {
    committee = await db.committee.create({
      data: {
        nameBn: committeeName,
        tenureStart: new Date("2025-01-01"),
        tenureEnd: new Date("2027-12-31"),
        isCurrent: true,
        sortOrder: 1,
      },
    });
  }
  const positions = await db.committeePosition.findMany({ orderBy: { sortOrder: "asc" } });
  // S13 imagery — committee rows 4-7 get fictional portraits; rows 1-3 reuse
  // the linked sample-member photos. Remaining rows keep the dignified
  // initials fallback (no invented images beyond the labeled sample set).
  const committeePhotoFor = (i: number, linkedMember: { photoPath: string | null } | null): string | null =>
    linkedMember?.photoPath ?? (i >= 3 && i <= 6 ? `/images/samples/committee-${i + 1}.jpg` : null);
  for (const [i, position] of positions.entries()) {
    const linkedMember = i < 3 ? sampleMembers[i] : null;
    const photoPath = committeePhotoFor(i, linkedMember);
    const existing = await db.committeeMember.findFirst({
      where: { committeeId: committee.id, positionId: position.id },
    });
    if (!existing) {
      await db.committeeMember.create({
        data: {
          committeeId: committee.id,
          positionId: position.id,
          memberId: linkedMember?.id ?? null,
          name: linkedMember ? linkedMember.name : `নমুনা কমিটি সদস্য ${i + 1}`,
          photoPath,
          bio: linkedMember ? "নমুনা প্রোফাইল" : "নমুনা প্রোফাইল — প্রকৃত তথ্য প্রশাসক কর্তৃক যোগ করা হবে।",
          showProfile: true,
          showPhone: false,
          sortOrder: i + 1,
        },
      });
    } else if (!existing.photoPath && photoPath) {
      // Heal pass: rows created before the S13 imagery pass get portraits.
      await db.committeeMember.update({ where: { id: existing.id }, data: { photoPath } });
    }
  }
  console.log(`  ✓ sample committee "${committeeName}" with ${positions.length} rows`);

  // 8b. Sample former committee (archive demo, clearly labeled নমুনা) —
  // demonstrates the §S8 history archive; never fabricated real people.
  const formerName = "নমুনা পূর্ববর্তী কমিটি (২০২৩–২০২৪)";
  let formerCommittee = await db.committee.findFirst({ where: { nameBn: formerName } });
  if (!formerCommittee) {
    formerCommittee = await db.committee.create({
      data: {
        nameBn: formerName,
        tenureStart: new Date("2023-01-01"),
        tenureEnd: new Date("2024-12-31"),
        isCurrent: false,
        sortOrder: 2,
      },
    });
    for (const [i, position] of positions.slice(0, 4).entries()) {
      await db.committeeMember.create({
        data: {
          committeeId: formerCommittee.id,
          positionId: position.id,
          name: `নমুনা পূর্ববর্তী সদস্য ${i + 1}`,
          bio: "নমুনা প্রোফাইল — প্রকৃত তথ্য প্রশাসক কর্তৃক যোগ করা হবে।",
          showProfile: true,
          showPhone: false,
          sortOrder: i + 1,
        },
      });
    }
    console.log(`  ✓ sample former committee "${formerName}" with 4 rows`);
  }

  // 9. Sample notices (2, published, clearly sample)
  const meetingCat = await db.noticeCategory.findUnique({ where: { nameBn: "সভা ও সমাবেশ" } });
  const memberCat = await db.noticeCategory.findUnique({ where: { nameBn: "সদস্য সংক্রান্ত" } });
  await db.notice.upsert({
    where: { slug: "sample-notice-quarterly-meeting" },
    update: {},
    create: {
      titleBn: "নমুনা নোটিশ: ত্রৈমাসিক সাধারণ সভার আহ্বান",
      slug: "sample-notice-quarterly-meeting",
      categoryId: meetingCat?.id ?? 1,
      excerpt: "এটি একটি নমুনা নোটিশ — প্রকৃত সভার তারিখ ও স্থান প্রশাসক কর্তৃক যোগ করা হবে।",
      content:
        "এটি একটি নমুনা নোটিশ (নমুনা হিসেবে যুক্ত করা হয়েছে)।\n\nসম্মানিত সদস্যবৃন্দ, সমিতির ত্রৈমাসিক সাধারণ সভা আহ্বান করা হয়েছে। সভার সঠিক তারিখ, সময় ও স্থান প্রশাসক কর্তৃক নিশ্চিত করা হলে এখানে হালনাগাদ করা হবে।\n\nসব সদস্যের উপস্থিতি কাম্য।",
      status: "PUBLISHED",
      isPinned: true,
      publishAt: new Date(),
    },
  });
  await db.notice.upsert({
    where: { slug: "sample-notice-membership-fee" },
    update: {},
    create: {
      titleBn: "নমুনা নোটিশ: সদস্য ফি পরিশোধ বিজ্ঞপ্তি",
      slug: "sample-notice-membership-fee",
      categoryId: memberCat?.id ?? 1,
      excerpt: "এটি একটি নমুনা নোটিশ — প্রকৃত ফি সংক্রান্ত বিজ্ঞপ্তি প্রশাসক কর্তৃক যোগ করা হবে।",
      content:
        "এটি একটি নমুনা নোটিশ (নমুনা হিসেবে যুক্ত করা হয়েছে)।\n\nসম্মানিত সদস্যবৃন্দ, বার্ষিক সদস্য ফি পরিশোধের সময়সীমা প্রশাসক কর্তৃক নির্ধারিত হলে এখানে হালনাগাদ করা হবে।",
      status: "PUBLISHED",
      publishAt: new Date(),
    },
  });
  console.log("  ✓ sample notices: 2 (PUBLISHED)");

  // 9b. Workflow sample notices (§S11 acceptance demonstration) — draft,
  //     scheduled (future publishAt), important + archived. Clearly নমুনা।
  const electionCat = await db.noticeCategory.findFirst({ where: { nameBn: "নির্বাচন" } }) ?? meetingCat;
  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
  await db.notice.upsert({
    where: { slug: "sample-notice-draft" },
    update: {
      status: "DRAFT",
      isImportant: false,
      isPinned: false,
    },
    create: {
      titleBn: "নমুনা খসড়া নোটিশ: (প্রশাসক দেখবেন, পাবলিকে দৃশ্যমান নয়)",
      slug: "sample-notice-draft",
      categoryId: memberCat?.id ?? 1,
      excerpt: "এই নোটিশটি খসড়া অবস্থায় আছে — শুধু প্রশাসক প্যানেলে দেখা যাবে।",
      content:
        "এটি একটি নমুনা খসড়া নোটিশ।\n\nখসড়া নোটিশ পাবলিক নোটিশ বোর্ডে কখনো দেখা যায় না — প্রকাশ করলে সঙ্গে সঙ্গে বোর্ডে চলে আসে।",
      status: "DRAFT",
      publishAt: null,
    },
  });
  await db.notice.upsert({
    where: { slug: "sample-notice-scheduled" },
    update: {
      status: "PUBLISHED",
      isImportant: false,
      isPinned: false,
      publishAt: tomorrow,
    },
    create: {
      titleBn: "নমুনা নির্ধারিত নোটিশ: (আগামীকাল স্বয়ংক্রিয়ভাবে প্রকাশ হবে)",
      slug: "sample-notice-scheduled",
      categoryId: electionCat?.id ?? 1,
      excerpt: "এই নোটিশটি নির্দিষ্ট সময়ে (publishAt) স্বয়ংক্রিয়ভাবে পাবলিক বোর্ডে প্রকাশ পাবে।",
      content:
        "এটি একটি নমুনা নির্ধারিত নোটিশ।\n\npublishAt ভবিষ্যতের হলে নোটিশটি পাবলিক বোর্ডে দেখা যায় না; নির্ধারিত সময় হলে স্বয়ংক্রিয়ভাবে প্রকাশ পায়।",
      status: "PUBLISHED",
      publishAt: tomorrow,
    },
  });
  await db.notice.upsert({
    where: { slug: "sample-notice-important" },
    update: {
      isImportant: true,
      status: "PUBLISHED",
    },
    create: {
      titleBn: "নমুনা গুরুত্বপূর্ণ নোটিশ: জরুরি নির্দেশনা",
      slug: "sample-notice-important",
      categoryId: meetingCat?.id ?? 1,
      excerpt: "গুরুত্বপূর্ণ ব্যাজসহ নমুনা নোটিশ — পাবলিক বোর্ডে লাল ব্যাজ দেখা যাবে।",
      content:
        "এটি একটি নমুনা গুরুত্বপূর্ণ নোটিশ।\n\nগুরুত্বপূর্ণ চিহ্নিত নোটিশ তালিকায় লাল ব্যাজসহ দেখা যায়।",
      status: "PUBLISHED",
      isImportant: true,
      publishAt: new Date(),
    },
  });
  await db.notice.upsert({
    where: { slug: "sample-notice-archived" },
    update: {
      status: "ARCHIVED",
      isImportant: false,
      isPinned: false,
    },
    create: {
      titleBn: "নমুনা সংরক্ষিত নোটিশ: (পুরোনো রেকর্ড, পাবলিকে দৃশ্যমান নয়)",
      slug: "sample-notice-archived",
      categoryId: memberCat?.id ?? 1,
      excerpt: "এই নোটিশটি আর্কাইভ করা হয়েছে — রেকর্ড সংরক্ষিত থাকে, পাবলিক বোর্ডে দেখা যায় না।",
      content:
        "এটি একটি নমুনা সংরক্ষিত নোটিশ।\n\nআর্কাইভ করা নোটিশ রেকর্ড হিসেবে প্রশাসক প্যানেলে থাকে যায়, কিন্তু পাবলিক বোর্ড থেকে সরে যায়।",
      status: "ARCHIVED",
      publishAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
    },
  });
  console.log("  ✓ workflow sample notices: draft + scheduled + important + archived (নমুনা লেবেলসহ)");

  // 10. Sample complaints (§S12 acceptance demo) — clearly labeled নমুনা,
  //     covering every workflow stage with append-only history rows.
  //     Identity data is obviously fictional (017000000xx numbers).
  const complaintYear = new Date().getFullYear();
  const complaintCats = await db.complaintCategory.findMany({ orderBy: { sortOrder: "asc" } });
  const catId = (index: number) => complaintCats[index]?.id ?? complaintCats[0]?.id ?? 1;

  const historyRows = (steps: string[], daysAgoStart: number) =>
    steps.map((toStatus, i) => ({
      fromStatus: i === 0 ? null : steps[i - 1],
      toStatus,
      note: null,
      createdAt: new Date(Date.now() - (daysAgoStart - i * 1.5) * 24 * 60 * 60 * 1000),
    }));

  const sampleComplaints = [
    {
      trackingId: `FABSS-C-${complaintYear}-0001`,
      name: "নমুনা অভিযোগকারী ১",
      phone: "01700000001",
      businessName: "নমুনা আড়ত ১",
      catIndex: 0,
      status: "CLOSED",
      daysAgo: 12,
      description:
        "(নমুনা) আড়ত এলাকায় স্যাঁতস্যাঁতে অবস্থার কারণে পণ্য নষ্ট হচ্ছিল — ব্যবস্থা নেওয়ার আবেদন জানানো হয়েছিল। এখন নিষ্পত্তি হয়েছে।",
    },
    {
      trackingId: `FABSS-C-${complaintYear}-0002`,
      name: "নমুনা অভিযোগকারী ২",
      phone: "01700000002",
      businessName: null,
      catIndex: 1,
      status: "RESOLVED",
      daysAgo: 8,
      description:
        "(নমুনা) সদস্য নিবন্ধন ফি প্রদানের পর রশিদ পাওয়া যায়নি — সমিতি কর্তৃক রশিদ পুনঃপ্রদান করা হয়েছে।",
    },
    {
      trackingId: `FABSS-C-${complaintYear}-0003`,
      name: "নমুনা অভিযোগকারী ৩",
      phone: "01700000003",
      businessName: "নমুনা আড়ত ৩",
      catIndex: 2,
      status: "IN_PROGRESS",
      daysAgo: 4,
      description:
        "(নমুনা) আড়ত চত্বরের পার্কিং ব্যবস্থা নিয়ে দ্বন্দ্ব — সমিতির মধ্যস্থতায় সমাধান চলছে।",
    },
    {
      trackingId: `FABSS-C-${complaintYear}-0004`,
      name: "নমুনা অভিযোগকারী ৪",
      phone: "01700000004",
      businessName: null,
      catIndex: 5,
      status: "NEW",
      daysAgo: 1,
      description:
        "(নমুনা) অভিযোগ জানানোর প্রক্রিয়া পরীক্ষার জন্য জমা দেওয়া নমুনা অভিযোগ — পর্যালোচনার অপেক্ষায় আছে।",
    },
  ];

  for (const c of sampleComplaints) {
    const steps =
      c.status === "NEW"
        ? ["NEW"]
        : c.status === "UNDER_REVIEW"
          ? ["NEW", "UNDER_REVIEW"]
          : c.status === "IN_PROGRESS"
            ? ["NEW", "UNDER_REVIEW", "IN_PROGRESS"]
            : c.status === "RESOLVED"
              ? ["NEW", "UNDER_REVIEW", "IN_PROGRESS", "RESOLVED"]
              : ["NEW", "UNDER_REVIEW", "IN_PROGRESS", "RESOLVED", "CLOSED"];

    const existing = await db.complaint.findUnique({ where: { trackingId: c.trackingId }, select: { id: true } });
    if (existing) {
      await db.complaint.update({
        where: { trackingId: c.trackingId },
        data: { status: c.status, description: c.description, categoryId: catId(c.catIndex) },
      });
      continue;
    }
    await db.complaint.create({
      data: {
        trackingId: c.trackingId,
        name: c.name,
        phone: c.phone,
        businessName: c.businessName,
        categoryId: catId(c.catIndex),
        description: c.description,
        status: c.status,
        createdAt: new Date(Date.now() - c.daysAgo * 24 * 60 * 60 * 1000),
        statusHistory: { create: historyRows([...steps], c.daysAgo) },
      },
    });
  }
  console.log(`  ✓ sample complaints: ${sampleComplaints.length} (নমুনা লেবেলসহ, প্রতিটি অবস্থার ইতিহাসসহ)`);
}

main()
  .catch((e) => {
    console.error("❌ Seed failed:", e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
