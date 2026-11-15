"use client";

/**
 * MemberImportExportView — §S9 import/export workbench.
 * Export: current filter (category/status/featured) → CSV or XLSX download.
 * Import: template download → file upload → automatic + manual column
 * mapping → dry-run validation report (row-level Bengali errors) → commit.
 * Import creates members only; codes are server-generated.
 */
import { useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { toBn } from "@/lib/bangla";
import { IMPORT_FIELD_KEYS, IMPORT_FIELD_LABELS_BN, IMPORT_REQUIRED_FIELDS, type ImportFieldKey } from "@/lib/members";
import { AlertTriangle, CheckCircle2, Download, FileSpreadsheet, FileUp, Loader2, UploadCloud } from "lucide-react";

type CategoryRow = { id: number; nameBn: string; sortOrder: number; memberCount: number };

type ParseResult = {
  headers: string[];
  rows: Record<string, string>[];
  mapping: Partial<Record<ImportFieldKey, number>>;
};

type ImportReport = {
  totalRows: number;
  validCount: number;
  errorCount: number;
  errors: { row: number; field: string; message: string }[];
};

export function MemberImportExportView() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);

  // ── Export filter ────────────────────────────────────────────────────────
  const { data: categoriesData } = useQuery<{ categories: CategoryRow[] }>({
    queryKey: ["admin-member-categories"],
    queryFn: async () => {
      const res = await fetch("/api/admin/member-categories");
      if (!res.ok) throw new Error("ক্যাটাগরি আনা যায়নি");
      return (await res.json()) as { categories: CategoryRow[] };
    },
  });
  const categories = categoriesData?.categories ?? [];

  const [exportCategoryId, setExportCategoryId] = useState("all");
  const [exportStatus, setExportStatus] = useState("all");
  const [exportFeatured, setExportFeatured] = useState("all");

  const exportQuery = useMemo(() => {
    const params = new URLSearchParams();
    if (exportCategoryId !== "all") params.set("categoryId", exportCategoryId);
    if (exportStatus !== "all") params.set("status", exportStatus);
    if (exportFeatured !== "all") params.set("featured", exportFeatured);
    return params;
  }, [exportCategoryId, exportStatus, exportFeatured]);

  // ── Import state machine ─────────────────────────────────────────────────
  const [parsing, setParsing] = useState(false);
  const [parsed, setParsed] = useState<ParseResult | null>(null);
  const [mapping, setMapping] = useState<Partial<Record<ImportFieldKey, number>>>({});
  const [mappingError, setMappingError] = useState<string | null>(null);
  const [validating, setValidating] = useState(false);
  const [report, setReport] = useState<ImportReport | null>(null);
  const [committing, setCommitting] = useState(false);
  const [createdCount, setCreatedCount] = useState<number | null>(null);

  async function uploadFile(file: File) {
    setParsing(true);
    setParsed(null);
    setReport(null);
    setMappingError(null);
    setCreatedCount(null);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/admin/members/import", { method: "POST", body: form });
      const json = (await res.json().catch(() => ({}))) as { ok?: boolean; headers?: string[]; rows?: Record<string, string>[]; mapping?: Partial<Record<ImportFieldKey, number>>; error?: string };
      if (!res.ok || !json.ok || !json.headers || !json.rows) throw new Error(json.error ?? "ফাইল পড়া যায়নি।");
      setParsed({ headers: json.headers, rows: json.rows, mapping: json.mapping ?? {} });
      setMapping(json.mapping ?? {});
    } catch (e) {
      toast({ title: (e as Error).message, variant: "destructive" });
    } finally {
      setParsing(false);
    }
  }

  async function runDryRun() {
    if (!parsed) return;
    setMappingError(null);
    setValidating(true);
    try {
      const res = await fetch("/api/admin/members/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ headers: parsed.headers, rows: parsed.rows, mapping, dryRun: true }),
      });
      const json = (await res.json().catch(() => ({}))) as { ok?: boolean; report?: ImportReport; error?: string };
      if (!res.ok || !json.report) throw new Error(json.error ?? "যাচাই চালানো যায়নি।");
      setReport(json.report);
    } catch (e) {
      setMappingError((e as Error).message);
      setReport(null);
    } finally {
      setValidating(false);
    }
  }

  async function commit() {
    if (!parsed) return;
    setMappingError(null);
    setCommitting(true);
    try {
      const res = await fetch("/api/admin/members/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ headers: parsed.headers, rows: parsed.rows, mapping, dryRun: false }),
      });
      const json = (await res.json().catch(() => ({}))) as { ok?: boolean; created?: number; error?: string };
      if (!res.ok || !json.ok) throw new Error(json.error ?? "আমদানি সম্পন্ন করা যায়নি।");
      setCreatedCount(json.created ?? 0);
      setParsed(null);
      setReport(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      queryClient.invalidateQueries({ queryKey: ["admin-members"] });
      queryClient.invalidateQueries({ queryKey: ["admin-member-categories"] });
      toast({
        title: `${toBn(json.created ?? 0)} জন সদস্য আমদানি হয়েছে`,
        description: "সদস্য কোডগুলো স্বয়ংক্রিয়ভাবে তৈরি হয়েছে।",
      });
    } catch (e) {
      toast({ title: (e as Error).message, variant: "destructive" });
    } finally {
      setCommitting(false);
    }
  }

  function downloadTemplate(format: "csv" | "xlsx") {
    window.location.href = `/api/admin/members/import-template?format=${format}`;
  }

  function downloadExport(format: "csv" | "xlsx") {
    window.location.href = `/api/admin/members/export?${exportQuery.toString()}&format=${format}`;
  }

  const missingRequired = IMPORT_REQUIRED_FIELDS.filter((f) => mapping[f] === undefined);

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="font-heading text-2xl font-bold text-foreground sm:text-3xl">ইমপোর্ট / এক্সপোর্ট</h1>
        <p className="text-sm text-muted-foreground">
          CSV অথবা Excel ফাইল থেকে একসাথে অনেক সদস্য যোগ করুন, অথবা বর্তমান তালিকা ডাউনলোড করুন। সদস্য কোড সবসময় স্বয়ংক্রিয়ভাবে তৈরি হয়।
        </p>
      </header>

      {/* Export card */}
      <section className="rounded-xl border border-border bg-card p-6">
        <div className="flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary" aria-hidden>
            <Download className="size-5" />
          </span>
          <div>
            <h2 className="font-heading text-lg font-bold text-foreground">এক্সপোর্ট</h2>
            <p className="text-sm text-muted-foreground">নিচের ফিল্টার মিলিয়ে তালিকা ডাউনলোড করুন — এক্সপোর্ট করা ফাইল আবার ইমপোর্টেও ব্যবহার করা যায়।</p>
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="export-category">ক্যাটাগরি</Label>
            <Select value={exportCategoryId} onValueChange={setExportCategoryId}>
              <SelectTrigger id="export-category" className="w-full bg-white" aria-label="ক্যাটাগরি ফিল্টার">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="max-h-72">
                <SelectItem value="all">সব ক্যাটাগরি</SelectItem>
                {categories.map((cat) => (
                  <SelectItem key={cat.id} value={String(cat.id)}>
                    {cat.nameBn}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="export-status">অবস্থা</Label>
            <Select value={exportStatus} onValueChange={setExportStatus}>
              <SelectTrigger id="export-status" className="w-full bg-white" aria-label="অবস্থা ফিল্টার">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">সব অবস্থা</SelectItem>
                <SelectItem value="ACTIVE">সক্রিয়</SelectItem>
                <SelectItem value="INACTIVE">নিষ্ক্রিয়</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="export-featured">উল্লেখযোগ্য</Label>
            <Select value={exportFeatured} onValueChange={setExportFeatured}>
              <SelectTrigger id="export-featured" className="w-full bg-white" aria-label="উল্লেখযোগ্য ফিল্টার">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">সব সদস্য</SelectItem>
                <SelectItem value="true">শুধু উল্লেখযোগ্য</SelectItem>
                <SelectItem value="false">শুধু সাধারণ</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <Button onClick={() => downloadExport("csv")} variant="outline" className="border-primary/40 text-primary hover:bg-primary hover:text-primary-foreground">
            <FileSpreadsheet className="size-4" aria-hidden /> CSV ডাউনলোড
          </Button>
          <Button onClick={() => downloadExport("xlsx")} variant="outline" className="border-primary/40 text-primary hover:bg-primary hover:text-primary-foreground">
            <FileSpreadsheet className="size-4" aria-hidden /> Excel (XLSX) ডাউনলোড
          </Button>
        </div>
      </section>

      {/* Import card */}
      <section className="rounded-xl border border-border bg-card p-6">
        <div className="flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-lg bg-gold/15 text-gold" aria-hidden>
            <UploadCloud className="size-5" />
          </span>
          <div>
            <h2 className="font-heading text-lg font-bold text-foreground">ইমপোর্ট</h2>
            <p className="text-sm text-muted-foreground">
              ধাপ ১: টেমপ্লেট ডাউনলোড → ধাপ ২: ফাইল আপলোড → ধাপ ৩: কলাম ম্যাপিং যাচাই → ধাপ ৪: ড্রাই-রান রিপোর্ট → ধাপ ৫: আমদানি সম্পন্ন।
            </p>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Button onClick={() => downloadTemplate("csv")} variant="outline" size="sm">
            <Download className="size-3.5" aria-hidden /> CSV টেমপ্লেট
          </Button>
          <Button onClick={() => downloadTemplate("xlsx")} variant="outline" size="sm">
            <Download className="size-3.5" aria-hidden /> Excel টেমপ্লেট
          </Button>
        </div>

        <div className="mt-5 rounded-lg border border-dashed border-border bg-muted/30 p-4">
          <Label htmlFor="import-file" className="text-foreground">
            ফাইল নির্বাচন করুন (.csv / .xlsx — সর্বোচ্চ ২ মেগাবাইট, ৫০০ সারি)
          </Label>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <Input
              ref={fileInputRef}
              id="import-file"
              type="file"
              accept=".csv,.xlsx,.xls"
              className="max-w-sm cursor-pointer bg-white"
              disabled={parsing}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) uploadFile(file);
                e.target.value = "";
              }}
            />
            {parsing && (
              <span className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="size-4 animate-spin" aria-hidden /> ফাইল পড়া হচ্ছে…
              </span>
            )}
          </div>
        </div>

        {parsed && (
          <div className="mt-6 space-y-5">
            <div>
              <h3 className="font-heading text-base font-bold text-foreground">কলাম ম্যাপিং</h3>
              <p className="text-sm text-muted-foreground">
                ফাইলে {toBn(parsed.rows.length)} সারি পাওয়া গেছে। প্রতিটি তথ্যের জন্য ফাইলের কোন কলাম ব্যবহার হবে তা নির্বাচন করুন — টেমপ্লেট ব্যবহার করলে
                ম্যাপিং স্বয়ংক্রিয়ভাবে ঠিক হয়ে যায়।
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {IMPORT_FIELD_KEYS.map((field) => (
                <div key={field} className="space-y-1.5">
                  <Label htmlFor={`map-${field}`}>
                    {IMPORT_FIELD_LABELS_BN[field]}
                    {IMPORT_REQUIRED_FIELDS.includes(field) && <span className="ml-1 text-destructive">*</span>}
                  </Label>
                  <Select
                    value={mapping[field] === undefined ? "none" : String(mapping[field])}
                    onValueChange={(v) => {
                      setMapping((prev) => {
                        const next = { ...prev };
                        if (v === "none") delete next[field];
                        else next[field] = Number(v);
                        return next;
                      });
                      setReport(null);
                    }}
                  >
                    <SelectTrigger id={`map-${field}`} className="w-full bg-white" aria-label={`${IMPORT_FIELD_LABELS_BN[field]} কলাম ম্যাপ করুন`}>
                      <SelectValue placeholder="— নেই —" />
                    </SelectTrigger>
                    <SelectContent className="max-h-64">
                      <SelectItem value="none">— নেই —</SelectItem>
                      {parsed.headers.map((header, idx) => (
                        <SelectItem key={idx} value={String(idx)}>
                          {header}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              ))}
            </div>

            {missingRequired.length > 0 && (
              <Alert className="border-gold/40 bg-gold/10">
                <AlertTriangle className="size-4 text-gold" aria-hidden />
                <AlertDescription className="text-foreground">
                  আবশ্যিক কলাম ম্যাপ করা হয়নি: {missingRequired.map((f) => IMPORT_FIELD_LABELS_BN[f]).join(", ")}
                </AlertDescription>
              </Alert>
            )}

            <div className="rounded-lg border border-border">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-xs">
                  <thead>
                    <tr className="border-b border-border bg-muted/40 text-left text-muted-foreground">
                      {parsed.headers.slice(0, 6).map((header, idx) => (
                        <th key={idx} className="whitespace-nowrap px-3 py-2 font-semibold">
                          {header}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {parsed.rows.slice(0, 3).map((row, idx) => (
                      <tr key={idx} className="border-b border-border/60 last:border-0">
                        {parsed.headers.slice(0, 6).map((header, colIdx) => (
                          <td key={colIdx} className="max-w-[180px] truncate px-3 py-2">
                            {row[header] || "—"}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {parsed.rows.length > 3 && (
                <p className="border-t border-border bg-muted/20 px-3 py-2 text-xs text-muted-foreground">
                  প্রথম {toBn(3)} সারি প্রিভিউ — মোট {toBn(parsed.rows.length)} সারি।
                </p>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                onClick={runDryRun}
                disabled={validating || missingRequired.length > 0}
                className="bg-primary text-primary-foreground hover:bg-primary/90"
              >
                {validating && <Loader2 className="size-4 animate-spin" aria-hidden />} যাচাই চালান (ড্রাই-রান)
              </Button>
              <Button variant="ghost" onClick={() => { setParsed(null); setReport(null); setMapping({}); }}>
                বাতিল করুন
              </Button>
            </div>

            {mappingError && <Alert variant="destructive"><AlertDescription>{mappingError}</AlertDescription></Alert>}

            {report && (
              <div className="space-y-4 rounded-lg border border-border bg-muted/20 p-4">
                <h3 className="font-heading text-base font-bold text-foreground">যাচাই রিপোর্ট</h3>
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="rounded-lg border border-border bg-card p-3">
                    <p className="text-xs text-muted-foreground">মোট সারি</p>
                    <p className="font-heading text-xl font-bold text-foreground">{toBn(report.totalRows)}</p>
                  </div>
                  <div className="rounded-lg border border-primary/30 bg-card p-3">
                    <p className="text-xs text-muted-foreground">বৈধ সারি</p>
                    <p className="flex items-center gap-1.5 font-heading text-xl font-bold text-primary">
                      <CheckCircle2 className="size-4" aria-hidden /> {toBn(report.validCount)}
                    </p>
                  </div>
                  <div className="rounded-lg border border-destructive/30 bg-card p-3">
                    <p className="text-xs text-muted-foreground">ত্রুটি</p>
                    <p className="flex items-center gap-1.5 font-heading text-xl font-bold text-destructive">
                      <AlertTriangle className="size-4" aria-hidden /> {toBn(report.errorCount)}
                    </p>
                  </div>
                </div>

                {report.errors.length > 0 && (
                  <div className="max-h-64 overflow-y-auto rounded-lg border border-destructive/30 bg-card">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b border-border bg-destructive/10 text-left text-destructive">
                          <th className="px-3 py-2 font-semibold">সারি</th>
                          <th className="px-3 py-2 font-semibold">ঘর</th>
                          <th className="px-3 py-2 font-semibold">ত্রুটি</th>
                        </tr>
                      </thead>
                      <tbody>
                        {report.errors.map((error, idx) => (
                          <tr key={idx} className="border-b border-border/50 last:border-0">
                            <td className="whitespace-nowrap px-3 py-2 font-medium">
                              {error.row === 0 ? "ম্যাপিং" : `সারি ${toBn(error.row)}`}
                            </td>
                            <td className="px-3 py-2 text-muted-foreground">{IMPORT_FIELD_LABELS_BN[error.field as ImportFieldKey] ?? error.field}</td>
                            <td className="px-3 py-2 text-destructive">{error.message}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                <Button
                  onClick={commit}
                  disabled={committing || report.errorCount > 0 || report.validCount === 0}
                  className={cn("bg-primary text-primary-foreground hover:bg-primary/90")}
                >
                  {committing && <Loader2 className="size-4 animate-spin" aria-hidden />}
                  {report.errorCount > 0
                    ? "ত্রুটি ঠিক করার পরে আমদানি সম্ভব"
                    : `${toBn(report.validCount)} সদস্য আমদানি সম্পন্ন করুন`}
                </Button>
              </div>
            )}
          </div>
        )}

        {createdCount !== null && (
          <Alert className="mt-5 border-primary/40 bg-primary/10">
            <CheckCircle2 className="size-4 text-primary" aria-hidden />
            <AlertDescription className="text-foreground">
              সফলভাবে {toBn(createdCount)} জন সদস্য যোগ হয়েছে — সদস্য তালিকায় দেখুন।
            </AlertDescription>
          </Alert>
        )}
      </section>
    </div>
  );
}
