/** Pieces shared by the quick and the visual guide layouts. */
import { Check, ChevronDown, CircleCheck, TriangleAlert, X } from "lucide-react";

import { GuideRichText } from "@/components/guides/guide-rich-text";
import { Link } from "@/i18n/navigation";
import type {
  GuideArticle,
  GuideChrome,
  GuideFaq,
  GuideFigure,
  GuideStep,
} from "@/lib/guides/catalog";
import { GUIDE_CLIMATE_HUB_PATH } from "@/lib/guides/types";

export function GuideFigureBlock({ figure }: { figure: GuideFigure }) {
  return (
    <figure className="overflow-hidden rounded-2xl border border-border/60 bg-muted/20">
      {/* Native <img>: SVG diagrams must render in the article body. next/image can omit or break them. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={figure.src}
        alt={figure.alt}
        width={figure.width}
        height={figure.height}
        className="h-auto w-full"
        decoding="async"
      />
      {figure.caption ? (
        <figcaption className="px-4 py-3 text-xs leading-relaxed text-muted-foreground sm:text-sm">
          {figure.caption}
        </figcaption>
      ) : null}
    </figure>
  );
}

export function GuideChecklist({ items }: { items: string[] }) {
  return (
    <ul className="space-y-2 rounded-2xl border border-border/70 bg-card px-4 py-4 sm:px-5">
      {items.map((item) => (
        <li key={item} className="flex gap-2.5 text-sm leading-relaxed text-foreground/90 sm:text-base">
          <CircleCheck className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
          <span>
            <GuideRichText text={item} />
          </span>
        </li>
      ))}
    </ul>
  );
}

export function GuideBreadcrumbs({ chrome }: { chrome: GuideChrome }) {
  const crumbClass = "underline-offset-4 hover:text-foreground hover:underline";
  return (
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
  );
}

export function GuideCaution({ text }: { text: string }) {
  return (
    <p
      data-testid="guide-caution"
      className="mt-4 flex gap-2.5 rounded-2xl border border-amber-500/40 bg-amber-50/80 px-4 py-3 text-sm font-medium leading-relaxed dark:border-amber-400/25 dark:bg-amber-950/30"
    >
      <TriangleAlert className="mt-0.5 size-4 shrink-0 text-amber-800 dark:text-amber-200" aria-hidden />
      <span>{text}</span>
    </p>
  );
}

export function DoAvoidList({
  tone,
  heading,
  items,
  testId,
}: {
  tone: "do" | "avoid";
  heading: string;
  items: string[];
  testId: string;
}) {
  const Icon = tone === "do" ? Check : X;
  return (
    <div
      data-testid={testId}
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

export function NumberedSteps({ steps }: { steps: GuideStep[] }) {
  return (
    <ol className="mt-3 space-y-2">
      {steps.map((step, index) => (
        <li key={step.title} className="flex gap-3 rounded-2xl border border-border/70 bg-card px-4 py-3">
          <span
            aria-hidden
            className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary"
          >
            {index + 1}
          </span>
          <div className="min-w-0">
            <h3 className="text-sm font-semibold">{step.title}</h3>
            <p className="text-sm leading-relaxed text-muted-foreground">
              <GuideRichText text={step.detail} />
            </p>
          </div>
        </li>
      ))}
    </ol>
  );
}

/** Collapsed `<details>`, so every answer is still in the server HTML. */
export function FaqList({ heading, faqs }: { heading: string; faqs: GuideFaq[] }) {
  return (
    <section className="mt-8">
      <h2 className="text-lg font-semibold tracking-tight">{heading}</h2>
      <div className="mt-3 divide-y divide-border/60 rounded-2xl border border-border/70">
        {faqs.map((faq) => (
          <details key={faq.question} className="group px-4">
            <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 py-2 text-sm font-semibold [&::-webkit-details-marker]:hidden">
              {faq.question}
              <ChevronDown className="size-4 shrink-0 transition-transform group-open:rotate-180" aria-hidden />
            </summary>
            <p className="pb-3 text-sm leading-relaxed text-muted-foreground">
              <GuideRichText text={faq.answer} />
            </p>
          </details>
        ))}
      </div>
    </section>
  );
}

export function RelatedGuideLinks({ chrome, related }: { chrome: GuideChrome; related: GuideArticle[] }) {
  return (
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
  );
}
