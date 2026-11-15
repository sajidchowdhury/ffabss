import { cn } from "@/lib/utils";

type PageHeroProps = {
  title: string;
  subtitle?: string;
  className?: string;
};

/** Inner-page title band: deep green with a gold accent and soft glow. */
export function PageHero({ title, subtitle, className }: PageHeroProps) {
  return (
    <section
      className={cn("relative overflow-hidden bg-primary text-primary-foreground", className)}
    >
      <div
        className="absolute inset-0 bg-gradient-to-b from-primary via-primary to-[#153726]"
        aria-hidden="true"
      />
      <div
        className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-gold/10 blur-3xl"
        aria-hidden="true"
      />
      <div className="relative mx-auto max-w-7xl px-4 py-12 sm:px-6 md:py-16 lg:px-8">
        <h1 className="font-heading text-3xl font-bold leading-snug md:text-4xl md:leading-snug">
          {title}
        </h1>
        <span
          className="mt-4 block h-1 w-16 rounded-full bg-gold"
          aria-hidden="true"
        />
        {subtitle && (
          <p className="mt-4 max-w-2xl text-lg leading-relaxed text-primary-foreground/85">
            {subtitle}
          </p>
        )}
      </div>
    </section>
  );
}
