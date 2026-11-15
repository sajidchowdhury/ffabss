import { Megaphone } from "lucide-react";
import { EmptyState } from "@/components/site/empty-state";
import { PageHero } from "@/components/site/page-hero";

/**
 * Dignified fallback for unknown, draft, archived or scheduled-not-yet
 * notices — all of them are equally invisible publicly (§S11 acceptance).
 */
export default function NoticeNotFound() {
  return (
    <>
      <PageHero title="নোটিশ বোর্ড" subtitle="সমিতির বিজ্ঞপ্তি, ঘোষণা ও নির্দেশনাবলি" />
      <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6 lg:px-8">
        <EmptyState
          icon={Megaphone}
          title="নোটিশটি পাওয়া যায়নি"
          description="অনুসন্ধিত নোটিশটি বর্তমানে প্রকাশিত নয় অথবা লিংকটি সঠিক নয় — নোটিশ বোর্ড থেকে সব বিজ্ঞপ্তি দেখতে পারেন।"
        />
      </div>
    </>
  );
}
