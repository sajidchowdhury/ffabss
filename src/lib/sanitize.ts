/**
 * Rich-text sanitizer — PROJECT_PLAN.md §S7 task 3.
 *
 * Stored about-section content is markdown that admins may paste from word
 * processors or web pages, so it can carry raw HTML/MDX payloads. This
 * sanitizer is the server-side, at-rest defense: dangerous tags (script,
 * iframe, …), MDX import/export statements, inline event handlers and
 * script-style URL schemes are stripped before anything reaches the database.
 *
 * Defense-in-depth: the public pages additionally render content through
 * react-markdown, which never executes raw HTML at render time — so even if
 * something slipped past at-rest cleaning it could not execute in a browser.
 */

/** Tags whose entire element (open tag → close tag) is removed. */
const BLOCKED_TAGS = [
  "script",
  "iframe",
  "object",
  "embed",
  "form",
  "style",
  "link",
  "meta",
  "base",
  "applet",
  "frame",
  "frameset",
  "svg",
  "math",
] as const;

const TAG_SOURCE = BLOCKED_TAGS.join("|");

/** <tag …>…</tag> — case-insensitive, tolerates whitespace in the close tag. */
const BLOCK_RE = new RegExp(`<\\s*(?:${TAG_SOURCE})(?:\\s[^>]*)?>[\\s\\S]*?<\\s*\\/\\s*(?:${TAG_SOURCE})\\s*>`, "gi");

/** Self-closing / dangling <tag …> or <tag/>. */
const DANGLING_RE = new RegExp(`<\\s*\\/?\\s*(?:${TAG_SOURCE})(?:\\s[^>]*)?\\/?>`, "gi");

/** Inline event handlers: on*="…" , on*='…' , on*=bare. */
const EVENT_ATTR_RE = /\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi;

/** Dangerous URL schemes in href/src attributes. */
const DANGEROUS_URL_ATTR_RE =
  /\s(href|src|poster|action|formaction|background)\s*=\s*(?:"\s*(?:javascript|vbscript|data\s*:\s*text\/html|data\s*:\s*image\/svg)[^"]*"|'\s*(?:javascript|vbscript|data\s*:\s*text\/html|data\s*:\s*image\/svg)[^']*'|(?:javascript|vbscript|data\s*:\s*text\/html|data\s*:\s*image\/svg)[^\s>]*)/gi;

/** MDX statements — import/export at the start of a line. */
const MDX_STATEMENT_RE = /^[ \t]*(import|export)\s[^\n]*$/gm;

/**
 * Sanitize stored rich text (markdown / mdx-ish) into safe markdown.
 * Idempotent: sanitizing an already-sanitized string returns it unchanged.
 */
export function sanitizeRichText(input: string): string {
  if (!input) return "";

  let out = input;

  out = out.replace(MDX_STATEMENT_RE, "");
  out = out.replace(BLOCK_RE, "");
  out = out.replace(DANGLING_RE, "");
  out = out.replace(EVENT_ATTR_RE, "");
  out = out.replace(DANGEROUS_URL_ATTR_RE, ' $1="#"');

  // Collapse the whitespace holes left by removals (max one blank line).
  out = out.replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n");

  return out.trim();
}

/**
 * Plain-text fields (remarks, notes) — remove HTML tags and collapse runs of
 * whitespace. React escapes text at render time too; this is the at-rest guard.
 */
export function stripHtml(input: string): string {
  if (!input) return "";
  return input
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
