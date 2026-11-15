/**
 * Styled markdown renderer for admin-authored rich text (§S7). Stored
 * content is sanitized at rest (lib/sanitize) and react-markdown never
 * executes raw HTML — this component only maps markdown elements onto the
 * FABSS design system (Bengali typography, forest green headings, gold
 * ornaments).
 */
import ReactMarkdown, { type Components } from "react-markdown";
import { cn } from "@/lib/utils";

const components: Components = {
  h1: ({ children }) => (
    <h2 className="mb-3 mt-8 font-heading text-2xl font-bold text-primary md:text-3xl">{children}</h2>
  ),
  h2: ({ children }) => (
    <h3 className="mb-3 mt-7 font-heading text-xl font-bold text-primary md:text-2xl">{children}</h3>
  ),
  h3: ({ children }) => (
    <h4 className="mb-2 mt-6 font-heading text-lg font-semibold text-foreground md:text-xl">{children}</h4>
  ),
  h4: ({ children }) => (
    <h5 className="mb-2 mt-5 text-base font-semibold text-foreground">{children}</h5>
  ),
  p: ({ children }) => <p className="mb-4 leading-[1.9] text-foreground/90 last:mb-0">{children}</p>,
  strong: ({ children }) => <strong className="font-semibold text-foreground">{children}</strong>,
  em: ({ children }) => <em className="italic">{children}</em>,
  a: ({ href, children }) => {
    const url = href ?? "#";
    const external = /^https?:\/\//i.test(url);
    return (
      <a
        href={url}
        {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
        className="font-medium text-primary underline decoration-gold/70 decoration-2 underline-offset-4 transition-colors hover:decoration-gold"
      >
        {children}
      </a>
    );
  },
  ul: ({ children }) => (
    <ul className="mb-4 ml-5 list-disc space-y-2 marker:text-gold md:ml-6">{children}</ul>
  ),
  ol: ({ children }) => (
    <ol className="mb-4 ml-5 list-decimal space-y-2 marker:font-semibold marker:text-primary md:ml-6">{children}</ol>
  ),
  li: ({ children }) => <li className="min-w-0 pl-1 leading-[1.8] text-foreground/90">{children}</li>,
  blockquote: ({ children }) => (
    <blockquote className="mb-4 rounded-r-lg border-l-4 border-gold bg-muted/50 px-4 py-3 text-foreground/85 italic">
      {children}
    </blockquote>
  ),
  hr: () => <hr className="my-8 border-border" />,
  img: ({ src, alt }) => {
    if (!src) return null;
    return (
      <img
        src={typeof src === "string" ? src : ""}
        alt={alt ?? ""}
        loading="lazy"
        className="my-5 max-w-full rounded-xl border border-border shadow-sm"
      />
    );
  },
  table: ({ children }) => (
    <div className="mb-4 overflow-x-auto rounded-xl border border-border">
      <table className="w-full border-collapse text-left text-sm">{children}</table>
    </div>
  ),
  th: ({ children }) => (
    <th className="border-b border-border bg-muted/60 px-3 py-2.5 font-semibold text-foreground">{children}</th>
  ),
  td: ({ children }) => <td className="border-b border-border/70 px-3 py-2.5 align-top">{children}</td>,
};

export function MarkdownContent({ content, className }: { content: string; className?: string }) {
  return (
    <div className={cn("text-[1.0625rem] text-foreground", className)}>
      <ReactMarkdown components={components} skipHtml>
        {content}
      </ReactMarkdown>
    </div>
  );
}
