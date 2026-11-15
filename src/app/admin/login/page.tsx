"use client";

/**
 * /admin/login — Bengali admin login (S2 foundation; S3 adds polish + role
 * redirect handling). Calls POST /api/admin/login and redirects to ?next=.
 */
import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2, LogIn, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "/admin";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "লগইন সম্ভব হয়নি — আবার চেষ্টা করুন।");
        setLoading(false);
        return;
      }
      router.replace(nextPath.startsWith("/admin") ? nextPath : "/admin");
      router.refresh();
    } catch {
      setError("সার্ভারে সমস্যা হয়েছে — পরে আবার চেষ্টা করুন।");
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5" aria-label="প্রশাসক লগইন ফরম">
      {error && (
        <Alert variant="destructive" role="alert">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <div className="space-y-2">
        <Label htmlFor="email">ইমেইল</Label>
        <Input
          id="email"
          type="email"
          dir="ltr"
          autoComplete="email"
          required
          placeholder="admin@fabss.org.bd"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="h-11 bg-white"
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="password">পাসওয়ার্ড</Label>
        <Input
          id="password"
          type="password"
          dir="ltr"
          autoComplete="current-password"
          required
          placeholder="••••••••"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="h-11 bg-white"
        />
      </div>

      <Button
        type="submit"
        disabled={loading}
        className="w-full h-12 text-base bg-primary hover:bg-primary/90 text-primary-foreground rounded-xl"
      >
        {loading ? (
          <>
            <Loader2 className="size-5 animate-spin" aria-hidden />
            যাচাই করা হচ্ছে…
          </>
        ) : (
          <>
            <LogIn className="size-5" aria-hidden />
            লগইন করুন
          </>
        )}
      </Button>
    </form>
  );
}

export default function AdminLoginPage() {
  return (
    <main className="min-h-screen flex items-center justify-center bg-primary px-4 py-10">
      <div className="w-full max-w-md">
        <div className="rounded-2xl bg-background border border-border/60 shadow-xl p-6 sm:p-8">
          <div className="flex flex-col items-center text-center mb-7 gap-3">
            <div className="flex size-14 items-center justify-center rounded-full bg-primary/10 border border-primary/20">
              <ShieldCheck className="size-7 text-primary" aria-hidden />
            </div>
            <h1 className="font-heading text-2xl font-bold text-foreground">প্রশাসক প্যানেল</h1>
            <p className="text-sm text-muted-foreground">ফল আড়তদার ব্যবসায়ী সমবায় সমিতি — ব্যবস্থাপনা সিস্টেম</p>
          </div>

          <Suspense fallback={<div className="h-64 animate-pulse rounded-xl bg-muted/40" aria-hidden />}>
            <LoginForm />
          </Suspense>
        </div>

        <p className="mt-6 text-center text-xs text-primary-foreground/70">
          অনুমোদিত কর্মীরা শুধুমাত্র প্রবেশ করতে পারবেন। সমস্যা হলে প্রধান প্রশাসকের সঙ্গে যোগাযোগ করুন।
        </p>
      </div>
    </main>
  );
}
