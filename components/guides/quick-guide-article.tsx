import {
  ArrowRight,
  Check,
  ChevronDown,
  Clock,
  FlaskConical,
  Lightbulb,
  Stethoscope,
  TriangleAlert,
  X,
} from "lucide-react";

import { GuideRichText } from "@/components/guides/guide-rich-text";
import { QuickGuideIcon } from "@/components/guides/quick-guide-icon";
import { Link } from "@/i18n/navigation";
import type { GuideArticle, GuideChrome, QuickGuide } from "@/lib/guides/catalog";
import { quickGuideCopy } from "@/lib/guides/quick";
import { GUIDE_CLIMATE_HUB_PATH } from "@/lib/guides/types";
import { guideReadingMinutes } from "@/lib/guides/word-count";
import { COMPATIBILITY_TOOL_PATH } from "@/lib/tools/compatibility/copy";

function SummaryList({
  tone,
  heading,
  items,
}: {
  tone: "do" | "avoid";
  heading: string;
  items: string[];
}) {
  const Icon = tone === "do" ? Check : X;
  return (
    <div
      data-testid={`quick-${tone}`}
      className={
        tone === "do"
          ? "rounded-2xl border border-emerald-600/30 bg-emerald-50/80 px-4 py-3 dark:border-emerald-400/25 dark:bg-emerald-950/30"
          : "rounded-2xl border border-rose-400/40 bg-rose-50/80 px-4 py-3 dark:border-rose-400/25 dark:bg-rose-950/30"
      }
    >
      <h2
        className={
          tone === "do"
            ? "text-sm font-semibold text-emerald-800 dark:text-emerald-200"
            : "text-sm font-semibold text-rose-800 dark:text-rose-200"
        }
      >
        {heading}
      </h2>
      <ul className="mt-2 space-y-2">
        {items.map((item) => (
          <li key={item} className="flex items-start gap-2.5 text-sm leading-5">
            <span
              className={
                tone === "do"
                  ? "flex size-5 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white"
                  : "flex size-5 shrink-0 items-center justify-center rounded-full bg-rose-600 text-white"
              }
            >
              <Icon className="size-3.5" strokeWidth={3} aria-hidden />
            </span>
            <span className="min-w-0">{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function QuickGuideArticle({
  article,
  quick,
  locale,
  chrome,
  related,
}: {
  article: GuideArticle;
  quick: QuickGuide;
  locale: string;
  chrome: GuideChrome;
  related: GuideArticle[];
}) {
  const copy = quickGuideCopy(locale);
  const crumbClass = "underline-offset-4 hover:text-foreground hover:underline";

  return (
    <article data-testid="quick-guide" className="mx-auto w-full max-w-2xl px-4 py-5 sm:px-6 sm:py-14">
      <nav aria-label="Breadcrumb" className="mb-3 text-xs text-muted-foreground sm:mb-6">
        <ol className="flex flex-wrap items-center gap-1.5">
          <li>
            <Link href="/" className={crumbClass}>
              {chrome.breadcrumbHome}
            </Link>
          </li>
          <li aria-hidden>/</li>
          <li>
            <Link href="/guides" className={crumbClass}>
              {chrome.breadcrumbGuides}
            </Link>
          </li>
        </ol>
      </nav>

      <header>
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 font-semibold text-primary">
            <QuickGuideIcon icon={quick.icon} className="size-4" />
            {article.kicker}
          </span>
          <span className="inline-flex items-center gap-1 text-muted-foreground">
            <Clock className="size-3.5" aria-hidden />
            {copy.minutes(guideReadingMinutes(article))}
          </span>
        </p>
        <h1 className="mt-3 text-balance text-2xl font-semibold leading-tight tracking-tight sm:text-4xl">
          {article.title}
        </h1>
        <p className="mt-2 text-pretty text-base leading-relaxed text-muted-foreground sm:text-lg">
          {article.lede}
        </p>
      </header>

      <section aria-label={copy.summaryLabel} className="mt-4 grid gap-3 sm:grid-cols-2">
        <SummaryList tone="do" heading={copy.doHeading} items={quick.summary.doItems} />
        <SummaryList tone="avoid" heading={copy.avoidHeading} items={quick.summary.avoidItems} />
      </section>

      <section className="mt-8 flex gap-3 rounded-2xl bg-muted/50 px-4 py-4">
        <Lightbulb className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
        <div className="min-w-0 space-y-1">
          <h2 className="text-base font-semibold">{copy.whyHeading}</h2>
          <p className="text-sm leading-relaxed text-foreground/90">{quick.why}</p>
        </div>
      </section>

      {quick.stepGroups.map((group) => (
        <section key={group.heading} className="mt-8">
          <h2 className="text-lg font-semibold tracking-tight">{group.heading}</h2>
          <ol className="mt-3 space-y-2">
            {group.steps.map((step, index) => (
              <li key={step.title} className="flex gap-3 rounded-2xl border border-border/70 bg-card px-4 py-3">
                <span
                  aria-hidden
                  className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary"
                >
                  {index + 1}
                </span>
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold">{step.title}</h3>
                  <p className="text-sm leading-relaxed text-muted-foreground">{step.detail}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      ))}

      <section
        data-testid="quick-warning"
        className="mt-8 rounded-2xl border border-amber-500/40 bg-amber-50/80 px-4 py-4 dark:border-amber-400/25 dark:bg-amber-950/30"
      >
        <h2 className="flex items-center gap-2 text-base font-semibold text-amber-900 dark:text-amber-200">
          <TriangleAlert className="size-5 shrink-0" aria-hidden />
          {copy.warningHeading}
        </h2>
        <ul className="mt-3 flex flex-wrap gap-2">
          {quick.warning.signs.map((sign) => (
            <li
              key={sign}
              className="rounded-full border border-amber-500/40 bg-background px-3 py-1 text-xs font-medium"
            >
              {sign}
            </li>
          ))}
        </ul>
        <p className="mt-3 flex gap-2 text-sm leading-relaxed">
          <Stethoscope className="mt-1 size-4 shrink-0 text-amber-800 dark:text-amber-200" aria-hidden />
          <span>
            <GuideRichText text={quick.warning.action} />
          </span>
        </p>
      </section>

      <aside
        data-testid="quick-cta"
        className="mt-6 rounded-2xl border border-primary/30 bg-primary/[0.07] px-4 py-5 text-center sm:px-6"
      >
        <FlaskConical className="mx-auto size-6 text-primary" aria-hidden />
        <h2 className="mt-2 text-balance text-lg font-semibold tracking-tight">{copy.ctaHeading}</h2>
        <p className="mt-1 text-pretty text-sm leading-relaxed text-muted-foreground">{copy.ctaBody}</p>
        <Link
          href={COMPATIBILITY_TOOL_PATH}
          className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
        >
          {copy.ctaTool}
          <ArrowRight className="size-4 shrink-0" aria-hidden />
        </Link>
        <Link
          href="/"
          className="mt-2 inline-flex min-h-10 items-center text-sm font-medium text-primary underline-offset-4 hover:underline"
        >
          {copy.ctaHome}
        </Link>
      </aside>

      <section className="mt-8">
        <h2 className="text-lg font-semibold tracking-tight">{copy.faqHeading}</h2>
        <div className="mt-3 divide-y divide-border/60 rounded-2xl border border-border/70">
          {article.faqs.map((faq) => (
            <details key={faq.question} className="group px-4">
              <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 py-2 text-sm font-semibold [&::-webkit-details-marker]:hidden">
                {faq.question}
                <ChevronDown className="size-4 shrink-0 transition-transform group-open:rotate-180" aria-hidden />
              </summary>
              <p className="pb-3 text-sm leading-relaxed text-muted-foreground">{faq.answer}</p>
            </details>
          ))}
        </div>
      </section>

      <p className="mt-6 text-xs leading-relaxed text-muted-foreground">{chrome.disclaimer}</p>

      <nav className="mt-6 border-t border-border/60 pt-6" aria-label={chrome.relatedHeading}>
        <p className="text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">
          {chrome.relatedHeading}
        </p>
        <ul className="mt-2">
          {[...related, { path: GUIDE_CLIMATE_HUB_PATH, title: chrome.climateHubLabel }].map((link) => (
            <li key={link.path}>
              <Link
                href={link.path}
                className="inline-flex min-h-9 items-center text-sm font-medium text-primary underline-offset-4 hover:underline"
              >
                {link.title}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </article>
  );
}
