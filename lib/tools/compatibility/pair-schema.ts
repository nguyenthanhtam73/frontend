import { DEFAULT_OG_IMAGE, absoluteUrl, siteOrigin } from "@/lib/seo";

import { COMPATIBILITY_TOOL_PATH, TOOLS_INDEX_PATH, compatibilityToolCopy, toolLocale } from "./copy";
import { pairContent } from "./pair-content";
import { getPairPage, type PairPageSlug } from "./pair-pages";

export function pairArticleJsonLd(slug: PairPageSlug, locale: string) {
  const page = getPairPage(slug);
  const content = pairContent(slug, locale);
  const url = absoluteUrl(locale, page.path);
  const organization = { "@type": "Organization", name: "DaDiary", url: siteOrigin() };
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: content.heading,
    description: content.description,
    inLanguage: toolLocale(locale),
    url,
    datePublished: page.datePublished,
    dateModified: page.dateModified,
    image: `${siteOrigin()}${DEFAULT_OG_IMAGE.url}`,
    author: organization,
    publisher: organization,
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
  };
}

export function pairFaqJsonLd(slug: PairPageSlug, locale: string) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: pairContent(slug, locale).faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: { "@type": "Answer", text: faq.answer },
    })),
  };
}

export function pairBreadcrumbJsonLd(slug: PairPageSlug, locale: string) {
  const copy = compatibilityToolCopy(locale);
  const page = getPairPage(slug);
  const crumbs = [
    { name: copy.breadcrumbHome, path: "" },
    { name: copy.breadcrumbTools, path: TOOLS_INDEX_PATH },
    { name: copy.breadcrumbTool, path: COMPATIBILITY_TOOL_PATH },
    { name: page.name, path: page.path },
  ];
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: crumbs.map((crumb, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: crumb.name,
      item: absoluteUrl(locale, crumb.path),
    })),
  };
}
