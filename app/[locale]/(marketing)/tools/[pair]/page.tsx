import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";

import { PairPageView } from "@/components/tools/pair-page-view";
import { DEFAULT_OG_IMAGE, pageSocialMetadata } from "@/lib/seo";
import { pairContent } from "@/lib/tools/compatibility/pair-content";
import { PAIR_PAGE_SLUGS, getPairPage, isPairPageSlug } from "@/lib/tools/compatibility/pair-pages";
import { pairArticleJsonLd, pairBreadcrumbJsonLd, pairFaqJsonLd } from "@/lib/tools/compatibility/pair-schema";

type Props = { params: Promise<{ locale: string; pair: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return PAIR_PAGE_SLUGS.map((pair) => ({ pair }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, pair } = await params;
  if (!isPairPageSlug(pair)) {
    return { robots: { index: false, follow: false } };
  }
  const page = getPairPage(pair);
  const content = pairContent(pair, locale);
  return pageSocialMetadata({
    title: content.metaTitle,
    description: content.description,
    locale,
    path: page.path,
    images: [{ ...DEFAULT_OG_IMAGE, alt: content.heading }],
    ogType: "article",
    publishedTime: page.datePublished,
    modifiedTime: page.dateModified,
  });
}

export default async function PairPage({ params }: Props) {
  const { locale, pair } = await params;
  setRequestLocale(locale);
  if (!isPairPageSlug(pair)) notFound();

  const jsonLd = [
    pairArticleJsonLd(pair, locale),
    pairFaqJsonLd(pair, locale),
    pairBreadcrumbJsonLd(pair, locale),
  ];

  return (
    <>
      {jsonLd.map((data) => (
        <script
          key={data["@type"]}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }}
        />
      ))}
      <PairPageView slug={pair} locale={locale} />
    </>
  );
}
