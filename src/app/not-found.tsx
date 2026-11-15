/**
 * Global 404 (§S13 task 5) — dignified Bengali fallback for any unknown
 * route. Rendered inside the root layout (outside the public chrome), so it
 * carries its own minimal branding with the FABSS color system.
 */
import Link from "next/link";
import { Compass, Home, Search } from "lucide-react";
import { NAV_ITEMS, SITE_NAME_BN_LINE1, SITE_NAME_BN_LINE2 } from "@/lib/site-defaults";

export const metadata = {
  title: "পৃষ্ঠা পাওয়া যায়নি",
  robots: { index: false, follow: false },
};

export default function GlobalNotFound() {
  return (
    <div className="flex min-h-screen flex-col bg-[#FAF7F0] text-foreground">
      <header className="border-b border-border/60 bg-primary px-4 py-4 sm:px-6 lg:px-8">
        <div className="mx-auto flex max-w-6xl items-center gap-3">
          <span className="flex size-11 items-center justify-center rounded-xl bg-gold font-heading text-lg font-bold text-[#241B02]">
            ফ
          </span>
          <div className="leading-tight text-white">
            <p className="font-heading text-base font-bold">{SITE_NAME_BN_LINE1}</p>
            <p className="font-heading text-base font-bold">{SITE_NAME_BN_LINE2}</p>
          </div>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-16 sm:px-6">
        <div className="w-full max-w-2xl text-center">
          <span className="mx-auto flex size-16 items-center justify-center rounded-full bg-gold/15 text-gold">
            <Compass className="size-8" aria-hidden />
          </span>

          <p className="mt-6 font-heading text-6xl font-extrabold tracking-wide text-primary" aria-hidden>
            ৪০৪
          </p>
          <h1 className="mt-3 font-heading text-2xl font-bold text-foreground sm:text-3xl">
            পৃষ্ঠাটি খুঁজে পাওয়া যায়নি
          </h1>
          <p className="mt-3 text-base leading-relaxed text-muted-foreground">
            আপনি যে পৃষ্ঠাটি খুঁজছেন সেটি সরানো হয়েছে, নাম পরিবর্তন হয়েছে অথবা কখনোই ছিল না। নিচের লিংকগুলো থেকে প্রয়োজনীয় পৃষ্ঠায় যেতে পারেন।
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/"
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-2"
            >
              <Home className="size-4" aria-hidden />
              মূল পাতায় ফিরুন
            </Link>
            <Link
              href="/notices"
              className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-primary/40 bg-white px-6 py-3 text-sm font-semibold text-primary transition-colors hover:bg-primary hover:text-primary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-2"
            >
              <Search className="size-4" aria-hidden />
              নোটিশ বোর্ড দেখুন
            </Link>
          </div>

          <nav aria-label="প্রধান মেনু" className="mt-10 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-sm text-muted-foreground">
            {NAV_ITEMS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="rounded-lg px-2 py-1 transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>
      </main>

      <footer className="mt-auto border-t border-border/60 bg-white px-4 py-4 text-center text-sm text-muted-foreground sm:px-6">
        {SITE_NAME_BN_LINE1} {SITE_NAME_BN_LINE2} — ঐক্য, সম্মান ও সহযোগিতায় এগিয়ে যাই
      </footer>
    </div>
  );
}
