"use client";

/**
 * Shared image-picker field (upload → /api/admin/upload → URL) used by the
 * settings forms and homepage section editors. Shows a live preview, an
 * upload button and a remove action.
 */
import { useRef } from "react";
import Image from "next/image";
import { ImagePlus, Loader2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function ImageField({
  id,
  value,
  busy,
  invalid,
  onPick,
  onClear,
}: {
  id: string;
  value: string;
  busy: boolean;
  invalid: boolean;
  onPick: (file: File) => void;
  onClear: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <div className="flex items-start gap-4 rounded-lg border border-border bg-muted/30 p-3">
      <span className="relative size-20 shrink-0 overflow-hidden rounded-lg border border-border bg-white">
        {value ? (
          <Image
            src={value}
            alt="নির্বাচিত ছবি"
            fill
            sizes="80px"
            className="object-contain"
            unoptimized={value.startsWith("/uploads/")}
          />
        ) : (
          <span className="flex h-full items-center justify-center text-muted-foreground/40">
            <ImagePlus className="size-6" aria-hidden />
          </span>
        )}
      </span>
      <div className="min-w-0 flex-1 space-y-2">
        <input
          ref={inputRef}
          id={id}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          aria-label="ছবি আপলোড করুন"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onPick(file);
            e.target.value = "";
          }}
        />
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => inputRef.current?.click()} disabled={busy}>
            {busy ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <ImagePlus className="size-3.5" aria-hidden />}
            {busy ? "আপলোড হচ্ছে…" : "আপলোড করুন"}
          </Button>
          {value && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-destructive hover:bg-destructive/10 hover:text-destructive"
              onClick={onClear}
            >
              <Trash2 className="size-3.5" aria-hidden /> সরান
            </Button>
          )}
        </div>
        <p className={cn("truncate text-xs text-muted-foreground", invalid && "text-destructive")}>
          {value || "সর্বোচ্চ ২ মেগাবাইট — JPG, PNG বা WebP"}
        </p>
      </div>
    </div>
  );
}
