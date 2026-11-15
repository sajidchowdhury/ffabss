import { cn } from "@/lib/utils";

type SectionHeadingProps = {
  eyebrow?: string;
  title: string;
  description?: string;
  align?: "center" | "left";
  className?: string;
};

/**
 * Consistent section title with a warm gold ornament — the visual signature
 * of the FABSS design system.
 */
export function SectionHeading({
  eyebrow,
  title,
  description,
  align = "center",
  className,
}: SectionHeadingProps) {
  const centered = align === "center";

  return (
    <div className={cn(centered ? "text-center" : "text-left", className)}>
      {eyebrow && (
        <p className="text-base font-semibold tracking-wide text-gold">
          {eyebrow}
        </p>
      )}
      <h2
        className={cn(
          "mt-1 font-heading text-2xl font-bold leading-snug md:text-3xl md:leading-snug",
          centered ? "md:mt-2" : "md:mt-1"
        )}
      >
        {title}
      </h2>

      {centered ? (
        <div
          className="mt-4 flex items-center justify-center gap-2"
          aria-hidden="true"
        >
          <span className="h-px w-10 bg-gold/60" />
          <span className="h-1.5 w-1.5 rotate-45 bg-gold" />
          <span className="h-px w-10 bg-gold/60" />
        </div>
      ) : (
        <span
          className="mt-3 block h-1 w-14 rounded-full bg-gold"
          aria-hidden="true"
        />
      )}

      {description && (
        <p
          className={cn(
            "mt-4 leading-relaxed text-muted-foreground",
            centered ? "mx-auto max-w-2xl" : "max-w-2xl"
          )}
        >
          {description}
        </p>
      )}
    </div>
  );
}
