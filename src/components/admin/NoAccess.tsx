import { ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import Link from "next/link";

/** Bengali "no permission" page — shown when a role opens a disallowed admin page. */
export function NoAccess({ capabilityLabel }: { capabilityLabel?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-4 rounded-xl border border-destructive/25 bg-destructive/5 px-6 py-14 text-center">
      <span className="flex size-14 items-center justify-center rounded-full bg-destructive/10">
        <ShieldAlert className="size-7 text-destructive" aria-hidden />
      </span>
      <div className="space-y-1.5">
        <h2 className="text-lg font-semibold text-foreground">অনুমতি নেই</h2>
        <p className="max-w-md text-sm text-muted-foreground">
          {capabilityLabel
            ? `এই পৃষ্ঠা (${capabilityLabel}) দেখার অনুমতি আপনার ভূমিকায় নেই। প্রয়োজনে প্রধান প্রশাসকের সঙ্গে যোগাযোগ করুন।`
            : "এই পৃষ্ঠা দেখার অনুমতি আপনার ভূমিকায় নেই। প্রয়োজনে প্রধান প্রশাসকের সঙ্গে যোগাযোগ করুন।"}
        </p>
      </div>
      <Button asChild variant="outline" className="mt-1">
        <Link href="/admin">ড্যাশবোর্ডে ফিরে যান</Link>
      </Button>
    </div>
  );
}
