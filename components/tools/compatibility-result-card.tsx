import {
  Ban,
  CalendarDays,
  CircleCheck,
  CloudSun,
  Link2,
  ShieldAlert,
  SunMoon,
  type LucideIcon,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import type { CompatibilityToolCopy } from "@/lib/tools/compatibility/copy";
import type { CompatibilityLevel, CompatibilityResult } from "@/lib/tools/compatibility/engine";
import { cn } from "@/lib/utils";

const LEVEL_STYLE: Record<CompatibilityLevel, { icon: LucideIcon; card: string; badge: string }> = {
  ok: {
    icon: CircleCheck,
    card: "border-emerald-300/70 dark:border-emerald-400/30",
    badge: "bg-emerald-100 text-emerald-900 dark:bg-emerald-400/15 dark:text-emerald-200",
  },
  split: {
    icon: SunMoon,
    card: "border-sky-300/70 dark:border-sky-400/30",
    badge: "bg-sky-100 text-sky-900 dark:bg-sky-400/15 dark:text-sky-200",
  },
  alternate: {
    icon: CalendarDays,
    card: "border-amber-300/80 dark:border-amber-400/30",
    badge: "bg-amber-100 text-amber-900 dark:bg-amber-400/15 dark:text-amber-200",
  },
  avoid: {
    icon: Ban,
    card: "border-rose-300/70 dark:border-rose-400/35",
    badge: "bg-rose-100 text-rose-900 dark:bg-rose-400/15 dark:text-rose-200",
  },
};

const sectionHeading = "text-sm font-semibold tracking-tight sm:text-base";

type Props = {
  title: string;
  result: CompatibilityResult;
  copy: CompatibilityToolCopy;
  /** Recognised actives per product; only the AI check has them. */
  actives?: { heading: string; empty: string; groups: { name: string; items: string[] }[] };
  /** Omit when the answer has no link to share. */
  share?: { status: "idle" | "copied" | "failed"; onCopyLink: () => void };
};

export function CompatibilityResultCard({ title, result, copy, actives, share }: Props) {
  const style = LEVEL_STYLE[result.level];
  const Icon = style.icon;

  return (
    <article
      data-testid="compatibility-result"
      data-level={result.level}
      className={cn("overflow-hidden rounded-3xl border-2 bg-card shadow-sm", style.card)}
    >
      <header className={cn("space-y-2 px-4 py-4 sm:px-6 sm:py-5", style.badge)}>
        <p className="flex items-center gap-2 text-lg font-bold leading-snug sm:text-xl">
          <Icon className="size-6 shrink-0" aria-hidden />
          {result.label}
        </p>
        <h2 className="text-base font-semibold leading-snug">{title}</h2>
        <p className="text-sm leading-relaxed">{result.summary}</p>
      </header>

      <div className="space-y-5 px-4 py-5 sm:px-6">
        {actives ? (
          <section data-testid="compatibility-actives" className="space-y-2">
            <h3 className={sectionHeading}>{actives.heading}</h3>
            <dl className="grid gap-3 sm:grid-cols-2">
              {actives.groups.map((group, index) => (
                <div key={index} className="min-w-0 space-y-1.5">
                  <dt className="break-words text-sm font-medium">{group.name}</dt>
                  <dd className="flex flex-wrap gap-1.5">
                    {group.items.length > 0 ? (
                      group.items.map((item, itemIndex) => (
                        <span
                          key={itemIndex}
                          className="rounded-full border border-primary/30 bg-primary/10 px-2.5 py-0.5 text-xs font-medium"
                        >
                          {item}
                        </span>
                      ))
                    ) : (
                      <span className="text-xs text-muted-foreground">{actives.empty}</span>
                    )}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        ) : null}

        <section className="space-y-2">
          <h3 className={sectionHeading}>{copy.whyHeading}</h3>
          <p className="text-sm leading-relaxed text-foreground/90 sm:text-base">{result.why}</p>
        </section>

        {result.order.length > 0 ? (
          <section className="space-y-3">
            <h3 className={sectionHeading}>{copy.orderHeading}</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              {result.order.map((block, blockIndex) => (
                <div key={blockIndex} className="rounded-2xl border border-border/70 bg-muted/30 px-4 py-3">
                  <p className="text-xs font-bold uppercase tracking-wide text-primary">{block.label}</p>
                  <ol className="mt-2 space-y-1.5">
                    {block.steps.map((step, index) => (
                      <li key={index} className="flex gap-2 text-sm leading-relaxed">
                        <span
                          aria-hidden
                          className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-primary/15 text-[11px] font-bold text-primary"
                        >
                          {index + 1}
                        </span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ol>
                </div>
              ))}
            </div>
          </section>
        ) : null}

        <section
          data-testid="compatibility-cautions"
          className="space-y-2 rounded-2xl border border-rose-300/50 bg-rose-50/70 px-4 py-4 dark:border-rose-400/25 dark:bg-rose-950/30"
        >
          <h3 className={cn(sectionHeading, "flex items-center gap-2 text-rose-800 dark:text-rose-200")}>
            <ShieldAlert className="size-4 shrink-0" aria-hidden />
            {copy.avoidHeading}
          </h3>
          {result.cautions.length > 0 ? (
            <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed">
              {result.cautions.map((line, index) => (
                <li key={index}>{line}</li>
              ))}
            </ul>
          ) : null}
          {result.doctorNote ? (
            <p className="text-sm font-medium leading-relaxed">{result.doctorNote}</p>
          ) : null}
        </section>

        {result.weather ? (
          <section
            data-testid="compatibility-weather"
            className="space-y-1.5 rounded-2xl border border-primary/25 bg-primary/[0.06] px-4 py-3"
          >
            <h3 className={cn(sectionHeading, "flex items-center gap-2")}>
              <CloudSun className="size-4 shrink-0 text-primary" aria-hidden />
              {copy.weatherHeading}
            </h3>
            <p className="text-sm leading-relaxed">{result.weather}</p>
          </section>
        ) : null}

        {result.tips.length > 0 ? (
          <section className="space-y-2">
            <h3 className={sectionHeading}>{copy.tipsHeading}</h3>
            <ul className="space-y-1.5">
              {result.tips.map((tip, index) => (
                <li key={index} className="flex gap-2 text-sm leading-relaxed">
                  <CircleCheck className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
                  <span>{tip}</span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <footer className="flex flex-col gap-3 border-t border-border/60 pt-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs leading-relaxed text-muted-foreground">{copy.medicalNote}</p>
          {share ? (
            <Button type="button" variant="outline" className="min-h-11 shrink-0 gap-2" onClick={share.onCopyLink}>
              <Link2 className="size-4" aria-hidden />
              <span aria-live="polite">
                {share.status === "copied"
                  ? copy.linkCopied
                  : share.status === "failed"
                    ? copy.copyFailed
                    : copy.copyLink}
              </span>
            </Button>
          ) : null}
        </footer>
      </div>
    </article>
  );
}
