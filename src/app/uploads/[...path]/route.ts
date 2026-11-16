/**
 * GET /uploads/<folder>/<filename> — serves uploaded media from the persistent
 * storage directory (storage/uploads, outside public/ so files survive
 * rebuilds, redeploys and git clean operations) with a fallback to the legacy
 * public/uploads location for files written before the migration.
 *
 * Security: only whitelisted upload folders and server-generated UUID
 * filenames are served — no directory traversal, no user-controlled paths.
 * Filenames are UUIDs, so successful responses are safely cache-immutable.
 */
import { NextResponse } from "next/server";
import { readFile, stat } from "fs/promises";
import path from "path";
import { UPLOAD_ROOT, LEGACY_UPLOAD_ROOT } from "@/lib/upload";
import { UPLOAD_FOLDERS, type UploadFolder } from "@/lib/upload-constants";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Only files created by saveUpload (randomUUID + controlled extension). */
const UUID_FILE_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp|pdf)$/i;

const CONTENT_TYPES: Record<string, string> = {
  jpg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  pdf: "application/pdf",
};

function notFound() {
  return NextResponse.json(
    { error: "ফাইলটি খুঁজে পাওয়া যায়নি।" },
    { status: 404, headers: { "cache-control": "no-store" } },
  );
}

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ path?: string[] }> },
) {
  const { path: segments } = await ctx.params;

  // Exactly <folder>/<filename> — folder must be whitelisted and the filename
  // must be a server-generated UUID. Rejects traversal, nested paths and
  // anything else before a single byte leaves the server.
  if (
    !Array.isArray(segments) ||
    segments.length !== 2 ||
    !(UPLOAD_FOLDERS as readonly string[]).includes(segments[0]) ||
    !UUID_FILE_RE.test(segments[1])
  ) {
    return notFound();
  }

  const folder = segments[0] as UploadFolder;
  const filename = segments[1];
  const ext = (filename.split(".").pop() ?? "").toLowerCase();
  const contentType = CONTENT_TYPES[ext];
  if (!contentType) return notFound();

  const candidates = [
    path.join(UPLOAD_ROOT, folder, filename),
    path.join(LEGACY_UPLOAD_ROOT, folder, filename),
  ];

  for (const candidate of candidates) {
    try {
      const info = await stat(candidate);
      if (!info.isFile()) continue;
      const bytes = await readFile(candidate);
      return new NextResponse(new Uint8Array(bytes), {
        status: 200,
        headers: {
          "content-type": contentType,
          "content-length": String(info.size),
          "cache-control": "public, max-age=31536000, immutable",
          "content-disposition": `inline; filename="${filename}"`,
          "x-content-type-options": "nosniff",
        },
      });
    } catch {
      // missing/unreadable — try the next candidate location
    }
  }

  return notFound();
}
