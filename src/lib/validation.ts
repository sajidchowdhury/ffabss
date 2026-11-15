/**
 * Shared Zod schemas — every endpoint validates input here (§8 note) and
 * failures return Bengali error messages.
 */
import { z } from "zod";
import { UPLOAD_FOLDERS } from "@/lib/upload";

export const loginSchema = z.object({
  email: z.string().trim().min(1, "ইমেইল দিন।").email("সঠিক ইমেইল ঠিকানা দিন।"),
  password: z.string().min(1, "পাসওয়ার্ড দিন।"),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const uploadSchema = z.object({
  folder: z.enum(UPLOAD_FOLDERS).default("media"),
});

/** First Bengali error message from a ZodError, for API responses. */
export function firstZodError(error: z.ZodError): string {
  return error.issues[0]?.message ?? "তথ্য সঠিক নয়।";
}
