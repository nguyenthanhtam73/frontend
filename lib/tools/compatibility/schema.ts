import { absoluteUrl, siteOrigin } from "@/lib/seo";

import { COMPATIBILITY_TOOL_PATH, TOOLS_INDEX_PATH, compatibilityToolCopy, toolLocale } from "./copy";

export function compatibilityWebAppJsonLd(locale: string) {
  const copy = compatibilityToolCopy(locale);
  return {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: copy.heading,
    description: copy.metaDescription,
    url: absoluteUrl(locale, COMPATIBILITY_TOOL_PATH),
    inLanguage: toolLocale(locale),
    applicationCategory: "HealthApplication",
    operatingSystem: "Web",
    isAccessibleForFree: true,
    offers: { "@type": "Offer", price: "0", priceCurrency: "VND" },
    publisher: { "@type": "Organization", name: "DaDiary", url: siteOrigin() },
  };
}

export function compatibilityFaqJsonLd(locale: string) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: compatibilityToolCopy(locale).faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: { "@type": "Answer", text: faq.answer },
    })),
  };
}

export function compatibilityBreadcrumbJsonLd(locale: string) {
  const copy = compatibilityToolCopy(locale);
  const crumbs = [
    { name: copy.breadcrumbHome, path: "" },
    { name: copy.breadcrumbTools, path: TOOLS_INDEX_PATH },
    { name: copy.breadcrumbTool, path: COMPATIBILITY_TOOL_PATH },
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
