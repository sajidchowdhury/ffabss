import Link from "next/link";
import { Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";

export const metadata = {
  title: "হিসাবরক্ষণ | প্রশাসক প্যানেল",
  robots: { index: false, follow: false },
};

/** Landing page for the accounting module; section pages are added in later phases. */
export default function AccountsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">হিসাবরক্ষণ</h1>
        <p className="mt-1 text-sm text-muted-foreground">আয়-ব্যয়ের খাত, এন্ট্রি ও প্রতিবেদন — সব এক জায়গায়।</p>
      </div>

      <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed px-6 py-16 text-center">
        <span className="flex size-14 items-center justify-center rounded-full bg-primary/10">
          <Wallet className="size-7 text-primary" aria-hidden />
        </span>
        <h2 className="text-lg font-semibold">মডিউল তৈরি চলছে</h2>
        <p className="max-w-md text-sm text-muted-foreground">
          খাত ব্যবস্থাপনা, আয়/ব্যয় এন্ট্রি ও তারিখভিত্তিক প্রতিবেদন ধাপে ধাপে যুক্ত হবে। খাত ব্যবস্থাপনা এখন চালু আছে।
        </p>
        <div className="mt-2 flex flex-wrap justify-center gap-2">
          <Button asChild>
            <Link href="/admin/accounts/heads">খাত ব্যবস্থাপনা</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/admin">ড্যাশবোর্ডে ফিরে যান</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
