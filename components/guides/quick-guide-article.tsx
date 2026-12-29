import { ArrowRight, Clock, FlaskConical, Lightbulb, Stethoscope, TriangleAlert } from "lucide-react";

import {
  DoAvoidList,
  FaqList,
  GuideBreadcrumbs,
  NumberedSteps,
  RelatedGuideLinks,
} from "@/components/guides/guide-blocks";
import { GuideIcon } from "@/components/guides/guide-icon";
import { GuideRichText } from "@/components/guides/guide-rich-text";
import { Link } from "@/i18n/navigation";
import type { GuideArticle, GuideChrome, QuickGuide } from "@/lib/guides/catalog";
import { quickGuideCopy } from "@/lib/guides/quick";
import { guideReadingMinutes } from "@/lib/guides/word-count";
import { COMPATIBILITY_TOOL_PATH } from "@/lib/tools/compatibility/copy";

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

  return (
    <article data-testid="quick-guide" className="mx-auto w-full max-w-2xl px-4 py-5 sm:px-6 sm:py-14">
      <GuideBreadcrumbs chrome={chrome} />

      <header>
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 font-semibold text-primary">
            <GuideIcon icon={quick.icon} className="size-4" />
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
        <DoAvoidList tone="do" testId="quick-do" heading={copy.doHeading} items={quick.summary.doItems} />
        <DoAvoidList tone="avoid" testId="quick-avoid" heading={copy.avoidHeading} items={quick.summary.avoidItems} />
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
          <NumberedSteps steps={group.steps} />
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

      <FaqList heading={copy.faqHeading} faqs={article.faqs} />

      <p className="mt-6 text-xs leading-relaxed text-muted-foreground">{chrome.disclaimer}</p>

      <RelatedGuideLinks chrome={chrome} related={related} />
    </article>
  );
}
