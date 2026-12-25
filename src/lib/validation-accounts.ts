/**
 * Type-aware accounting entry schemas.
 *
 * The base entry schemas live in lib/validation.ts (shared with the rest of
 * the admin API). The entry panels add the panel's INCOME/EXPENSE type so the
 * server can reject a head that belongs to the other type.
 */
import { z } from "zod";
import {
  ACCOUNT_TYPES,
  accountEntriesQuerySchema,
  accountEntryCreateSchema,
  accountReportQuerySchema,
} from "@/lib/validation";

export const accountEntryCreateWithTypeSchema = accountEntryCreateSchema.extend({
  type: z.enum(ACCOUNT_TYPES, { message: "এন্ট্রির ধরন নির্বাচন করুন।" }),
});

export const accountEntriesQueryWithTypeSchema = accountEntriesQuerySchema.extend({
  type: z.enum(ACCOUNT_TYPES, { message: "এন্ট্রির ধরন সঠিক নয়।" }).optional(),
});

export const accountReportRangeSchema = accountReportQuerySchema.refine((d) => d.from <= d.to, {
  message: "শুরুর তারিখ শেষ তারিখের আগে হতে হবে।",
  path: ["to"],
});

export type AccountEntryCreateWithTypeInput = z.infer<typeof accountEntryCreateWithTypeSchema>;
export type AccountEntriesQueryWithTypeInput = z.infer<typeof accountEntriesQueryWithTypeSchema>;
export type AccountReportRangeInput = z.infer<typeof accountReportRangeSchema>;
