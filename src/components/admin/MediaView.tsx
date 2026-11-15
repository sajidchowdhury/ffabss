"use client";

/**
 * /admin/media — §S4 grid gallery: upload (multiple), copy URL, delete with
 * confirmation + "used-by" safety note. Every admin role has access (§5.2).
 */
import { useRef, useState } from "react";
import Image from "next/image";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, FileText, ImageIcon, Loader2, Trash2, Upload } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { formatBnBytes, formatBnDate } from "@/lib/bangla";
import { cn } from "@/lib/utils";

type MediaItem = {
  id: number;
  filename: string;
  originalName: string;
  mimeType: string;
  size: number;
  folder: string;
  url: string;
  createdAt: string;
  usedIn: string[];
};

export function MediaView() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const inputRef = useRef<HTMLInputElement>(null);
  const [confirmDelete, setConfirmDelete] = useState<MediaItem | null>(null);

  const { data, isLoading } = useQuery<{ media: MediaItem[] }>({
    queryKey: ["admin-media"],
    queryFn: async () => {
      const res = await fetch("/api/admin/media");
      if (!res.ok) throw new Error("মিডিয়া তালিকা আনা যায়নি");
      return res.json();
    },
  });

  const items = data?.media ?? [];

  function invalidate() {
    queryClient.invalidateQueries({ queryKey: ["admin-media"] });
  }

  const uploadMutation = useMutation({
    mutationFn: async (files: File[]) => {
      const errors: string[] = [];
      let uploaded = 0;
      for (const file of files) {
        const form = new FormData();
        form.append("file", file);
        form.append("folder", "media");
        const res = await fetch("/api/admin/upload", { method: "POST", body: form });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) errors.push(`${file.name}: ${json.error ?? "ব্যর্থ"}`);
        else uploaded += 1;
      }
      if (uploaded === 0 && errors.length > 0) throw new Error(errors[0]);
      return { uploaded, errors };
    },
    onSuccess: ({ uploaded, errors }) => {
      invalidate();
      toast({
        title: `${uploaded}টি ফাইল আপলোড হয়েছে`,
        description: errors.length > 0 ? errors[0] : "মিডিয়া লাইব্রেরিতে যোগ হয়েছে।",
        variant: errors.length > 0 ? "destructive" : undefined,
      });
    },
    onError: (e: Error) => toast({ title: e.message, variant: "destructive" }),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await fetch(`/api/admin/media/${id}`, { method: "DELETE" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error ?? "মুছে ফেলা যায়নি।");
      return json;
    },
    onSuccess: () => {
      invalidate();
      setConfirmDelete(null);
      toast({ title: "ফাইল মুছে ফেলা হয়েছে", description: "মিডিয়া লাইব্রেরি থেকে সরানো হয়েছে।" });
    },
    onError: (e: Error) => toast({ title: e.message, variant: "destructive" }),
  });

  async function copyUrl(item: MediaItem) {
    const absolute = `${window.location.origin}${item.url}`;
    try {
      await navigator.clipboard.writeText(absolute);
      toast({ title: "লিংক কপি হয়েছে", description: "যেকোনো জায়গায় পেস্ট করে ব্যবহার করুন।" });
    } catch {
      toast({ title: "কপি করা যায়নি — লিংক:", description: absolute, variant: "destructive" });
    }
  }

  function pickFiles(list: FileList | null) {
    const files = Array.from(list ?? []);
    if (files.length === 0) return;
    uploadMutation.mutate(files);
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <h1 className="font-heading text-2xl font-bold text-foreground sm:text-3xl">মিডিয়া লাইব্রেরি</h1>
          <p className="text-sm text-muted-foreground">
            সাইটে ব্যবহৃত ছবি ও ফাইলের সংগ্রহ — আপলোড করুন, লিংক কপি করুন, অপ্রয়োজনীয় মুছে ফেলুন।
          </p>
        </div>
        <input
          ref={inputRef}
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp,application/pdf"
          className="sr-only"
          aria-label="ফাইল নির্বাচন করুন"
          onChange={(e) => {
            pickFiles(e.target.files);
            e.target.value = "";
          }}
        />
        <Button
          onClick={() => inputRef.current?.click()}
          disabled={uploadMutation.isPending}
          className="bg-primary hover:bg-primary/90 text-primary-foreground gap-2"
        >
          {uploadMutation.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Upload className="size-4" aria-hidden />}
          {uploadMutation.isPending ? "আপলোড হচ্ছে…" : "আপলোড করুন"}
        </Button>
      </header>

      {isLoading ? (
        <div className="flex min-h-[40vh] items-center justify-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="size-5 animate-spin" aria-hidden /> লোড হচ্ছে…
        </div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border bg-muted/30 px-6 py-16 text-center">
          <span className="flex size-14 items-center justify-center rounded-full bg-primary/10 text-primary">
            <ImageIcon className="size-7" aria-hidden />
          </span>
          <p className="font-medium text-foreground">মিডিয়া লাইব্রেরি এখন খালি</p>
          <p className="max-w-sm text-sm text-muted-foreground">
            উপরের &quot;আপলোড করুন&quot; বোতাম থেকে ছবি (JPG, PNG, WebP — সর্বোচ্চ ২ মেগাবাইট) বা PDF (সর্বোচ্চ ৫ মেগাবাইট) যোগ করুন।
          </p>
        </div>
      ) : (
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4" aria-label="মিডিয়া তালিকা">
          {items.map((item) => {
            const isImage = item.mimeType.startsWith("image/");
            return (
              <li key={item.id} className="group overflow-hidden rounded-xl border border-border bg-card shadow-sm">
                <div className="relative aspect-[4/3] bg-muted">
                  {isImage ? (
                    <Image
                      src={item.url}
                      alt={item.originalName}
                      fill
                      sizes="(max-width: 640px) 50vw, 25vw"
                      className="object-cover"
                      unoptimized={item.url.startsWith("/uploads/")}
                    />
                  ) : (
                    <span className="flex h-full items-center justify-center text-muted-foreground/50">
                      <FileText className="size-10" aria-hidden />
                    </span>
                  )}
                  {item.usedIn.length > 0 && (
                    <Badge
                      className="absolute left-2 top-2 border-transparent bg-gold text-[10px] text-[#241B02] hover:bg-gold"
                      title={`ব্যবহৃত: ${item.usedIn.join(", ")}`}
                    >
                      ব্যবহৃত
                    </Badge>
                  )}
                </div>
                <div className="space-y-2 p-3">
                  <div>
                    <p className="truncate text-sm font-medium text-foreground" title={item.originalName}>
                      {item.originalName}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {formatBnBytes(item.size)} · {formatBnDate(item.createdAt)}
                    </p>
                  </div>
                  {item.usedIn.length > 0 && (
                    <p className="truncate text-xs text-muted-foreground/80" title={item.usedIn.join(", ")}>
                      {item.usedIn.join(", ")}
                    </p>
                  )}
                  <div className="flex gap-1.5 pt-0.5">
                    <Button variant="outline" size="sm" className="h-8 flex-1 gap-1 text-xs" onClick={() => copyUrl(item)}>
                      <Copy className="size-3.5" aria-hidden /> লিংক
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-8 w-8 shrink-0 border-destructive/30 p-0 text-destructive hover:bg-destructive/10 hover:text-destructive"
                      aria-label={`${item.originalName} মুছে ফেলুন`}
                      title="মুছে ফেলুন"
                      onClick={() => setConfirmDelete(item)}
                    >
                      <Trash2 className="size-3.5" aria-hidden />
                    </Button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {/* Delete confirmation with used-by safety note */}
      <AlertDialog open={!!confirmDelete} onOpenChange={(open) => !open && setConfirmDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>ফাইল মুছে ফেলার নিশ্চিতকরণ</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-2 text-sm">
                <p>
                  <span className="font-medium text-foreground">&quot;{confirmDelete?.originalName}&quot;</span> স্থায়ীভাবে মুছে ফেলা হবে। এটি আর ফিরিয়ে আনা যাবে না।
                </p>
                <p className="rounded-lg border border-gold/40 bg-gold/10 px-3 py-2 text-[13px] text-[#5c4a12]">
                  সতর্কতা: ফাইলটি ওয়েবসাইটের অন্য কোথাও ব্যবহৃত থাকলে (সেটিংস, হোমপেজ, নোটিশ ইত্যাদি) মুছে ফেলার পর সেই ছবি/লিংক আর কাজ করবে না। নিশ্চিত হয়ে তবেই মুছুন।
                </p>
                {confirmDelete && confirmDelete.usedIn.length > 0 && (
                  <p className="rounded-lg bg-destructive/10 px-3 py-2 text-[13px] text-destructive">
                    এই ফাইল বর্তমানে ব্যবহৃত হচ্ছে: {confirmDelete.usedIn.join(", ")}
                  </p>
                )}
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>বাতিল</AlertDialogCancel>
            <AlertDialogAction
              className={cn("bg-destructive text-white hover:bg-destructive/90")}
              onClick={() => {
                if (confirmDelete) deleteMutation.mutate(confirmDelete.id);
              }}
            >
              <Trash2 className="size-4" aria-hidden /> মুছে ফেলুন
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
