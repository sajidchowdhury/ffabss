"use client";

/**
 * Rich Bengali text editor (§S7 task 1) — client-only wrapper around
 * MDXEditor. The heavy editor chunk (and its style.css) is loaded lazily in
 * the browser only, so server rendering and the initial admin bundle stay
 * fast. While the chunk loads, a skeleton placeholder keeps the layout
 * steady.
 */
import dynamic from "next/dynamic";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

const MDXEditorInner = dynamic(() => import("@/components/admin/mdx-editor"), {
  ssr: false,
  loading: () => (
    <div className="flex h-48 items-center justify-center gap-2 rounded-lg border border-dashed border-border bg-muted/30 text-sm text-muted-foreground">
      <Loader2 className="size-4 animate-spin" aria-hidden />
      এডিটর লোড হচ্ছে…
    </div>
  ),
});

export function RichTextEditor({
  id,
  initialMarkdown,
  onChange,
  className,
}: {
  id: string;
  initialMarkdown: string;
  onChange: (markdown: string) => void;
  className?: string;
}) {
  return (
    <div
      id={id}
      className={cn("fabss-mdx-shell overflow-hidden rounded-lg border border-input bg-background", className)}
    >
      <MDXEditorInner initialMarkdown={initialMarkdown} onChange={onChange} />
    </div>
  );
}
