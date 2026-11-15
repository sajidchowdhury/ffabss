/**
 * Client-safe upload folder whitelist — shared by shared validation schemas
 * (which run in the browser too) and the server-only upload library.
 */
export const UPLOAD_FOLDERS = ["media", "logos", "notices", "members", "committees", "about", "complaints"] as const;
export type UploadFolder = (typeof UPLOAD_FOLDERS)[number];
