/**
 * Shared Zod schemas — every endpoint validates input here (§8 note) and
 * failures return Bengali error messages.
 */
import { z } from "zod";
import { UPLOAD_FOLDERS } from "@/lib/upload";
import { ROLES } from "@/lib/rbac";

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

/** First Bengali error message from a ZodError, for API responses. */
export function firstZodError(error: z.ZodError): string {
  return error.issues[0]?.message ?? "তথ্য সঠিক নয়।";
}
