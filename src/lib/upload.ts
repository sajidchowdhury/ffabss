/**
 * Secure file uploads — PROJECT_PLAN.md §9.
 * Extension + MIME + magic-byte check; images ≤ 2MB (jpg/png/webp), PDF ≤ 5MB;
 * randomized filenames; stored under storage/uploads/<folder>/ (a persistent,
 * git-ignored directory OUTSIDE public/ so files survive rebuilds, redeploys
 * and git clean operations) and registered in the media table. Files are
 * served through the /uploads/[...path] route handler, which keeps the same
 * public URL shape (/uploads/<folder>/<filename>) used everywhere in the DB.
 */
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { randomUUID } from "crypto";
import { db } from "@/lib/db";
import { UPLOAD_FOLDERS, type UploadFolder } from "@/lib/upload-constants";

export { UPLOAD_FOLDERS };
export type { UploadFolder };

export const UPLOAD_ROOT = path.join(process.cwd(), "storage", "uploads");

/** Pre-migration location (public/uploads) — kept so old files still resolve. */
export const LEGACY_UPLOAD_ROOT = path.join(process.cwd(), "public", "uploads");

const IMAGE_BYTES = 2 * 1024 * 1024; // 2MB
const PDF_BYTES = 5 * 1024 * 1024; // 5MB

type AllowedType = { ext: string; maxBytes: number; magic: (bytes: Uint8Array) => boolean };

function startsWith(bytes: Uint8Array, prefix: number[]): boolean {
  return prefix.every((b, i) => bytes[i] === b);
}

function isWebp(bytes: Uint8Array): boolean {
  return startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) && startsWith(bytes.slice(8), [0x57, 0x45, 0x42, 0x50]);
}

const ALLOWED_TYPES: Record<string, AllowedType> = {
  "image/jpeg": { ext: "jpg", maxBytes: IMAGE_BYTES, magic: (b) => startsWith(b, [0xff, 0xd8, 0xff]) },
  "image/png": { ext: "png", maxBytes: IMAGE_BYTES, magic: (b) => startsWith(b, [0x89, 0x50, 0x4e, 0x47]) },
  "image/webp": { ext: "webp", maxBytes: IMAGE_BYTES, magic: isWebp },
  "application/pdf": { ext: "pdf", maxBytes: PDF_BYTES, magic: (b) => startsWith(b, [0x25, 0x50, 0x44, 0x46]) },
};

export type UploadResult =
  | {
      ok: true;
      url: string;
      mediaId: number;
      filename: string;
      /** Extra metadata for §S11 notice attachments (media-record values). */
      originalName: string;
      mimeType: string;
      size: number;
    }
  | { ok: false; error: string };

export async function saveUpload(file: File, folder: UploadFolder): Promise<UploadResult> {
  if (!file || file.size === 0) {
    return { ok: false, error: "কোনো ফাইল পাওয়া যায়নি।" };
  }

  const declared = (file.type || "").toLowerCase();
  const allowed = ALLOWED_TYPES[declared];
  if (!allowed) {
    return { ok: false, error: "অনুমোদিত নয় — শুধু JPG, PNG, WebP ছবি অথবা PDF আপলোড করা যাবে।" };
  }
  if (file.size > allowed.maxBytes) {
    const maxMb = Math.round(allowed.maxBytes / (1024 * 1024));
    return { ok: false, error: `ফাইল খুব বড় — সর্বোচ্চ ${maxMb} মেগাবাইট অনুমোদিত।` };
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!allowed.magic(bytes)) {
    return { ok: false, error: "ফাইলের ধরন যাচাই করা যায়নি — সন্দেহজনক ফাইল গ্রহণ করা হয়নি।" };
  }

  const filename = `${randomUUID()}.${allowed.ext}`;
  const dir = path.join(UPLOAD_ROOT, folder);
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, filename), bytes);

  const media = await db.media.create({
    data: {
      filename,
      originalName: file.name.slice(0, 200) || filename,
      mimeType: declared,
      size: file.size,
      folder,
    },
  });

  return {
    ok: true,
    url: `/uploads/${folder}/${filename}`,
    mediaId: media.id,
    filename,
    originalName: media.originalName,
    mimeType: media.mimeType,
    size: media.size,
  };
}
