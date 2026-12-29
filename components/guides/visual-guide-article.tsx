import { ArrowRight, Clock, Stethoscope, TriangleAlert } from "lucide-react";

import {
  DoAvoidList,
  FaqList,
  GuideBreadcrumbs,
  GuideChecklist,
  GuideFigureBlock,
  NumberedSteps,
  RelatedGuideLinks,
} from "@/components/guides/guide-blocks";
import { GuideIcon } from "@/components/guides/guide-icon";
import { GuideRichText } from "@/components/guides/guide-rich-text";
import { LandingStartCta } from "@/components/landing/landing-start-cta";
import { CompatibilityToolBanner } from "@/components/tools/compatibility-tool-banner";
import { PairPageLinks } from "@/components/tools/pair-page-links";
import {
  formatGuideDate,
  type GuideArticle,
  type GuideChrome,
  type VisualGuide,
  type VisualSection,
} from "@/lib/guides/catalog";
import { quickGuideCopy } from "@/lib/guides/quick";
import { guideReadingMinutes } from "@/lib/guides/word-count";
import { pairPagesForGuide } from "@/lib/tools/compatibility/pair-pages";

function SectionBlock({ section }: { section: VisualSection }) {
  return (
    <section className="mt-8">
      <h2 className="text-lg font-semibold tracking-tight">{section.heading}</h2>
      {section.intro ? (
        <p className="mt-2 text-sm leading-relaxed text-foreground/90 sm:text-base">
          <GuideRichText text={section.intro} />
        </p>
      ) : null}
      {section.figure ? (
        <div className="mt-3">
          <GuideFigureBlock figure={section.figure} />
        </div>
      ) : null}
      {section.steps ? <NumberedSteps steps={section.steps} /> : null}
      {section.cards ? (
        <ul className="mt-3 grid gap-2 sm:grid-cols-2">
          {section.cards.map((card) => (
            <li key={card.title} className="rounded-2xl border border-border/70 bg-card px-4 py-3">
              <h3 className="text-sm font-semibold">{card.title}</h3>
              <p className="text-sm leading-relaxed text-muted-foreground">
                <GuideRichText text={card.detail} />
              </p>
            </li>
          ))}
        </ul>
      ) : null}
      {section.checklist ? (
        <div className="mt-3">
          <GuideChecklist items={section.checklist} />
        </div>
      ) : null}
    </section>
  );
}

function SafetyList({ heading, items }: { heading: string; items: string[] }) {
  return (
    <>
      <h3 className="mt-3 text-sm font-semibold">{heading}</h3>
      <ul className="mt-1.5 list-disc space-y-1.5 pl-5 text-sm leading-relaxed marker:text-amber-600">
        {items.map((item) => (
          <li key={item}>
            <GuideRichText text={item} />
          </li>
        ))}
      </ul>
    </>
  );
}

function SignupBlock({ chrome, cta }: { chrome: GuideChrome; cta?: VisualGuide["cta"] }) {
  return (
    <div className="rounded-2xl border border-primary/30 bg-primary/[0.07] px-4 py-4 text-center sm:px-6">
      {cta ? (
        <>
          <h2 className="text-balance text-lg font-semibold tracking-tight">{cta.heading}</h2>
          <p className="mb-3 mt-1 text-pretty text-sm leading-relaxed text-muted-foreground">
            <GuideRichText text={cta.body} />
          </p>
        </>
      ) : null}
      <LandingStartCta size="lg" className="h-12 w-full gap-2 text-base">
        {chrome.ctaPhoto}
        <ArrowRight className="size-4" aria-hidden />
      </LandingStartCta>
      <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{chrome.ctaHint}</p>
    </div>
  );
}

/**
 * Compact layout for the longer guides: the do/avoid answer first, short
 * scannable sections, one safety box, then FAQs. All text is server-rendered.
 */
export function VisualGuideArticle({
  article,
  visual,
  locale,
  chrome,
  related,
}: {
  article: GuideArticle;
  visual: VisualGuide;
  locale: string;
  chrome: GuideChrome;
  related: GuideArticle[];
}) {
  const copy = quickGuideCopy(locale);
  const pairPages = pairPagesForGuide(article.slug);

  return (
    <article data-testid="visual-guide" className="mx-auto w-full max-w-2xl px-4 py-5 sm:px-6 sm:py-14">
      <GuideBreadcrumbs chrome={chrome} />

      <header>
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 font-semibold text-primary">
            <GuideIcon icon={visual.icon} className="size-4" />
            {article.kicker}
          </span>
          <span className="inline-flex items-center gap-1 text-muted-foreground">
            <Clock className="size-3.5" aria-hidden />
            {copy.minutes(guideReadingMinutes(article))}
          </span>
          <time dateTime={article.dateModified} className="text-muted-foreground">
            {chrome.updatedLabel} {formatGuideDate(article.dateModified, locale)}
          </time>
        </p>
        <h1 className="mt-3 text-balance text-2xl font-semibold leading-tight tracking-tight sm:text-4xl">
          {article.title}
        </h1>
        <p className="mt-2 text-pretty text-base leading-relaxed text-muted-foreground sm:text-lg">
          {article.lede}
        </p>
      </header>

      {visual.caution ? (
        <p
          data-testid="guide-caution"
          className="mt-4 flex gap-2.5 rounded-2xl border border-amber-500/40 bg-amber-50/80 px-4 py-3 text-sm font-medium leading-relaxed dark:border-amber-400/25 dark:bg-amber-950/30"
        >
          <TriangleAlert className="mt-0.5 size-4 shrink-0 text-amber-800 dark:text-amber-200" aria-hidden />
          <span>{visual.caution}</span>
        </p>
      ) : null}

      <section aria-label={copy.summaryLabel} className="mt-4 grid gap-3 sm:grid-cols-2">
        <DoAvoidList tone="do" testId="guide-do" heading={copy.doHeading} items={visual.summary.doItems} />
        <DoAvoidList tone="avoid" testId="guide-avoid" heading={copy.avoidHeading} items={visual.summary.avoidItems} />
      </section>

      <div className="mt-4">
        <SignupBlock chrome={chrome} />
      </div>

      {visual.sections.map((section) => (
        <SectionBlock key={section.heading} section={section} />
      ))}

      <section
        data-testid="guide-safety"
        className="mt-8 rounded-2xl border border-amber-500/40 bg-amber-50/80 px-4 py-4 dark:border-amber-400/25 dark:bg-amber-950/30"
      >
        <h2 className="flex items-center gap-2 text-base font-semibold text-amber-900 dark:text-amber-200">
          <TriangleAlert className="size-5 shrink-0" aria-hidden />
          {copy.safetyHeading}
        </h2>
        <SafetyList heading={copy.stopHeading} items={visual.safety.stop} />
        <SafetyList heading={copy.doctorHeading} items={visual.safety.doctor} />
        {visual.safety.note ? (
          <p className="mt-3 flex gap-2 text-sm leading-relaxed">
            <Stethoscope className="mt-1 size-4 shrink-0 text-amber-800 dark:text-amber-200" aria-hidden />
            <span>
              <GuideRichText text={visual.safety.note} />
            </span>
          </p>
        ) : null}
      </section>

      <FaqList heading={copy.faqHeading} faqs={article.faqs} />

      <div className="mt-8">
        <SignupBlock chrome={chrome} cta={visual.cta} />
      </div>

      <CompatibilityToolBanner locale={locale} className="mt-6" />

      {pairPages.length > 0 ? (
        <nav className="mt-6" aria-label={copy.pairsHeading}>
          <h2 className="text-base font-semibold">{copy.pairsHeading}</h2>
          <PairPageLinks pages={pairPages} locale={locale} className="mt-3" />
        </nav>
      ) : null}

      <p className="mt-6 text-xs leading-relaxed text-muted-foreground">{chrome.disclaimer}</p>

      <RelatedGuideLinks chrome={chrome} related={related} />
    </article>
  );
}
