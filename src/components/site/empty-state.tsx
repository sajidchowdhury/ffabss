import type { ReactNode } from "react";
import { Inbox, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

type EmptyStateProps = {
  icon?: LucideIcon;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
};

/** Friendly Bengali empty state used across listings and sections. */
export function EmptyState({
  icon: Icon = Inbox,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card px-6 py-14 text-center shadow-sm",
        className
      )}
    >
      <span
        className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-gold/10 text-gold"
        aria-hidden="true"
      >
        <Icon className="h-7 w-7" />
      </span>
      <h3 className="font-heading text-xl font-semibold text-foreground">
        {title}
      </h3>
      {description && (
        <p className="mt-2 max-w-md text-[15px] leading-relaxed text-muted-foreground">
          {description}
        </p>
      )}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
