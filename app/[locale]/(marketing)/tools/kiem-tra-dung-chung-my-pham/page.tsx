import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";

import { CompatibilityTool } from "@/components/tools/compatibility-tool";
import { PairPageLinks } from "@/components/tools/pair-page-links";
import { Link } from "@/i18n/navigation";
import { getGuideArticle, guideChrome } from "@/lib/guides/catalog";
import { DEFAULT_OG_IMAGE, pageSocialMetadata } from "@/lib/seo";
import {
  COMPATIBILITY_TOOL_PATH,
  TOOLS_INDEX_PATH,
  compatibilityToolCopy,
} from "@/lib/tools/compatibility/copy";
import { listPairPages } from "@/lib/tools/compatibility/pair-pages";
import {
  compatibilityBreadcrumbJsonLd,
  compatibilityFaqJsonLd,
  compatibilityWebAppJsonLd,
} from "@/lib/tools/compatibility/schema";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const copy = compatibilityToolCopy(locale);
  return pageSocialMetadata({
    title: copy.metaTitle,
    description: copy.metaDescription,
    locale,
    path: COMPATIBILITY_TOOL_PATH,
    images: [{ ...DEFAULT_OG_IMAGE, alt: copy.ogImageAlt }],
  });
}

const RELATED_GUIDES = ["retinol-cho-nguoi-moi", "kich-ung-adapalene", "routine-cham-da"] as const;

const crumbClass = "underline-offset-4 hover:text-foreground hover:underline";

export default async function CompatibilityToolPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const copy = compatibilityToolCopy(locale);
  const related = [
    { href: "/guides", label: guideChrome(locale).indexHeading },
    ...RELATED_GUIDES.map((slug) => {
      const article = getGuideArticle(slug, locale);
      return { href: article.path, label: article.title };
    }),
  ];
  const pairsHeading = locale === "en" ? "Popular pairs, explained" : "Giải thích từng cặp phổ biến";
  const jsonLd = [
    compatibilityWebAppJsonLd(locale),
    compatibilityFaqJsonLd(locale),
    compatibilityBreadcrumbJsonLd(locale),
  ];

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-3 sm:px-6 sm:py-14">
      {jsonLd.map((data) => (
        <script
          key={data["@type"]}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }}
        />
      ))}
      <nav aria-label="Breadcrumb" className="mb-2 text-xs text-muted-foreground sm:mb-6">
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
          <li className="text-foreground/80">{copy.breadcrumbTool}</li>
        </ol>
      </nav>

      {/* Phones drop the kicker and intro so the picker starts on the first screen. */}
      <header className="text-center sm:space-y-3">
        <p className="hidden text-xs font-semibold uppercase tracking-[0.16em] text-primary sm:block">
          {copy.kicker}
        </p>
        <h1 className="text-balance text-xl font-semibold tracking-tight sm:text-4xl">{copy.heading}</h1>
        <p className="sr-only text-pretty text-base leading-relaxed text-muted-foreground sm:not-sr-only">
          {copy.intro}
        </p>
      </header>

      <div className="mt-4 sm:mt-8">
        <CompatibilityTool locale={locale} />
      </div>

      <nav className="mt-12" aria-label={pairsHeading}>
        <h2 className="text-xl font-semibold tracking-tight">{pairsHeading}</h2>
        <PairPageLinks pages={listPairPages()} locale={locale} className="mt-4" />
      </nav>

      <section className="mt-12 space-y-4 border-t border-border/60 pt-10">
        <h2 className="text-xl font-semibold tracking-tight">{copy.faqHeading}</h2>
        <dl className="divide-y divide-border/60 rounded-2xl border border-border/70">
          {copy.faqs.map((faq) => (
            <div key={faq.question} className="px-4 py-4 sm:px-5">
              <dt className="text-sm font-semibold">{faq.question}</dt>
              <dd className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{faq.answer}</dd>
            </div>
          ))}
        </dl>
      </section>

      <nav className="mt-10 space-y-2" aria-label={copy.relatedHeading}>
        <p className="text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">
          {copy.relatedHeading}
        </p>
        <ul className="space-y-2">
          {related.map((link) => (
            <li key={link.href}>
              <Link
                href={link.href}
                className="text-sm font-medium text-primary underline-offset-4 hover:underline"
              >
                {link.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
