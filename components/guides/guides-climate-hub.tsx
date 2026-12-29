import { ArrowRight, Stethoscope } from "lucide-react";
import { getLocale } from "next-intl/server";

import { FaqList, GuideCaution, GuideChecklist } from "@/components/guides/guide-blocks";
import { GuideCard } from "@/components/guides/guide-card";
import { GuideRichText } from "@/components/guides/guide-rich-text";
import { LandingStartCta } from "@/components/landing/landing-start-cta";
import { CompatibilityToolBanner } from "@/components/tools/compatibility-tool-banner";
import { Link } from "@/i18n/navigation";
import { formatGuideDate, guideChrome } from "@/lib/guides/catalog";
import { getClimateHub } from "@/lib/guides/hub";
import { quickGuideCopy } from "@/lib/guides/quick";

export async function GuidesClimateHubView() {
  return <ClimateHub locale={await getLocale()} />;
}

export function ClimateHub({ locale }: { locale: string }) {
  const chrome = guideChrome(locale);
  const hub = getClimateHub(locale);

  return (
    <div data-testid="climate-hub" className="mx-auto w-full max-w-2xl px-4 py-5 sm:px-6 sm:py-14">
      <nav aria-label="Breadcrumb" className="mb-3 text-xs text-muted-foreground sm:mb-6">
        <ol className="flex flex-wrap items-center gap-1.5">
          <li>
            <Link href="/" className="underline-offset-4 hover:text-foreground hover:underline">
              {chrome.breadcrumbHome}
            </Link>
          </li>
          <li aria-hidden>/</li>
          <li>
            <Link href="/guides" className="underline-offset-4 hover:text-foreground hover:underline">
              {chrome.breadcrumbGuides}
            </Link>
          </li>
          <li aria-hidden>/</li>
          <li className="text-foreground/80">{chrome.breadcrumbHub}</li>
        </ol>
      </nav>

      <header>
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs">
          <span className="rounded-full bg-primary/10 px-3 py-1 font-semibold text-primary">{hub.kicker}</span>
          <time dateTime={hub.dateModified} className="text-muted-foreground">
            {chrome.updatedLabel} {formatGuideDate(hub.dateModified, locale)}
          </time>
        </p>
        <h1 className="mt-3 text-balance text-2xl font-semibold leading-tight tracking-tight sm:text-4xl">
          {hub.heading}
        </h1>
        <p className="mt-2 text-pretty text-base leading-relaxed text-muted-foreground sm:text-lg">{hub.lede}</p>
      </header>

      <GuideCaution text={hub.caution} />

      <section className="mt-6">
        <h2 className="text-lg font-semibold tracking-tight">{hub.pickHeading}</h2>
        <dl
          data-testid="hub-picks"
          className="mt-3 divide-y divide-border/60 rounded-2xl border border-border/70 bg-card"
        >
          {hub.picks.map((pick) => (
            <div key={pick.need} className="px-4 py-3">
              <dt className="text-sm font-semibold">{pick.need}</dt>
              <dd className="mt-0.5 text-sm leading-relaxed text-muted-foreground">
                <GuideRichText text={pick.read} />
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <div className="mt-6 rounded-2xl border border-primary/30 bg-primary/[0.07] px-4 py-4 text-center sm:px-6">
        <LandingStartCta size="lg" className="h-12 w-full gap-2 text-base">
          {chrome.ctaPhoto}
          <ArrowRight className="size-4" aria-hidden />
        </LandingStartCta>
        <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{chrome.ctaHint}</p>
      </div>

      {hub.clusters.map((cluster) => (
        <section key={cluster.id} className="mt-8">
          <h2 className="text-lg font-semibold tracking-tight">{cluster.heading}</h2>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{cluster.intro}</p>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {cluster.articles.map((article) => (
              <li key={article.slug}>
                <GuideCard article={article} readLabel={chrome.readGuide} compact />
              </li>
            ))}
          </ul>
        </section>
      ))}

      <CompatibilityToolBanner locale={locale} className="mt-8" />

      <section className="mt-8">
        <h2 className="text-lg font-semibold tracking-tight">{hub.climateHeading}</h2>
        <ul className="mt-3 grid gap-2 sm:grid-cols-3">
          {hub.climate.map((moment) => (
            <li key={moment.title} className="rounded-2xl border border-border/70 bg-card px-4 py-3">
              <h3 className="text-sm font-semibold">{moment.title}</h3>
              <p className="text-sm leading-relaxed text-muted-foreground">{moment.detail}</p>
            </li>
          ))}
        </ul>
        <div className="mt-3">
          <GuideChecklist items={hub.principles} />
        </div>
      </section>

      <section
        data-testid="hub-doctor"
        className="mt-8 rounded-2xl border border-amber-500/40 bg-amber-50/80 px-4 py-4 dark:border-amber-400/25 dark:bg-amber-950/30"
      >
        <h2 className="flex items-center gap-2 text-base font-semibold text-amber-900 dark:text-amber-200">
          <Stethoscope className="size-5 shrink-0" aria-hidden />
          {hub.doctor.heading}
        </h2>
        <p className="mt-2 text-sm leading-relaxed">{hub.doctor.text}</p>
      </section>

      <FaqList heading={quickGuideCopy(locale).faqHeading} faqs={hub.faqs} />

      <div className="mt-8 rounded-2xl border border-primary/30 bg-primary/[0.07] px-4 py-4 text-center sm:px-6">
        <LandingStartCta size="lg" className="h-12 w-full gap-2 text-base">
          {chrome.ctaPhoto}
          <ArrowRight className="size-4" aria-hidden />
        </LandingStartCta>
        <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{chrome.ctaHint}</p>
      </div>

      <p className="mt-6 text-xs leading-relaxed text-muted-foreground">{chrome.disclaimer}</p>
      <Link
        href="/guides"
        className="mt-2 inline-flex min-h-10 items-center text-sm font-medium text-primary underline-offset-4 hover:underline"
      >
        {chrome.breadcrumbGuides}
      </Link>
    </div>
  );
}
