"use client";

/**
 * AccountSettingsView — per-mode opening balances + shared opening date.
 * The report uses these values to compute opening and closing balances.
 */
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { toEnDigits } from "@/lib/bangla";
import { accountSettingsSchema } from "@/lib/validation";
import { Loader2, Save } from "lucide-react";

type SettingsResponse = {
  openingCash: string;
  openingBank: string;
  openingBkash: string;
  openingDate: string;
};

export function AccountSettingsView() {
  const { data, isLoading, isError } = useQuery<SettingsResponse>({
    queryKey: ["admin-account-settings"],
    queryFn: async () => {
      const res = await fetch("/api/admin/accounts/settings");
      if (!res.ok) throw new Error("সেটিংস আনা যায়নি");
      return (await res.json()) as SettingsResponse;
    },
  });

  if (isLoading) {
    return (
      <div className="flex min-h-[30vh] items-center justify-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="size-5 animate-spin" aria-hidden /> সেটিংস লোড হচ্ছে…
      </div>
    );
  }

  if (isError || !data) {
    return (
      <Alert variant="destructive">
        <AlertDescription>সেটিংস আনা যায়নি — পৃষ্ঠাটি রিফ্রেশ করে আবার চেষ্টা করুন।</AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="font-heading text-2xl font-bold text-foreground sm:text-3xl">হিসাব সেটিংস</h1>
        <p className="text-sm text-muted-foreground">
          প্রারম্ভিক ব্যালেন্স তিন মাধ্যমে আলাদা। প্রতিবেদনে এই ব্যালেন্স থেকে আয়-ব্যয় যোগ/বিয়োগ করে সমাপনী ব্যালেন্স হিসাব হবে।
        </p>
      </header>

      <AccountSettingsForm
        key={`${data.openingCash}|${data.openingBank}|${data.openingBkash}|${data.openingDate}`}
        initial={data}
      />
    </div>
  );
}

function AccountSettingsForm({ initial }: { initial: SettingsResponse }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [form, setForm] = useState({
    openingCash: initial.openingCash,
    openingBank: initial.openingBank,
    openingBkash: initial.openingBkash,
    openingDate: initial.openingDate,
  });
  const [formError, setFormError] = useState<string | null>(null);

  const saveMutation = useMutation({
    mutationFn: async (payload: unknown) => {
      const res = await fetch("/api/admin/accounts/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "সংরক্ষণ করা যায়নি।");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-account-settings"] });
      queryClient.invalidateQueries({ queryKey: ["admin-account-report"] });
      toast({ title: "হিসাব সেটিংস সংরক্ষিত হয়েছে" });
    },
    onError: (e: Error) => toast({ title: e.message, variant: "destructive" }),
  });

  function submit() {
    const payload = {
      openingCash: Number(toEnDigits(form.openingCash)),
      openingBank: Number(toEnDigits(form.openingBank)),
      openingBkash: Number(toEnDigits(form.openingBkash)),
      openingDate: form.openingDate,
    };
    const parsed = accountSettingsSchema.safeParse(payload);
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? "মান সঠিক নয়।");
      return;
    }
    setFormError(null);
    saveMutation.mutate(payload);
  }

  return (
    <div className="max-w-3xl space-y-6 rounded-xl border p-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-1.5">
          <Label htmlFor="opening-cash">নগদ প্রারম্ভিক ব্যালেন্স (৳)</Label>
          <Input
            id="opening-cash"
            inputMode="decimal"
            value={form.openingCash}
            onChange={(e) => setForm({ ...form, openingCash: e.target.value })}
            placeholder="যেমন: ৫০০০"
            className="bg-white"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="opening-bank">ব্যাংক প্রারম্ভিক ব্যালেন্স (৳)</Label>
          <Input
            id="opening-bank"
            inputMode="decimal"
            value={form.openingBank}
            onChange={(e) => setForm({ ...form, openingBank: e.target.value })}
            placeholder="যেমন: ২৫০০০"
            className="bg-white"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="opening-bkash">বিকাশ প্রারম্ভিক ব্যালেন্স (৳)</Label>
          <Input
            id="opening-bkash"
            inputMode="decimal"
            value={form.openingBkash}
            onChange={(e) => setForm({ ...form, openingBkash: e.target.value })}
            placeholder="যেমন: ১০০০"
            className="bg-white"
          />
        </div>
      </div>

      <div className="max-w-xs space-y-1.5">
        <Label htmlFor="opening-date">হিসাব শুরুর তারিখ (ঐচ্ছিক)</Label>
        <Input
          id="opening-date"
          type="date"
          value={form.openingDate}
          onChange={(e) => setForm({ ...form, openingDate: e.target.value })}
          className="bg-white"
        />
      </div>

      <div className="rounded-lg bg-muted/40 p-4 text-sm text-muted-foreground">
        <p>
          প্রারম্ভিক ব্যালেন্স ঋণাত্মক হতে পারে (ওভারড্রাফট)। শুরুর তারিখ দিলে সেই তারিখের আগের এন্ট্রি প্রতিবেদনে গণনা করা হবে না।
        </p>
      </div>

      {formError && <p className="text-sm font-medium text-destructive">{formError}</p>}

      <Button onClick={submit} disabled={saveMutation.isPending} className="bg-primary text-primary-foreground hover:bg-primary/90">
        <Save className="size-4" aria-hidden /> {saveMutation.isPending ? "সংরক্ষণ হচ্ছে…" : "সংরক্ষণ করুন"}
      </Button>
    </div>
  );
}
