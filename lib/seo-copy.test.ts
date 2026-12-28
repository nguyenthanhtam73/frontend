import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { guideChrome, listGuideArticles } from "@/lib/guides/catalog";
import { getClimateHub } from "@/lib/guides/hub";
import {
  climateHubFaqJsonLd,
  climateHubJsonLd,
  guideArticleJsonLd,
  guideBreadcrumbJsonLd,
  guideFaqJsonLd,
  guidesIndexBreadcrumbJsonLd,
  guidesIndexCollectionJsonLd,
} from "@/lib/guides/schema";
import { DEFAULT_OG_IMAGE } from "@/lib/seo";
import { compatibilityToolCopy } from "@/lib/tools/compatibility/copy";
import en from "@/messages/en.json";
import vi from "@/messages/vi.json";

const LAUNCH_LABEL = /beta/i;

describe("public SEO metadata", () => {
  for (const [locale, messages] of [["vi", vi], ["en", en]] as const) {
    it(`has no «Beta» in ${locale} titles, descriptions or JSON-LD`, () => {
      const chrome = guideChrome(locale);
      const hub = getClimateHub(locale);
      const articles = listGuideArticles(locale);
      const tool = compatibilityToolCopy(locale);
      const { root, pricingPage, privacyPage, termsPage, deleteAccountPage, login, register } =
        messages.metadata;

      const blob = JSON.stringify([
        DEFAULT_OG_IMAGE,
        { root, pricingPage, privacyPage, termsPage, deleteAccountPage, login, register },
        // Home and pricing JSON-LD read these message blocks.
        messages.howItWorks,
        messages.landingFaq,
        // Values only: the `answerBeta` key name is not published.
        ...[messages.pricing.faq.q1, messages.pricing.faq.q2, messages.pricing.faq.q3, messages.pricing.faq.q4].map(
          Object.values,
        ),
        [chrome.indexTitle, chrome.indexDescription, hub.title, hub.description],
        articles.map((article) => [article.title, article.description, article.ogImage.alt]),
        guidesIndexCollectionJsonLd(locale, chrome, articles),
        guidesIndexBreadcrumbJsonLd(locale, chrome),
        climateHubJsonLd(hub, locale),
        climateHubFaqJsonLd(hub),
        articles.map((article) => [
          guideArticleJsonLd(article, locale),
          guideFaqJsonLd(article),
          guideBreadcrumbJsonLd(article, locale, chrome),
        ]),
        [tool.metaTitle, tool.metaDescription, tool.ogImageAlt, tool.toolsMetaTitle, tool.toolsMetaDescription],
        tool.faqs,
      ]);

      assert.doesNotMatch(blob, LAUNCH_LABEL);
    });
  }
});
