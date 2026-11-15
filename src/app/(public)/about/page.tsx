import type { Metadata } from "next";
import { Construction } from "lucide-react";
import { EmptyState } from "@/components/site/empty-state";
import { PageHero } from "@/components/site/page-hero";
import { SITE_DESCRIPTION } from "@/lib/site-defaults";

export const metadata: Metadata = {
  title: "আমাদের সম্পর্কে",
  description: SITE_DESCRIPTION,
};

export default function AboutPage() {
  return (
    <>
      <PageHero
        title="আমাদের সম্পর্কে"
        subtitle="সমিতির পরিচিতি, ইতিহাস, লক্ষ্য ও উদ্দেশ্য, কার্যক্রম এবং গঠনতন্ত্র"
      />
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <EmptyState
          icon={Construction}
          title="বিভাগটি নির্মাণাধীন"
          description="এই বিভাগের বিস্তারিত তথ্য প্রশাসক প্যানেল থেকে যুক্ত করা হলে এখানে প্রকাশ পাবে।"
        />
      </div>
    </>
  );
}
