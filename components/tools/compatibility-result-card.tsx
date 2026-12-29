import {
  AirVent,
  ArrowRight,
  Baby,
  Ban,
  Bandage,
  CalendarClock,
  CalendarDays,
  ChevronDown,
  CircleCheck,
  Citrus,
  ClipboardPlus,
  CloudSun,
  Droplets,
  Flame,
  Hand,
  Info,
  Link2,
  Lock,
  Moon,
  Pill,
  Pipette,
  Shirt,
  ShieldAlert,
  Stethoscope,
  Sun,
  SunMoon,
  TriangleAlert,
  Umbrella,
  Zap,
  type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import type { CompatibilityToolCopy } from "@/lib/tools/compatibility/copy";
import type {
  CautionIcon,
  CautionRow,
  CautionSeverity,
  CompatibilityLevel,
  CompatibilityResult,
  OrderBlock,
  RoutineTime,
  Safety,
  Tip,
  TipIcon,
  WeatherTile,
} from "@/lib/tools/compatibility/engine";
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

const TIME_STYLE: Record<RoutineTime, { icon: LucideIcon; tone: string }> = {
  am: { icon: Sun, tone: "text-amber-600 dark:text-amber-300" },
  pm: { icon: Moon, tone: "text-indigo-600 dark:text-indigo-300" },
  any: { icon: SunMoon, tone: "text-sky-600 dark:text-sky-300" },
};

const CAUTION_ICON: Record<CautionIcon, LucideIcon> = {
  pregnancy: Baby,
  allergy: Pill,
  sunburn: Sun,
  procedure: Zap,
  irritated: Flame,
  eczema: Droplets,
  wound: Bandage,
  prescription: ClipboardPlus,
  treatment: Stethoscope,
};

const SEVERITY_STYLE: Record<CautionSeverity, string> = {
  avoid: "bg-rose-100 text-rose-900 dark:bg-rose-400/15 dark:text-rose-200",
  doctor: "bg-amber-100 text-amber-900 dark:bg-amber-400/15 dark:text-amber-200",
};

const SECTION_STYLE: Record<CautionSeverity, { box: string; title: string }> = {
  avoid: {
    box: "border-rose-200 dark:border-rose-400/25",
    title: "text-rose-800 dark:text-rose-200",
  },
  doctor: {
    box: "border-amber-300 bg-amber-50/60 dark:border-amber-400/30 dark:bg-amber-400/5",
    title: "text-amber-900 dark:text-amber-200",
  },
};

const TIP_ICON: Record<TipIcon, LucideIcon> = {
  start: CalendarClock,
  seal: Lock,
  patch: Hand,
  retinoid: Pipette,
  "vitamin-c": Citrus,
  bpo: Shirt,
  sun: Umbrella,
  stop: TriangleAlert,
};

const TILE_STYLE: Record<WeatherTile["condition"], { icon: LucideIcon; tone: string }> = {
  dry: { icon: AirVent, tone: "text-sky-600 dark:text-sky-300" },
  sun: { icon: Sun, tone: "text-amber-600 dark:text-amber-300" },
};

const summaryReset = "cursor-pointer list-none [&::-webkit-details-marker]:hidden";
const focusRing = "focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/60";

type Props = {
  title: string;
  result: CompatibilityResult;
  copy: CompatibilityToolCopy;
  /** Recognised actives per product; only the AI check has them. */
  actives?: { heading: string; empty: string; groups: { name: string; items: string[] }[] };
  /** Omit when the answer has no link to share. */
  share?: { status: "idle" | "copied" | "failed"; onCopyLink: () => void };
};

/**
 * Verdict, two-line reason and routine chips stay visible. Everything longer sits in
 * closed `<details>`, so it is in the server and client DOM without filling the screen.
 */
export function CompatibilityResultCard({ title, result, copy, actives, share }: Props) {
  const style = LEVEL_STYLE[result.level];
  const Icon = style.icon;
  const { safety } = result;
  const hasCautions = safety.kind === "rows" || safety.lines.length > 0 || Boolean(safety.doctor);
  const hasComfort = Boolean(result.weather) || result.tips.length > 0;

  return (
    <article
      data-testid="compatibility-result"
      data-level={result.level}
      className={cn("overflow-hidden rounded-3xl border-2 bg-card shadow-sm", style.card)}
    >
      <header className={cn("space-y-2 px-4 py-3.5 sm:px-6 sm:py-5", style.badge)}>
        <div className="flex items-center gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-background/70">
            <Icon className="size-7" aria-hidden />
          </span>
          <div className="min-w-0 space-y-1">
            <p data-testid="compatibility-verdict" className="text-xl font-bold leading-tight">
              {result.label}
            </p>
            <h2 className="inline-block max-w-full break-words rounded-xl bg-background/70 px-2.5 py-0.5 text-[13px] font-semibold leading-snug">
              {title}
            </h2>
          </div>
        </div>
        <Reason summary={result.summary} why={result.why} moreLabel={copy.whyHeading} />
      </header>

      <div className="space-y-2.5 px-3 py-3 sm:px-6 sm:py-5">
        {actives ? (
          <section data-testid="compatibility-actives" className="space-y-1.5 px-1">
            <h3 className="text-xs font-semibold text-muted-foreground">{actives.heading}</h3>
            <dl className="space-y-1">
              {actives.groups.map((group, index) => (
                <div key={index} className="flex min-w-0 items-start gap-2">
                  <dt className="w-2/5 shrink-0 truncate pt-0.5 text-xs font-medium">{group.name}</dt>
                  <dd className="flex min-w-0 flex-wrap gap-1">
                    {group.items.length > 0 ? (
                      group.items.map((item, itemIndex) => (
                        <span
                          key={itemIndex}
                          className="rounded-full border border-primary/30 bg-primary/10 px-2 py-0.5 text-xs font-medium"
                        >
                          {item}
                        </span>
                      ))
                    ) : (
                      <span className="pt-0.5 text-xs text-muted-foreground">{actives.empty}</span>
                    )}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        ) : null}

        {result.order.length > 0 ? <Schedule order={result.order} heading={copy.orderHeading} /> : null}

        {hasCautions ? (
          <Accordion
            testId="compatibility-cautions"
            title={copy.avoidHeading}
            icon={<ShieldAlert className="size-4 shrink-0 text-rose-600 dark:text-rose-300" aria-hidden />}
          >
            <Cautions safety={safety} labels={copy.severity} />
          </Accordion>
        ) : null}

        {hasComfort ? (
          <Accordion
            testId="compatibility-comfort"
            title={result.weather ? copy.comfortHeading : copy.tipsHeading}
            icon={<CloudSun className="size-4 shrink-0 text-primary" aria-hidden />}
          >
            {result.weather ? <Weather weather={result.weather} /> : null}
            {result.tips.length > 0 ? <Tips tips={result.tips} heading={result.weather ? copy.tipsHeading : null} /> : null}
          </Accordion>
        ) : null}

        <footer className="flex flex-col items-stretch gap-1.5 sm:flex-row-reverse sm:items-center sm:justify-between">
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
          <p className="text-center text-[11px] leading-snug text-muted-foreground sm:text-left">
            {copy.medicalNote}
          </p>
        </footer>
      </div>
    </article>
  );
}

/** Capped at two lines; the full reason opens under it. */
function Reason({ summary, why, moreLabel }: { summary: string; why: string; moreLabel: string }) {
  const short = (
    <span data-testid="compatibility-reason" className="line-clamp-2 text-sm leading-snug group-open:line-clamp-none">
      {summary}
    </span>
  );
  if (!why || why === summary) return <p>{short}</p>;

  return (
    <details data-testid="compatibility-why" className="group">
      <summary className={cn("block rounded-lg", summaryReset, focusRing)}>
        {short}
        <span className="mt-0.5 inline-flex min-h-7 items-center gap-1 text-xs font-semibold underline underline-offset-4">
          {moreLabel}
          <ChevronDown className="size-3.5 transition-transform group-open:rotate-180" aria-hidden />
        </span>
      </summary>
      <p className="pt-1 text-sm leading-relaxed">{why}</p>
    </details>
  );
}

function Schedule({ order, heading }: { order: OrderBlock[]; heading: string }) {
  return (
    <section data-testid="compatibility-order">
      <h3 className="sr-only">{heading}</h3>
      <ul className="space-y-1.5">
        {order.map((block, blockIndex) => {
          const { icon: TimeIcon, tone } = TIME_STYLE[block.time];
          return (
            <li key={blockIndex} data-time={block.time} className="flex items-start gap-2 rounded-xl bg-muted/50 px-2.5 py-1.5">
              <p className="flex min-h-6 w-[5.25rem] shrink-0 items-center gap-1.5 text-xs font-bold leading-tight">
                <TimeIcon className={cn("size-4 shrink-0", tone)} aria-hidden />
                <span className="min-w-0 break-words">{block.label}</span>
              </p>
              <ol className="flex min-w-0 flex-1 flex-wrap items-center gap-x-1 gap-y-1">
                {block.steps.map((step, index) => (
                  <li key={index} className="flex min-w-0 max-w-full items-center gap-1">
                    {index > 0 ? <ArrowRight className="size-3 shrink-0 text-muted-foreground" aria-hidden /> : null}
                    <span className="min-w-0 break-words rounded-lg border border-border/70 bg-card px-1.5 py-0.5 text-xs font-medium leading-snug">
                      {step}
                    </span>
                  </li>
                ))}
              </ol>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Cautions({ safety, labels }: { safety: Safety; labels: CompatibilityToolCopy["severity"] }) {
  if (safety.kind === "rows") {
    return (
      <>
        {safety.lead ? <p className="text-muted-foreground">{safety.lead}</p> : null}
        {safety.sections.map((section, index) => (
          <Section key={index} tone={section.tone} title={section.title} caption={section.caption}>
            {section.rows.map((row, rowIndex) => (
              <Row key={rowIndex} row={row} label={labels[row.severity]} />
            ))}
          </Section>
        ))}
      </>
    );
  }
  return (
    <>
      {safety.lines.length > 0 ? (
        <ul className="divide-y divide-border/50">
          {safety.lines.map((line, index) => (
            <li key={index} className="flex items-start gap-2.5 py-2">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted">
                <Info className="size-4 text-muted-foreground" aria-hidden />
              </span>
              <span className="min-w-0 flex-1 self-center break-words">{line}</span>
            </li>
          ))}
        </ul>
      ) : null}
      {safety.doctor ? (
        <Section tone="doctor" title={safety.doctorTitle}>
          <Row row={safety.doctor} label={labels[safety.doctor.severity]} />
        </Section>
      ) : null}
    </>
  );
}

function Section({
  tone,
  title,
  caption,
  children,
}: {
  tone: CautionSeverity;
  title?: string;
  caption?: string;
  children: ReactNode;
}) {
  const style = SECTION_STYLE[tone];
  return (
    <div data-testid="compatibility-caution-section" data-tone={tone} className={cn("rounded-xl border px-2.5", style.box)}>
      {title ? <h3 className={cn("pt-2 text-[13px] font-bold", style.title)}>{title}</h3> : null}
      {caption ? <p className="text-xs font-semibold leading-snug">{caption}</p> : null}
      <ul className="divide-y divide-border/50">{children}</ul>
    </div>
  );
}

function Row({ row, label }: { row: CautionRow; label: string }) {
  const Icon = CAUTION_ICON[row.icon];
  const tone = SEVERITY_STYLE[row.severity];
  return (
    <li data-testid="compatibility-caution" data-severity={row.severity} className="flex items-center gap-2.5 py-2">
      <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-full", tone)}>
        <Icon className="size-4" aria-hidden />
      </span>
      <p className="min-w-0 flex-1 leading-snug">
        <span className="block font-semibold">{row.group}</span>
        {row.notes?.map((note) => (
          <span key={note} className="block pt-0.5 text-xs text-muted-foreground">
            {note}
          </span>
        ))}
      </p>
      <span className={cn("shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-bold", tone)}>{label}</span>
    </li>
  );
}

/** Table answers come as tiles; an AI sentence stays whole in a single one. */
function Weather({ weather }: { weather: WeatherTile[] | string }) {
  return (
    <section data-testid="compatibility-weather">
      {typeof weather === "string" ? (
        <p className="flex gap-2 rounded-xl bg-muted/60 p-2.5">
          <CloudSun className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
          <span className="min-w-0 break-words">{weather}</span>
        </p>
      ) : (
        <ul className="grid grid-cols-2 gap-2">
          {weather.map((tile) => {
            const { icon: Icon, tone } = TILE_STYLE[tile.condition];
            return (
              <li key={tile.condition} data-testid="compatibility-weather-tile" className="min-w-0 rounded-xl bg-muted/60 p-2.5">
                <Icon className={cn("size-5", tone)} aria-hidden />
                <p className="pt-1 text-xs font-bold leading-snug">{tile.title}</p>
                <p className="pt-0.5 text-[13px] leading-snug">{tile.text}</p>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function Tips({ tips, heading }: { tips: Tip[]; heading: string | null }) {
  return (
    <section data-testid="compatibility-tips">
      {heading ? <h3 className="text-xs font-semibold text-muted-foreground">{heading}</h3> : null}
      <ul className="divide-y divide-border/50">
        {tips.map((tip, index) => {
          const Icon = tip.icon ? TIP_ICON[tip.icon] : CircleCheck;
          return (
            <li key={index} data-tip={tip.icon} className="flex gap-2 py-1.5">
              <Icon
                className={cn(
                  "mt-0.5 size-4 shrink-0",
                  tip.icon === "stop" ? "text-amber-600 dark:text-amber-300" : "text-primary",
                )}
                aria-hidden
              />
              <span className="min-w-0 break-words">{tip.text}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Accordion({
  testId,
  title,
  icon,
  children,
}: {
  testId: string;
  title: string;
  icon: ReactNode;
  children: ReactNode;
}) {
  return (
    <details data-testid={testId} className="group rounded-2xl border border-border/70">
      <summary
        className={cn(
          "flex min-h-11 items-center gap-2 rounded-2xl px-3 py-2 text-sm font-semibold",
          summaryReset,
          focusRing,
        )}
      >
        {icon}
        <span className="min-w-0 flex-1">{title}</span>
        <ChevronDown
          className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
          aria-hidden
        />
      </summary>
      <div className="space-y-2 border-t border-border/60 px-3 py-3 text-sm leading-relaxed">{children}</div>
    </details>
  );
}
