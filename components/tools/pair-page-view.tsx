import { ArrowRight, ChevronDown, ShieldAlert } from "lucide-react";

import { CompatibilityCta } from "@/components/tools/compatibility-cta";
import { CompatibilityResultCard } from "@/components/tools/compatibility-result-card";
import { PairPageLinks } from "@/components/tools/pair-page-links";
import { Link } from "@/i18n/navigation";
import { getGuideArticle } from "@/lib/guides/catalog";
import { COMPATIBILITY_TOOL_PATH, TOOLS_INDEX_PATH } from "@/lib/tools/compatibility/copy";
import { pairCardCopy, pairContent, pairResult } from "@/lib/tools/compatibility/pair-content";
import { getPairPage, type PairPageSlug } from "@/lib/tools/compatibility/pair-pages";

const LABELS = {
  vi: {
    answer: "Trả lời nhanh",
    faq: "Hỏi nhanh",
    related: "Cặp liên quan",
    guides: "Hướng dẫn liên quan",
    tool: "Kiểm tra cặp khác",
  },
  en: {
    answer: "Short answer",
    faq: "Quick questions",
    related: "Related pairs",
    guides: "Related guides",
    tool: "Check another pair",
  },
} as const;

const crumbClass = "underline-offset-4 hover:text-foreground hover:underline";

export function PairPageView({ slug, locale }: { slug: PairPageSlug; locale: string }) {
  const page = getPairPage(slug);
  const content = pairContent(slug, locale);
  const copy = pairCardCopy(slug, locale);
  const labels = LABELS[locale === "en" ? "en" : "vi"];

  return (
    <article data-testid="pair-page" className="mx-auto w-full max-w-2xl px-4 py-4 sm:px-6 sm:py-14">
      <nav aria-label="Breadcrumb" className="mb-3 text-xs text-muted-foreground sm:mb-6">
        <ol className="flex flex-wrap items-center gap-1.5">
          <li>
            <Link href="/" className={crumbClass}>
              {copy.breadcrumbHome}
            </Link>
          </li>
          <li aria-hidden>/</li>
          <li>
            <Link href={TOOLS_INDEX_PATH} className={crumbClass}>
              {copy.breadcrumbTools}
            </Link>
          </li>
          <li aria-hidden>/</li>
          <li>
            <Link href={COMPATIBILITY_TOOL_PATH} className={crumbClass}>
              {copy.breadcrumbTool}
            </Link>
          </li>
        </ol>
      </nav>

      <header>
        <h1 className="text-balance text-2xl font-semibold leading-tight tracking-tight sm:text-4xl">
          {content.heading}
        </h1>
        <section
          data-testid="pair-answer"
          aria-label={labels.answer}
          className="mt-3 rounded-2xl border border-primary/30 bg-primary/[0.07] px-4 py-3"
        >
          <p className="text-lg font-bold leading-snug">{content.answer.headline}</p>
          <p className="mt-1 text-sm leading-relaxed">{content.answer.text}</p>
          {content.answer.safety ? (
            <p className="mt-2 flex gap-2 text-sm font-medium leading-snug text-rose-800 dark:text-rose-200">
              <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
              {content.answer.safety}
            </p>
          ) : null}
        </section>
      </header>

      <div className="mt-4 space-y-3">
        <CompatibilityResultCard title={page.name} result={pairResult(slug, locale)} copy={copy} />
        <CompatibilityCta copy={copy} />
      </div>

      <section data-testid="pair-points" className="mt-8">
        <h2 className="text-lg font-semibold tracking-tight">{content.pointsHeading}</h2>
        <ul className="mt-3 space-y-2">
          {content.points.map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex gap-3 rounded-2xl border border-border/70 bg-card px-4 py-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <Icon className="size-5" aria-hidden />
              </span>
              <div className="min-w-0">
                <h3 className="text-sm font-semibold">{title}</h3>
                <p className="text-sm leading-relaxed text-muted-foreground">{text}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section data-testid="pair-faq" className="mt-8">
        <h2 className="text-lg font-semibold tracking-tight">{labels.faq}</h2>
        <div className="mt-3 divide-y divide-border/60 rounded-2xl border border-border/70">
          {content.faqs.map((faq) => (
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

      <nav className="mt-8" aria-label={labels.related}>
        <h2 className="text-lg font-semibold tracking-tight">{labels.related}</h2>
        <PairPageLinks pages={page.related.map(getPairPage)} locale={locale} className="mt-3" />
        <Link
          href={COMPATIBILITY_TOOL_PATH}
          className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-primary/40 px-4 py-2 text-sm font-semibold text-primary hover:bg-primary/10"
        >
          {labels.tool}
          <ArrowRight className="size-4 shrink-0" aria-hidden />
        </Link>
      </nav>

      <nav data-testid="pair-guides" className="mt-8 border-t border-border/60 pt-6" aria-label={labels.guides}>
        <p className="text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">{labels.guides}</p>
        <ul className="mt-2">
          {page.guides.map((guide) => {
            const article = getGuideArticle(guide, locale);
            return (
              <li key={guide}>
                <Link
                  href={article.path}
                  className="inline-flex min-h-9 items-center text-sm font-medium text-primary underline-offset-4 hover:underline"
                >
                  {article.title}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </article>
  );
}
