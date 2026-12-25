"use client";

import { Button } from "@/components/ui/button";
import { Printer } from "lucide-react";

/** Browser print for the standalone A4 statement. */
export function PrintReportButton() {
  return (
    <Button type="button" onClick={() => window.print()} className="bg-primary text-primary-foreground hover:bg-primary/90">
      <Printer className="size-4" aria-hidden /> প্রিন্ট করুন
    </Button>
  );
}
