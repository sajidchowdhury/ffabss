import { UserX } from "lucide-react";
import { EmptyState } from "@/components/site/empty-state";
import { PageHero } from "@/components/site/page-hero";
import { Button } from "@/components/ui/button";
import Link from "next/link";

/**
 * Dignified fallback for unknown or inactive member codes — inactive members
 * are hidden publicly (§S10), so they land here with the same respectful
 * message as an unknown code.
 */
export default function MemberNotFound() {
  return (
    <>
      <PageHero
        title="সদস্য প্রোফাইল"
        subtitle="সমিতির সম্মানিত সদস্যের পরিচিতি ও ব্যবসাসংক্রান্ত তথ্য"
      />
      <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6 lg:px-8">
        <EmptyState
          icon={UserX}
          title="সদস্যের তথ্য পাওয়া যায়নি"
          description="অনুসন্ধিত সদস্য প্রোফাইলটি বর্তমানে পাওয়া যাচ্ছে না — সদস্য তালিকা থেকে অন্য সদস্যের তথ্য দেখতে পারেন।"
          action={
            <Button
              asChild
              variant="outline"
              className="min-h-11 border-primary/40 font-semibold text-primary hover:bg-primary hover:text-primary-foreground"
            >
              <Link href="/members">সকল সদস্য</Link>
            </Button>
          }
        />
      </div>
    </>
  );
}
