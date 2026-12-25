/**
 * Shared Zod schemas — every endpoint validates input here (§8 note) and
 * failures return Bengali error messages.
 */
import { z } from "zod";
import { UPLOAD_FOLDERS } from "@/lib/upload-constants";
import { ROLES } from "@/lib/rbac";
import { toEnDigits, isValidIsoDate, todayIsoInDhaka } from "@/lib/bangla";

export const loginSchema = z.object({
  email: z.string().trim().min(1, "ইমেইল দিন।").email("সঠিক ইমেইল ঠিকানা দিন।"),
  password: z.string().min(1, "পাসওয়ার্ড দিন।"),
});
export type LoginInput = z.infer<typeof loginSchema>;

const roleField = z.enum(ROLES, { message: "ভূমিকা নির্বাচন করুন।" });

export const userCreateSchema = z.object({
  name: z.string().trim().min(2, "নাম কমপক্ষে ২ অক্ষর হতে হবে।").max(100, "নাম খুব লম্বা।"),
  email: z.string().trim().min(1, "ইমেইল দিন।").email("সঠিক ইমেইল ঠিকানা দিন।"),
  password: z.string().min(8, "পাসওয়ার্ড কমপক্ষে ৮ অক্ষর হতে হবে।").max(72, "পাসওয়ার্ড খুব লম্বা।"),
  role: roleField,
  isActive: z.boolean().default(true),
});
export type UserCreateInput = z.infer<typeof userCreateSchema>;

export const userUpdateSchema = z.object({
  name: z.string().trim().min(2, "নাম কমপক্ষে ২ অক্ষর হতে হবে।").max(100, "নাম খুব লম্বা।").optional(),
  email: z.string().trim().email("সঠিক ইমেইল ঠিকানা দিন।").optional(),
  password: z.string().min(8, "পাসওয়ার্ড কমপক্ষে ৮ অক্ষর হতে হবে।").max(72, "পাসওয়ার্ড খুব লম্বা।").optional().or(z.literal("")),
  role: roleField.optional(),
  isActive: z.boolean().optional(),
});
export type UserUpdateInput = z.infer<typeof userUpdateSchema>;

export const logsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(15),
  action: z.string().trim().max(40).optional(),
  q: z.string().trim().max(120).optional(),
});
export type LogsQueryInput = z.infer<typeof logsQuerySchema>;

export const uploadSchema = z.object({
  folder: z.enum(UPLOAD_FOLDERS).default("media"),
});

// ─── Site settings (§S4) ───────────────────────────────────────────────────

export const SETTINGS_GROUPS = ["general", "branding", "contact", "social", "seo"] as const;
export type SettingsGroup = (typeof SETTINGS_GROUPS)[number];

export const SETTINGS_GROUP_LABELS_BN: Record<SettingsGroup, string> = {
  general: "সাধারণ",
  branding: "ব্র্যান্ডিং",
  contact: "যোগাযোগ",
  social: "সোশ্যাল",
  seo: "SEO",
};

const optionalUrl = z
  .string()
  .trim()
  .max(300, "লিংক খুব লম্বা।")
  .refine((v) => v === "" || /^https?:\/\/\S+\.\S+/.test(v), "সঠিক লিংক দিন — https:// দিয়ে শুরু করুন।");

const optionalPhone = z
  .string()
  .trim()
  .max(24, "ফোন নম্বর খুব লম্বা।")
  .refine((v) => v === "" || /^[+0-9][0-9\s\-()]{5,23}$/.test(toEnDigits(v)), "সঠিক ফোন নম্বর দিন (শুধু অঙ্ক, +, - ও স্পেস)।");

const optionalEmail = z
  .string()
  .trim()
  .max(120, "ইমেইল খুব লম্বা।")
  .refine((v) => v === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), "সঠিক ইমেইল ঠিকানা দিন।");

const optionalYear = z
  .string()
  .trim()
  .max(8, "সাল খুব লম্বা।")
  .refine((v) => v === "" || /^(19|20)\d{2}$/.test(toEnDigits(v)), "প্রতিষ্ঠাকাল ৪ অঙ্কের সাল লিখুন (যেমন: 2005)।");

const optionalImagePath = z
  .string()
  .trim()
  .max(300, "পথ খুব লম্বা।")
  .refine((v) => v === "" || v.startsWith("/") || /^https?:\/\//.test(v), "ছবি আপলোড করুন অথবা ঘরটি খালি রাখুন।");

/** Per-key validation rules for every seeded setting. */
export const SETTING_FIELD_RULES: Record<string, z.ZodType<string>> = {
  // general
  site_name_bn: z.string().trim().min(2, "সমিতির নাম (বাংলা) অবশ্যই লিখতে হবে।").max(150, "নাম খুব লম্বা।"),
  site_name_en: z.string().trim().max(150, "নাম খুব লম্বা।"),
  short_name: z.string().trim().max(30, "সংক্ষিপ্ত নাম খুব লম্বা।"),
  tagline_bn: z.string().trim().max(200, "ট্যাগলাইন খুব লম্বা।"),
  established_year: optionalYear,
  address_bn: z.string().trim().max(500, "ঠিকানা খুব লম্বা।"),
  // branding
  logo_path: optionalImagePath,
  footer_text_bn: z.string().trim().max(500, "ফুটার টেক্সট খুব লম্বা।"),
  // contact
  phone: optionalPhone,
  whatsapp: optionalPhone,
  email: optionalEmail,
  // social
  facebook_url: optionalUrl,
  youtube_url: optionalUrl,
  whatsapp_link: optionalUrl,
  // seo
  seo_title: z.string().trim().max(120, "টাইটেল খুব লম্বা।"),
  seo_description: z.string().trim().max(300, "বিবরণ খুব লম্বা।"),
  og_image: optionalImagePath,
};

/** PATCH body for a settings group — every value validated against its rule. */
export const settingsPatchSchema = z
  .object({
    values: z.record(z.string(), z.string().max(4000, "মান খুব লম্বা।")),
  })
  .superRefine((data, ctx) => {
    for (const [key, value] of Object.entries(data.values)) {
      const rule = SETTING_FIELD_RULES[key];
      if (!rule) {
        ctx.addIssue({ code: "custom", path: ["values", key], message: "অজানা সেটিং — সংরক্ষণ করা যাবে না।" });
        continue;
      }
      const parsed = rule.safeParse(value);
      if (!parsed.success) {
        ctx.addIssue({
          code: "custom",
          path: ["values", key],
          message: parsed.error.issues[0]?.message ?? "মান সঠিক নয়।",
        });
      }
    }
  });
export type SettingsPatchInput = z.infer<typeof settingsPatchSchema>;

/** First Bengali error message from a ZodError, for API responses. */
export function firstZodError(error: z.ZodError): string {
  return error.issues[0]?.message ?? "তথ্য সঠিক নয়।";
}

// ─── Homepage sections (§S5) ────────────────────────────────────────────────

export const HOMEPAGE_SECTION_KEYS = [
  "hero",
  "overview",
  "stats",
  "mission_vision",
  "president_message",
  "gs_message",
  "committee_preview",
  "featured_members",
  "notices_preview",
  "cta",
] as const;
export type HomepageSectionKey = (typeof HOMEPAGE_SECTION_KEYS)[number];

const internalHref = z
  .string()
  .trim()
  .min(1, "লিংক দিন।")
  .max(200, "লিংক খুব লম্বা।")
  .refine((v) => v.startsWith("/"), "সাইটের অভ্যন্তরীণ লিংক দিন — / দিয়ে শুরু করুন।");

const heroCta = z.object({
  label: z.string().trim().min(1, "বাটনের লেখা দিন।").max(60, "বাটনের লেখা খুব লম্বা।"),
  href: internalHref,
});

/** One hero slide — image + optional slogan caption (falls back to the default). */
const heroSlide = z.object({
  imagePath: optionalImagePath,
  captionBn: z.string().trim().max(200, "স্লোগান খুব লম্বা।"),
});

const statItem = z.object({
  key: z.string().trim().min(1, "স্ট্যাটের কী (key) দিন।").max(40, "কী খুব লম্বা।"),
  labelBn: z.string().trim().min(1, "স্ট্যাটের লেখা দিন।").max(80, "লেখা খুব লম্বা।"),
  source: z
    .string()
    .trim()
    .max(60, "সোর্স খুব লম্বা।")
    .regex(/^(db_[a-z_]+|setting:[a-z0-9_]+)$/, "স্ট্যাট সোর্স সঠিক নয় (যেমন: db_members বা setting:established_year)।"),
});

const valueItem = z.object({
  title: z.string().trim().min(1, "মূল্যবোধের শিরোনাম দিন।").max(60, "শিরোনাম খুব লম্বা।"),
  description: z.string().trim().max(300, "বর্ণনা খুব লম্বা।"),
});

const previewConfig = z.object({
  heading: z.string().trim().min(1, "শিরোনাম দিন।").max(100, "শিরোনাম খুব লম্বা।"),
  limit: z.coerce
    .number()
    .int("পূর্ণসংখ্যা দিন।")
    .min(1, "সর্বনিম্ন ১টি দেখান।")
    .max(12, "সর্বোচ্চ ১২টি দেখানো যাবে।"),
  viewAllHref: internalHref,
  viewAllLabel: z.string().trim().min(1, "বাটনের লেখা দিন।").max(60, "লেখা খুব লম্বা।"),
});

const headingConfig = z.object({
  heading: z.string().trim().min(1, "শিরোনাম দিন।").max(100, "শিরোনাম খুব লম্বা।"),
});

/** Per-section config validation — unknown fields are stripped, not stored. */
export const SECTION_CONFIG_SCHEMAS: Record<HomepageSectionKey, z.ZodType> = {
  hero: z.object({
    heading: z.string().trim().min(1, "হিরো শিরোনাম দিন।").max(150, "শিরোনাম খুব লম্বা।"),
    subheading: z.string().trim().max(400, "সাব-হেডিং খুব লম্বা।"),
    imagePath: optionalImagePath,
    slides: z.array(heroSlide).max(8, "সর্বোচ্চ ৮টি স্লাইড রাখা যাবে।").optional(),
    primaryCta: heroCta,
    secondaryCta: heroCta,
  }),
  overview: z.object({
    heading: z.string().trim().min(1, "শিরোনাম দিন।").max(150, "শিরোনাম খুব লম্বা।"),
    text: z.string().trim().max(600, "লেখা খুব লম্বা।"),
  }),
  stats: z.object({
    items: z.array(statItem).min(1, "কমপক্ষে ১টি স্ট্যাট রাখুন।").max(6, "সর্বোচ্চ ৬টি স্ট্যাট দেখানো যাবে।"),
  }),
  mission_vision: z.object({
    items: z.array(valueItem).min(1, "কমপক্ষে ১টি মূল্যবোধ রাখুন।").max(8, "সর্বোচ্চ ৮টি মূল্যবোধ রাখা যাবে।"),
  }),
  president_message: headingConfig,
  gs_message: headingConfig,
  committee_preview: previewConfig,
  featured_members: previewConfig,
  notices_preview: previewConfig,
  cta: z.object({
    heading: z.string().trim().min(1, "শিরোনাম দিন।").max(150, "শিরোনাম খুব লম্বা।"),
    text: z.string().trim().max(400, "লেখা খুব লম্বা।"),
    primaryCta: heroCta,
    secondaryCta: heroCta,
  }),
};

/** PATCH body for one homepage section: visibility toggle and/or new config. */
export const homepageSectionPatchSchema = z.object({
  isEnabled: z.boolean().optional(),
  config: z.unknown().optional(),
});

/** Reorder body — the complete list of section keys in their new order. */
export const homepageReorderSchema = z.object({
  order: z
    .array(z.enum(HOMEPAGE_SECTION_KEYS, { message: "অজানা সেকশন পাওয়া গেছে — শুধু বিদ্যমান সেকশনের ক্রম পাঠান।" }))
    .min(1, "সেকশনের ক্রম পাঠাতে হবে।")
    .max(32),
});

// ─── Leader messages — president & general secretary (§S6) ─────────────

export const LEADER_POSITIONS = ["PRESIDENT", "GENERAL_SECRETARY"] as const;
export type LeaderPosition = (typeof LEADER_POSITIONS)[number];

export const LEADER_POSITION_LABELS_BN: Record<LeaderPosition, string> = {
  PRESIDENT: "সভাপতির বাণী",
  GENERAL_SECRETARY: "সাধারণ সম্পাদকের বাণী",
};

export const leaderMessageSaveSchema = z.object({
  position: z.enum(LEADER_POSITIONS, { message: "পদের ধরন নির্বাচন করুন।" }),
  name: z.string().trim().min(2, "বাণীদাতার নাম কমপক্ষে ২ অক্ষর হতে হবে।").max(100, "নাম খুব লম্বা।"),
  photoPath: optionalImagePath,
  shortMessage: z.string().trim().max(400, "সংক্ষিপ্ত বাণী খুব লম্বা (সর্বোচ্চ ৪০০ অক্ষর)।"),
  fullMessage: z.string().trim().min(10, "পূর্ণ বাণী কমপক্ষে ১০ অক্ষর হতে হবে।").max(4000, "পূর্ণ বাণী খুব লম্বা।"),
  isActive: z.boolean(),
});
export type LeaderMessageSaveInput = z.infer<typeof leaderMessageSaveSchema>;

// ─── About sections (§S7) ──────────────────────────────────────────────────

export const ABOUT_SECTION_KEYS = [
  "introduction",
  "history",
  "objectives",
  "activities",
  "constitution",
  "future_plan",
] as const;
export type AboutSectionKey = (typeof ABOUT_SECTION_KEYS)[number];

export const ABOUT_SECTION_LABELS_BN: Record<AboutSectionKey, string> = {
  introduction: "পরিচিতি",
  history: "আমাদের ইতিহাস",
  objectives: "লক্ষ্য ও উদ্দেশ্য",
  activities: "কার্যক্রম",
  constitution: "গঠনতন্ত্র",
  future_plan: "ভবিষ্যৎ পরিকল্পনা",
};

const optionalPdfPath = z
  .string()
  .trim()
  .max(300, "পথ খুব লম্বা।")
  .refine(
    (v) => v === "" || /^\/uploads\/[a-z][a-z0-9_-]*\/[A-Za-z0-9._-]+\.pdf$/.test(v),
    "শুধু এই সাইটে আপলোড করা PDF ফাইল ব্যবহার করা যাবে।"
  );

/** PATCH body for one about section — at least one field must be present. */
export const aboutSectionPatchSchema = z
  .object({
    titleBn: z.string().trim().min(1, "সেকশনের শিরোনাম দিন।").max(120, "শিরোনাম খুব লম্বা।").optional(),
    content: z.string().max(60000, "বিষয়বস্তু খুব লম্বা (সর্বোচ্চ ৬০,০০০ অক্ষর)।").optional(),
    imagePath: optionalImagePath.nullable().optional(),
    pdfPath: optionalPdfPath.nullable().optional(),
    isPublished: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, { message: "সংরক্ষণের জন্য কিছু দেওয়া হয়নি।" });
export type AboutSectionPatchInput = z.infer<typeof aboutSectionPatchSchema>;

/** Reorder body — the complete list of about section slugs in their new order. */
export const aboutReorderSchema = z.object({
  order: z
    .array(z.enum(ABOUT_SECTION_KEYS, { message: "অজানা সেকশন পাওয়া গেছে — শুধু বিদ্যমান সেকশনের ক্রম পাঠান।" }))
    .min(1, "সেকশনের ক্রম পাঠাতে হবে।")
    .max(32),
});

// ─── Executive committee (§S8) ──────────────────────────────────────────────

const optionalDate = z
  .string()
  .trim()
  .max(10, "তারিখ সঠিক নয়।")
  .refine((v) => v === "" || /^\d{4}-\d{2}-\d{2}$/.test(v), "তারিখের বিন্যাস সঠিক হতে হবে (YYYY-MM-DD)।");

const committeeNameField = z
  .string()
  .trim()
  .min(2, "কমিটির নাম কমপক্ষে ২ অক্ষর হতে হবে।")
  .max(150, "কমিটির নাম খুব লম্বা।");

/** POST /api/admin/committees — create a committee. */
export const committeeCreateSchema = z
  .object({
    nameBn: committeeNameField,
    tenureStart: optionalDate,
    tenureEnd: optionalDate,
    isCurrent: z.boolean().default(false),
  })
  .refine(
    (d) => !d.tenureStart || !d.tenureEnd || d.tenureEnd >= d.tenureStart,
    { message: "মেয়াদের শেষ তারিখ শুরুর তারিখের আগে হতে পারে না।" },
  );
export type CommitteeCreateInput = z.infer<typeof committeeCreateSchema>;

/** PATCH /api/admin/committees/[id] — partial update (at least one field). */
export const committeePatchSchema = z
  .object({
    nameBn: committeeNameField.optional(),
    tenureStart: optionalDate.optional(),
    tenureEnd: optionalDate.optional(),
    isCurrent: z.boolean().optional(),
  })
  .refine((d) => Object.keys(d).length > 0, { message: "সংরক্ষণের জন্য কিছু দেওয়া হয়নি।" });
export type CommitteePatchInput = z.infer<typeof committeePatchSchema>;

/** Reorder body — the complete list of committee ids in their new order. */
export const committeeReorderSchema = z.object({
  order: z.array(z.number().int().positive(), { message: "কমিটির আইডি তালিকা সঠিক নয়।" }).min(1, "ক্রম পাঠাতে হবে।").max(64),
});

const memberNameField = z
  .string()
  .trim()
  .min(2, "সদস্যের নাম কমপক্ষে ২ অক্ষর হতে হবে।")
  .max(120, "সদস্যের নাম খুব লম্বা।");

const memberBase = {
  positionId: z.coerce.number({ message: "পদ নির্বাচন করুন।" }).int("পদ নির্বাচন করুন।").positive("পদ নির্বাচন করুন।"),
  name: memberNameField,
  photoPath: optionalImagePath,
  businessName: z.string().trim().max(150, "প্রতিষ্ঠানের নাম খুব লম্বা।"),
  bio: z.string().trim().max(2000, "সংক্ষিপ্ত পরিচিতি খুব লম্বা (সর্বোচ্চ ২,০০০ অক্ষর)।"),
  phone: optionalPhone,
  showPhone: z.boolean().default(false),
  showProfile: z.boolean().default(true),
  memberId: z
    .union([z.coerce.number().int().positive("সদস্য আইডি সঠিক নয়।"), z.literal(""), z.null()])
    .optional(),
};

/** POST — add a member to a committee. */
export const committeeMemberCreateSchema = z.object(memberBase);
export type CommitteeMemberCreateInput = z.infer<typeof committeeMemberCreateSchema>;

/** PATCH /api/admin/committee-members/[id] — partial update (at least one field). */
export const committeeMemberPatchSchema = z
  .object({
    positionId: memberBase.positionId.optional(),
    name: memberNameField.optional(),
    photoPath: optionalImagePath.nullable().optional(),
    businessName: memberBase.businessName.optional(),
    bio: memberBase.bio.optional(),
    phone: optionalPhone.optional(),
    showPhone: z.boolean().optional(),
    showProfile: z.boolean().optional(),
    memberId: memberBase.memberId,
  })
  .refine((d) => Object.keys(d).length > 0, { message: "সংরক্ষণের জন্য কিছু দেওয়া হয়নি।" });
export type CommitteeMemberPatchInput = z.infer<typeof committeeMemberPatchSchema>;

/** Reorder body for members of one committee — complete id permutation. */
export const committeeMemberReorderSchema = z.object({
  committeeId: z.number().int().positive(),
  order: z.array(z.number().int().positive(), { message: "সদস্য আইডি তালিকা সঠিক নয়।" }).min(1, "ক্রম পাঠাতে হবে।").max(200),
});

const positionTitleField = z
  .string()
  .trim()
  .min(2, "পদের নাম কমপক্ষে ২ অক্ষর হতে হবে।")
  .max(100, "পদের নাম খুব লম্বা।");

/** POST /api/admin/committee-positions — create a designation. */
export const positionCreateSchema = z.object({ titleBn: positionTitleField });
export type PositionCreateInput = z.infer<typeof positionCreateSchema>;

/** PATCH /api/admin/committee-positions/[id] — rename a designation. */
export const positionPatchSchema = z
  .object({ titleBn: positionTitleField })
  .refine((d) => Object.keys(d).length > 0, { message: "সংরক্ষণের জন্য কিছু দেওয়া হয়নি।" });

/** Reorder body — the complete list of position ids in their new order. */
export const positionReorderSchema = z.object({
  order: z.array(z.number().int().positive(), { message: "পদের আইডি তালিকা সঠিক নয়।" }).min(1, "ক্রম পাঠাতে হবে।").max(64),
});

// ─── Members — directory admin (§S9) ────────────────────────────────────────

export const MEMBER_STATUSES = ["ACTIVE", "INACTIVE"] as const;
export type MemberStatus = (typeof MEMBER_STATUSES)[number];

export const MEMBER_STATUS_LABELS_BN: Record<MemberStatus, string> = {
  ACTIVE: "সক্রিয়",
  INACTIVE: "নিষ্ক্রিয়",
};

/** List query for /api/admin/members — search, filters, pagination. */
export const membersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(12),
  q: z.string().trim().max(120).optional(),
  categoryId: z.coerce.number().int().positive().optional(),
  status: z.enum(MEMBER_STATUSES, { message: "অবস্থা সঠিক নয়।" }).optional(),
  featured: z
    .enum(["true", "false"], { message: "উল্লেখযোগ্য ফিল্টার সঠিক নয়।" })
    .optional()
    .transform((v) => (v === undefined ? undefined : v === "true")),
});
export type MembersQueryInput = z.infer<typeof membersQuerySchema>;

/** POST /api/admin/members — memberCode is server-generated (§6.2 rule 4). */
export const memberCreateSchema = z.object({
  name: z.string({ message: "সদস্যের নাম দিন।" }).trim().min(2, "সদস্যের নাম কমপক্ষে ২ অক্ষর হতে হবে।").max(120, "সদস্যের নাম খুব লম্বা।"),
  businessName: z.string().trim().max(150, "প্রতিষ্ঠানের নাম খুব লম্বা।").optional().default(""),
  businessType: z.string().trim().max(150, "ব্যবসার ধরন খুব লম্বা।").optional().default(""),
  categoryId: z.coerce.number({ message: "ক্যাটাগরি নির্বাচন করুন।" }).int("ক্যাটাগরি নির্বাচন করুন।").positive("ক্যাটাগরি নির্বাচন করুন।"),
  businessAddress: z.string().trim().max(400, "ঠিকানা খুব লম্বা।").optional().default(""),
  phone: optionalPhone.optional().default(""),
  whatsapp: optionalPhone.optional().default(""),
  description: z.string().trim().max(3000, "বিবরণ খুব লম্বা (সর্বোচ্চ ৩,০০০ অক্ষর)।").optional().default(""),
  photoPath: optionalImagePath.optional().default(""),
  businessPhotoPath: optionalImagePath.optional().default(""),
  status: z.enum(MEMBER_STATUSES, { message: "অবস্থা নির্বাচন করুন।" }).default("ACTIVE"),
  isFeatured: z.boolean().default(false),
  showPhone: z.boolean().default(false),
  showWhatsapp: z.boolean().default(false),
  showAddress: z.boolean().default(true),
});
export type MemberCreateInput = z.infer<typeof memberCreateSchema>;

/** PATCH /api/admin/members/[id] — partial update (at least one field). */
export const memberPatchSchema = z
  .object({
    name: memberCreateSchema.shape.name.optional(),
    businessName: memberCreateSchema.shape.businessName.optional(),
    businessType: memberCreateSchema.shape.businessType.optional(),
    categoryId: memberCreateSchema.shape.categoryId.optional(),
    businessAddress: memberCreateSchema.shape.businessAddress.optional(),
    phone: optionalPhone.optional(),
    whatsapp: optionalPhone.optional(),
    description: memberCreateSchema.shape.description.optional(),
    photoPath: optionalImagePath.nullable().optional(),
    businessPhotoPath: optionalImagePath.nullable().optional(),
    status: memberCreateSchema.shape.status.optional(),
    isFeatured: z.boolean().optional(),
    showPhone: z.boolean().optional(),
    showWhatsapp: z.boolean().optional(),
    showAddress: z.boolean().optional(),
  })
  .refine((d) => Object.keys(d).length > 0, { message: "সংরক্ষণের জন্য কিছু দেওয়া হয়নি।" });
export type MemberPatchInput = z.infer<typeof memberPatchSchema>;

const categoryNameField = z
  .string()
  .trim()
  .min(2, "ক্যাটাগরির নাম কমপক্ষে ২ অক্ষর হতে হবে।")
  .max(100, "ক্যাটাগরির নাম খুব লম্বা।");

/** POST /api/admin/member-categories. */
export const memberCategoryCreateSchema = z.object({ nameBn: categoryNameField });
export type MemberCategoryCreateInput = z.infer<typeof memberCategoryCreateSchema>;

/** PATCH /api/admin/member-categories/[id]. */
export const memberCategoryPatchSchema = z
  .object({ nameBn: categoryNameField })
  .refine((d) => Object.keys(d).length > 0, { message: "সংরক্ষণের জন্য কিছু দেওয়া হয়নি।" });

/** Reorder body — the complete list of category ids in their new order. */
export const memberCategoryReorderSchema = z.object({
  order: z.array(z.number().int().positive(), { message: "ক্যাটাগরি আইডি তালিকা সঠিক নয়।" }).min(1, "ক্রম পাঠাতে হবে।").max(64),
});

// ─── Notices (§S11) ────────────────────────────────────────────────────────

export const NOTICE_STATUSES = ["DRAFT", "PUBLISHED", "ARCHIVED"] as const;
export type NoticeStatus = (typeof NOTICE_STATUSES)[number];

export const NOTICE_STATUS_LABELS_BN: Record<NoticeStatus, string> = {
  DRAFT: "খসড়া",
  PUBLISHED: "প্রকাশিত",
  ARCHIVED: "সংরক্ষিত",
};

/**
 * Latin-digest slug — lowercase letters/digits separated by single hyphens.
 * Bengali titles cannot produce a stable latin slug, so the server falls
 * back to a generated one (generateNoticeSlug) when the field is left empty.
 */
export const noticeSlugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, "স্লাগ কমপক্ষে ৩ অক্ষরের হতে হবে।")
  .max(200, "স্লাগ খুব লম্বা।")
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "স্লাগে শুধু ছোট হাতের ইংরেজি অক্ষর, সংখ্যা ও হাইফেন (-) ব্যবহার করা যাবে।");

/** Server-side slug generator from a Bengali or latin title. */
export function generateNoticeSlug(title: string): string {
  const latin = title
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^-+|-+$/g, "");
  if (latin.length >= 3) return latin.slice(0, 180);
  return `notice-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

/** Attachment registered through /api/admin/upload with folder=notices. */
export const noticeAttachmentSchema = z.object({
  filePath: z
    .string()
    .trim()
    .startsWith("/uploads/notices/", { message: "অ্যাটাচমেন্টের পথ সঠিক নয়।" })
    .max(300, "অ্যাটাচমেন্টের পথ খুব লম্বা।"),
  originalName: z.string().trim().min(1, "ফাইলের নাম প্রয়োজন।").max(200, "ফাইলের নাম খুব লম্বা।"),
  mimeType: z.enum(["image/jpeg", "image/png", "image/webp", "application/pdf"], {
    message: "অ্যাটাচমেন্ট শুধু JPG, PNG, WebP ছবি অথবা PDF হতে পারে।",
  }),
  size: z
    .number({ message: "ফাইলের আকার সঠিক নয়।" })
    .int()
    .positive("ফাইলের আকার সঠিক নয়।")
    .max(5 * 1024 * 1024, "অ্যাটাচমেন্ট খুব বড় — সর্বোচ্চ ৫ মেগাবাইট।"),
});
export type NoticeAttachmentInput = z.infer<typeof noticeAttachmentSchema>;

/** publishAt accepts any parseable datetime string ("" = clear / publish now). */
const publishAtField = z
  .string()
  .trim()
  .optional()
  .default("")
  .refine((v) => v === "" || !Number.isNaN(Date.parse(v)), {
    message: "প্রকাশের তারিখ ও সময় সঠিক নয়।",
  });

const noticeTitleField = z
  .string()
  .trim()
  .min(3, "নোটিশের শিরোনাম কমপক্ষে ৩ অক্ষর হতে হবে।")
  .max(200, "নোটিশের শিরোনাম খুব লম্বা।");
const noticeContentField = z
  .string()
  .trim()
  .min(3, "নোটিশের বিষয়বস্তু লিখুন।")
  .max(20000, "বিষয়বস্তু খুব লম্বা (সর্বোচ্চ ২০,০০০ অক্ষর)।");
const noticeExcerptField = z
  .string()
  .trim()
  .max(500, "সারসংক্ষেপ খুব লম্বা (সর্বোচ্চ ৫০০ অক্ষর)।");
const noticeAttachmentsField = z
  .array(noticeAttachmentSchema)
  .max(10, "সর্বোচ্চ ১০টি অ্যাটাচমেন্ট যোগ করা যায়।")
  .optional()
  .default([]);

/** POST /api/admin/notices — slug empty → generated server-side. */
export const noticeCreateSchema = z.object({
  titleBn: noticeTitleField,
  slug: noticeSlugSchema.optional().or(z.literal("")),
  categoryId: z.coerce
    .number({ message: "ক্যাটাগরি নির্বাচন করুন।" })
    .int()
    .positive("ক্যাটাগরি নির্বাচন করুন।"),
  excerpt: noticeExcerptField.optional().default(""),
  content: noticeContentField,
  status: z.enum(NOTICE_STATUSES, { message: "অবস্থা সঠিক নয়।" }).default("DRAFT"),
  isPinned: z.boolean().default(false),
  isImportant: z.boolean().default(false),
  publishAt: publishAtField,
  attachments: noticeAttachmentsField,
});
export type NoticeCreateInput = z.infer<typeof noticeCreateSchema>;

/** PATCH /api/admin/notices/[id] — partial; publishAt "" clears the date. */
export const noticePatchSchema = z
  .object({
    titleBn: noticeTitleField.optional(),
    slug: noticeSlugSchema.optional(),
    categoryId: z.coerce.number().int().positive().optional(),
    excerpt: noticeExcerptField.optional(),
    content: noticeContentField.optional(),
    status: z.enum(NOTICE_STATUSES, { message: "অবস্থা সঠিক নয়।" }).optional(),
    isPinned: z.boolean().optional(),
    isImportant: z.boolean().optional(),
    publishAt: publishAtField.optional(),
    addAttachments: noticeAttachmentsField.optional(),
    removeAttachmentIds: z
      .array(z.number().int().positive())
      .max(20, "একসঙ্গে সর্বোচ্চ ২০টি অ্যাটাচমেন্ট সরানো যায়।")
      .optional(),
  })
  .refine((d) => Object.keys(d).length > 0, { message: "সংরক্ষণের জন্য কিছু দেওয়া হয়নি।" });
export type NoticePatchInput = z.infer<typeof noticePatchSchema>;

/** Query for admin list and public board. */
export const noticesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(12),
  q: z.string().trim().max(120).optional(),
  categoryId: z.coerce.number().int().positive().optional(),
  status: z.enum(NOTICE_STATUSES, { message: "অবস্থা সঠিক নয়।" }).optional(),
});
export type NoticesQueryInput = z.infer<typeof noticesQuerySchema>;

/** Notice categories — same lifecycle rules as member categories. */
export const noticeCategoryCreateSchema = z.object({ nameBn: categoryNameField });
export type NoticeCategoryCreateInput = z.infer<typeof noticeCategoryCreateSchema>;

export const noticeCategoryPatchSchema = z
  .object({ nameBn: categoryNameField })
  .refine((d) => Object.keys(d).length > 0, { message: "সংরক্ষণের জন্য কিছু দেওয়া হয়নি।" });

export const noticeCategoryReorderSchema = z.object({
  order: z.array(z.number().int().positive(), { message: "ক্যাটাগরি আইডি তালিকা সঠিক নয়।" }).min(1, "ক্রম পাঠাতে হবে।").max(64),
});

// ─── Complaints (§S12) ─────────────────────────────────────────────────────
//
// Workflow: নতুন → পর্যালোচনাধীন → ব্যবস্থা গ্রহণ করা হচ্ছে → সমাধান হয়েছে → বন্ধ.
// History is append-only (schema-level rule, enforced at the API layer).
// Identity data is never publicly listable — tracking requires BOTH the
// tracking ID and the submitter's mobile number.

export const COMPLAINT_STATUSES = ["NEW", "UNDER_REVIEW", "IN_PROGRESS", "RESOLVED", "CLOSED"] as const;
export type ComplaintStatus = (typeof COMPLAINT_STATUSES)[number];

export const COMPLAINT_STATUS_LABELS_BN: Record<ComplaintStatus, string> = {
  NEW: "নতুন",
  UNDER_REVIEW: "পর্যালোচনাধীন",
  IN_PROGRESS: "ব্যবস্থা গ্রহণ করা হচ্ছে",
  RESOLVED: "সমাধান হয়েছে",
  CLOSED: "বন্ধ",
};

export const COMPLAINT_STATUS_DESCRIPTIONS_BN: Record<ComplaintStatus, string> = {
  NEW: "অভিযোগটি গ্রহণ করা হয়েছে — পর্যালোচনার অপেক্ষায় আছে।",
  UNDER_REVIEW: "সংশ্লিষ্ট কর্তৃপক্ষ অভিযোগটি পর্যালোচনা করছেন।",
  IN_PROGRESS: "অভিযোগ মোকাবিলায় প্রয়োজনীয় ব্যবস্থা নেওয়া হচ্ছে।",
  RESOLVED: "অভিযোগের সমাধান করা হয়েছে।",
  CLOSED: "অভিযোগটি নিষ্পত্তি হয়ে বন্ধ করা হয়েছে।",
};

/** Workflow order — admin UI walks this path forward. */
export const COMPLAINT_WORKFLOW: readonly ComplaintStatus[] = COMPLAINT_STATUSES;

/**
 * Canonical Bangladeshi mobile: 01[3-9]XXXXXXXX. Accepts Bangla digits,
 * +880/880 prefixes and stray separators; returns the bare local form.
 */
export function normalizeBnPhone(raw: string): string {
  const digits = toEnDigits(raw).replace(/\D/g, "");
  let local = digits;
  if (local.startsWith("880")) local = local.slice(3);
  if (!local.startsWith("0") && local.length === 10) local = `0${local}`;
  return local;
}

export function isBnMobile(normalized: string): boolean {
  return /^01[3-9]\d{8}$/.test(normalized);
}

/** Required, normalised Bangladeshi mobile (stores bare local format). */
const complaintPhone = z
  .string()
  .trim()
  .min(1, "মোবাইল নম্বর দিন।")
  .max(24, "মোবাইল নম্বর খুব লম্বা।")
  .transform(normalizeBnPhone)
  .refine(isBnMobile, "সঠিক বাংলাদেশি মোবাইল নম্বর দিন (যেমন ০১৭১২৩৪৫৬৭৮)।");

/** Tracking ID format FABSS-C-YYYY-NNNN — uppercase, whitespace stripped. */
export const complaintTrackingIdSchema = z
  .string()
  .trim()
  .min(1, "ট্র্যাকিং আইডি দিন।")
  .max(30, "ট্র্যাকিং আইডি সঠিক নয়।")
  .transform((v) => v.toUpperCase().replace(/\s+/g, ""))
  .refine((v) => /^FABSS-C-\d{4}-\d{4}$/.test(v), {
    message: "ট্র্যাকিং আইডি সঠিক নয় — যেমন FABSS-C-2025-0001।",
  });

/** POST /api/complaints — public submission (rate-limited 3/hour/IP). */
export const complaintCreateSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "আপনার নাম লিখুন (কমপক্ষে ২ অক্ষর)।")
    .max(100, "নাম খুব লম্বা (সর্বোচ্চ ১০০ অক্ষর)।"),
  phone: complaintPhone,
  businessName: z.string().trim().max(150, "প্রতিষ্ঠান/ব্যবসার নাম খুব লম্বা।").optional().default(""),
  categoryId: z.coerce
    .number({ message: "অভিযোগের ধরন নির্বাচন করুন।" })
    .int()
    .positive("অভিযোগের ধরন নির্বাচন করুন।"),
  description: z
    .string()
    .trim()
    .min(20, "বিবরণ কমপক্ষে ২০ অক্ষরের লিখুন — বিস্তারিত লিখলে সমাধান দ্রুত হয়।")
    .max(3000, "বিবরণ খুব লম্বা (সর্বোচ্চ ৩,০০০ অক্ষর)।"),
});
export type ComplaintCreateInput = z.infer<typeof complaintCreateSchema>;

/** POST /api/complaints/track — both fields required; generic miss response. */
export const complaintTrackSchema = z.object({
  trackingId: complaintTrackingIdSchema,
  phone: complaintPhone,
});
export type ComplaintTrackInput = z.infer<typeof complaintTrackSchema>;

/** GET /api/admin/complaints — admin list filters (date = ISO or YYYY-MM-DD). */
export const complaintsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(15),
  q: z.string().trim().max(120).optional(),
  categoryId: z.coerce.number().int().positive().optional(),
  status: z.enum(COMPLAINT_STATUSES, { message: "অবস্থা সঠিক নয়।" }).optional(),
  dateFrom: z
    .string()
    .trim()
    .refine((v) => v === "" || !Number.isNaN(Date.parse(v)), { message: "শুরুর তারিখ সঠিক নয়।" })
    .optional(),
  dateTo: z
    .string()
    .trim()
    .refine((v) => v === "" || !Number.isNaN(Date.parse(v)), { message: "শেষ তারিখ সঠিক নয়।" })
    .optional(),
});
export type ComplaintsQueryInput = z.infer<typeof complaintsQuerySchema>;

/** PATCH /api/admin/complaints/[id] — assignment + notes (never the content). */
export const complaintPatchSchema = z
  .object({
    assignedToId: z.number().int().positive({ message: "দায়িত্বপ্রাপ্ত কর্মকর্তা সঠিক নয়।" }).nullable().optional(),
    adminNotes: z.string().trim().max(5000, "অভ্যন্তরীণ নোট খুব লম্বা (সর্বোচ্চ ৫,০০০ অক্ষর)।").optional(),
    resolutionNote: z.string().trim().max(5000, "সমাধানের নোট খুব লম্বা (সর্বোচ্চ ৫,০০০ অক্ষর)।").optional(),
  })
  .refine((d) => Object.keys(d).length > 0, { message: "সংরক্ষণের জন্য কিছু দেওয়া হয়নি।" });
export type ComplaintPatchInput = z.infer<typeof complaintPatchSchema>;

/** POST /api/admin/complaints/[id]/status — appends one immutable history row. */
export const complaintStatusSchema = z.object({
  status: z.enum(COMPLAINT_STATUSES, { message: "অবস্থা সঠিক নয়।" }),
  note: z.string().trim().max(1000, "নোট খুব লম্বা (সর্বোচ্চ ১,০০০ অক্ষর)।").optional().default(""),
});
export type ComplaintStatusInput = z.infer<typeof complaintStatusSchema>;

// ─── Accounting (admin-only, Phase 1) ──────────────────────────────────────

export const ACCOUNT_TYPES = ["INCOME", "EXPENSE"] as const;
export const PAYMENT_MODES = ["CASH", "BANK", "BKASH"] as const;

const accountNameField = z
  .string()
  .trim()
  .min(2, "নাম কমপক্ষে ২ অক্ষর হতে হবে।")
  .max(120, "নাম খুব লম্বা (সর্বোচ্চ ১২০ অক্ষর)।");

const accountCodeField = z.string().trim().max(30, "কোড খুব লম্বা (সর্বোচ্চ ৩০ অক্ষর)।").optional().or(z.literal(""));

const accountDescriptionField = z
  .string()
  .trim()
  .max(500, "বিবরণ খুব লম্বা (সর্বোচ্চ ৫০০ অক্ষর)।")
  .optional()
  .or(z.literal(""));

/** POST /api/admin/accounts/heads — create an income or expense head. */
export const accountHeadCreateSchema = z.object({
  type: z.enum(ACCOUNT_TYPES, { message: "খাতের ধরন নির্বাচন করুন।" }),
  nameBn: accountNameField,
  code: accountCodeField,
  description: accountDescriptionField,
  sortOrder: z.coerce.number().int().min(0).default(0),
  isActive: z.boolean().default(true),
});
export type AccountHeadCreateInput = z.infer<typeof accountHeadCreateSchema>;

/** PATCH /api/admin/accounts/heads/[id] — name/code/order/status only; type is immutable. */
export const accountHeadPatchSchema = z
  .object({
    nameBn: accountNameField.optional(),
    code: accountCodeField,
    description: accountDescriptionField,
    sortOrder: z.coerce.number().int().min(0).optional(),
    isActive: z.boolean().optional(),
  })
  .refine((d) => Object.keys(d).length > 0, { message: "সংরক্ষণের জন্য কিছু দেওয়া হয়নি।" });
export type AccountHeadPatchInput = z.infer<typeof accountHeadPatchSchema>;

/** POST /api/admin/accounts/heads/[id]/subheads — create a sub-head under a head. */
export const accountSubHeadCreateSchema = z.object({
  headId: z.coerce.number().int().positive("খাত নির্বাচন করুন।"),
  nameBn: accountNameField,
  code: accountCodeField,
  description: accountDescriptionField,
  sortOrder: z.coerce.number().int().min(0).default(0),
  isActive: z.boolean().default(true),
});
export type AccountSubHeadCreateInput = z.infer<typeof accountSubHeadCreateSchema>;

/** PATCH /api/admin/accounts/subheads/[id] — name/code/order/status only. */
export const accountSubHeadPatchSchema = z
  .object({
    nameBn: accountNameField.optional(),
    code: accountCodeField,
    description: accountDescriptionField,
    sortOrder: z.coerce.number().int().min(0).optional(),
    isActive: z.boolean().optional(),
  })
  .refine((d) => Object.keys(d).length > 0, { message: "সংরক্ষণের জন্য কিছু দেওয়া হয়নি।" });
export type AccountSubHeadPatchInput = z.infer<typeof accountSubHeadPatchSchema>;

const accountEntryDateField = z
  .string()
  .trim()
  .refine((v) => isValidIsoDate(v), "তারিখ সঠিক নয় (YYYY-MM-DD)।")
  .refine((v) => v <= todayIsoInDhaka(), "ভবিষ্যতের তারিখ দেওয়া যাবে না।");

const accountAmountField = z.coerce
  .number({ message: "পরিমাণ সঠিক নয়।" })
  .positive("পরিমাণ শূন্যের চেয়ে বড় হতে হবে।")
  .max(999999999.99, "পরিমাণ খুব বড়।");

/** POST /api/admin/accounts/entries — type is derived from the head server-side. */
export const accountEntryCreateSchema = z.object({
  headId: z.coerce.number().int().positive("খাত নির্বাচন করুন।"),
  subHeadId: z.coerce.number().int().positive("সাব-হেড সঠিক নয়।").nullable().optional(),
  amount: accountAmountField,
  entryDate: accountEntryDateField,
  remarks: z.string().trim().max(500, "বিবরণ খুব লম্বা (সর্বোচ্চ ৫০০ অক্ষর)।").optional().or(z.literal("")),
  paymentMode: z.enum(PAYMENT_MODES, { message: "মাধ্যম নির্বাচন করুন।" }),
});
export type AccountEntryCreateInput = z.infer<typeof accountEntryCreateSchema>;

/** PATCH /api/admin/accounts/entries/[id] — partial update; voucher number is immutable. */
export const accountEntryPatchSchema = z
  .object({
    headId: z.coerce.number().int().positive("খাত নির্বাচন করুন।").optional(),
    subHeadId: z.coerce.number().int().positive("সাব-হেড সঠিক নয়।").nullable().optional(),
    amount: accountAmountField.optional(),
    entryDate: accountEntryDateField.optional(),
    remarks: z.string().trim().max(500, "বিবরণ খুব লম্বা (সর্বোচ্চ ৫০০ অক্ষর)।").optional().or(z.literal("")),
    paymentMode: z.enum(PAYMENT_MODES, { message: "মাধ্যম নির্বাচন করুন।" }).optional(),
  })
  .refine((d) => Object.keys(d).length > 0, { message: "সংরক্ষণের জন্য কিছু দেওয়া হয়নি।" });
export type AccountEntryPatchInput = z.infer<typeof accountEntryPatchSchema>;

/** GET /api/admin/accounts/entries — list filters. */
export const accountEntriesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(15),
  headId: z.coerce.number().int().positive().optional(),
  subHeadId: z.coerce.number().int().positive().optional(),
  paymentMode: z.enum(PAYMENT_MODES, { message: "মাধ্যম সঠিক নয়।" }).optional(),
  dateFrom: z.string().trim().refine((v) => !v || isValidIsoDate(v), "শুরুর তারিখ সঠিক নয়।").optional(),
  dateTo: z.string().trim().refine((v) => !v || isValidIsoDate(v), "শেষ তারিখ সঠিক নয়।").optional(),
  q: z.string().trim().max(120).optional(),
});
export type AccountEntriesQueryInput = z.infer<typeof accountEntriesQuerySchema>;

/** GET /api/admin/accounts/report — period boundaries (YYYY-MM-DD). */
export const accountReportQuerySchema = z.object({
  from: z.string().trim().refine(isValidIsoDate, "শুরুর তারিখ সঠিক নয় (YYYY-MM-DD)।"),
  to: z.string().trim().refine(isValidIsoDate, "শেষ তারিখ সঠিক নয় (YYYY-MM-DD)।"),
});
export type AccountReportQueryInput = z.infer<typeof accountReportQuerySchema>;

/** PUT /api/admin/accounts/settings — per-mode opening balances + shared date. */
export const accountSettingsSchema = z.object({
  openingCash: z.coerce.number({ message: "নগদ প্রারম্ভিক ব্যালেন্স সঠিক নয়।" }).min(-999999999.99).max(999999999.99),
  openingBank: z.coerce.number({ message: "ব্যাংক প্রারম্ভিক ব্যালেন্স সঠিক নয়।" }).min(-999999999.99).max(999999999.99),
  openingBkash: z.coerce.number({ message: "বিকাশ প্রারম্ভিক ব্যালেন্স সঠিক নয়।" }).min(-999999999.99).max(999999999.99),
  openingDate: z
    .string()
    .trim()
    .refine((v) => v === "" || isValidIsoDate(v), "হিসাব শুরুর তারিখ সঠিক নয় (YYYY-MM-DD)।"),
});
export type AccountSettingsInput = z.infer<typeof accountSettingsSchema>;
