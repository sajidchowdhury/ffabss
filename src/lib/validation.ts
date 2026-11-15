/**
 * Shared Zod schemas — every endpoint validates input here (§8 note) and
 * failures return Bengali error messages.
 */
import { z } from "zod";
import { UPLOAD_FOLDERS } from "@/lib/upload-constants";
import { ROLES } from "@/lib/rbac";
import { toEnDigits } from "@/lib/bangla";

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
