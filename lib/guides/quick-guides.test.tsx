import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { describe, it } from "node:test";
import { NextIntlClientProvider } from "next-intl";
import { renderToStaticMarkup } from "react-dom/server";

import { generateMetadata } from "@/app/[locale]/(marketing)/guides/[slug]/page";
import sitemap from "@/app/sitemap";
import { QuickGuideArticle } from "@/components/guides/quick-guide-article";
import { getGuideArticle, guideChrome, listGuideArticles } from "@/lib/guides/catalog";
import { getClimateHub } from "@/lib/guides/hub";
import {
  guideArticleJsonLd,
  guideBreadcrumbJsonLd,
  guideFaqJsonLd,
} from "@/lib/guides/schema";
import { GUIDE_SLUGS, QUICK_GUIDE_SLUGS, isQuickGuidePath } from "@/lib/guides/types";

const BANNED = /beta|h\u00e0ng r\u00e0o/iu;
const LOCALES = ["vi", "en"] as const;

function render(slug: (typeof QUICK_GUIDE_SLUGS)[number], locale: "vi" | "en") {
  const article = getGuideArticle(slug, locale);
  return renderToStaticMarkup(
    <NextIntlClientProvider locale={locale} messages={{}} timeZone="Asia/Ho_Chi_Minh">
      <QuickGuideArticle
        article={article}
        quick={article.quick!}
        locale={locale}
        chrome={guideChrome(locale)}
        related={article.related.map((related) => getGuideArticle(related, locale))}
      />
    </NextIntlClientProvider>,
  );
}

describe("quick everyday-habit guides", () => {
  it("publishes the five Vietnamese slugs", () => {
    assert.deepEqual([...QUICK_GUIDE_SLUGS], [
      "bao-quan-my-pham",
      "mun-cam-mu-bao-hiem",
      "ong-nho-giot-serum",
      "mieng-dan-mun",
      "giay-tham-dau",
    ]);
    for (const slug of QUICK_GUIDE_SLUGS) {
      assert.ok(GUIDE_SLUGS.includes(slug));
      assert.ok(isQuickGuidePath(`/guides/${slug}`));
      assert.ok(existsSync(`public/og/guides/${slug}.png`), slug);
    }
    assert.equal(isQuickGuidePath("/guides/mun"), false);
    assert.equal(isQuickGuidePath("/guides"), false);
  });

  it("lists them first on the hub, as their own cluster", () => {
    for (const locale of LOCALES) {
      const [first] = getClimateHub(locale).clusters;
      assert.equal(first?.id, "habits");
      assert.deepEqual(
        first?.articles.map((article) => article.slug),
        [...QUICK_GUIDE_SLUGS],
      );
    }
  });

  it("puts all five URLs in the sitemap for both locales", () => {
    const urls = sitemap().map((entry) => entry.url);
    for (const slug of QUICK_GUIDE_SLUGS) {
      assert.ok(urls.some((url) => url.endsWith(`.vn/guides/${slug}`)), slug);
      assert.ok(urls.some((url) => url.endsWith(`/en/guides/${slug}`)), `en ${slug}`);
    }
  });

  it("has title, description, canonical and Open Graph metadata", async () => {
    for (const locale of LOCALES) {
      for (const slug of QUICK_GUIDE_SLUGS) {
        const article = getGuideArticle(slug, locale);
        const meta = await generateMetadata({ params: Promise.resolve({ locale, slug }) });
        const prefix = locale === "en" ? "/en" : "";

        assert.equal(meta.title, `${article.title} · DaDiary`);
        assert.ok(article.title.length <= 60, `${slug}/${locale} title too long`);
        assert.ok(article.description.length >= 100 && article.description.length <= 160, slug);
        assert.ok(String(meta.alternates?.canonical).endsWith(`${prefix}/guides/${slug}`));
        const openGraph = meta.openGraph as { type?: string; images?: { url: string }[] };
        assert.equal(openGraph.type, "article");
        assert.equal(openGraph.images?.[0]?.url, `/og/guides/${slug}.png`);
        assert.doesNotMatch(JSON.stringify(meta), BANNED);
      }
    }
  });

  it("emits Article, FAQ and breadcrumb JSON-LD", () => {
    for (const locale of LOCALES) {
      for (const slug of QUICK_GUIDE_SLUGS) {
        const article = getGuideArticle(slug, locale);
        const ld = guideArticleJsonLd(article, locale);
        assert.equal(ld["@type"], "Article");
        assert.equal(ld.headline, article.title);
        assert.equal(ld.datePublished, "2026-12-28");
        assert.ok(ld.url.endsWith(`/guides/${slug}`));
        assert.equal(ld.image.length, 1);
        assert.equal(guideFaqJsonLd(article).mainEntity.length, 2);
        assert.equal(
          guideBreadcrumbJsonLd(article, locale, guideChrome(locale)).itemListElement.length,
          3,
        );
      }
    }
  });

  it("keeps the do/avoid answer to three one-line bullets a side", () => {
    for (const locale of LOCALES) {
      for (const slug of QUICK_GUIDE_SLUGS) {
        const { summary } = getGuideArticle(slug, locale).quick!;
        assert.equal(summary.doItems.length, 3, slug);
        assert.equal(summary.avoidItems.length, 3, slug);
        for (const item of [...summary.doItems, ...summary.avoidItems]) {
          assert.ok(item.length <= 36, `${slug}/${locale} wraps on a phone: ${item}`);
        }
      }
    }
  });

  it("keeps the numbers from the approved posts and adds none", () => {
    const blob = (slug: (typeof QUICK_GUIDE_SLUGS)[number]) =>
      JSON.stringify([getGuideArticle(slug, "vi").quick, getGuideArticle(slug, "vi").faqs]);

    assert.match(blob("mun-cam-mu-bao-hiem"), /mỗi tuần/i);
    assert.match(blob("mieng-dan-mun"), /sáu đến tám tiếng/);
    assert.match(blob("giay-tham-dau"), /một đến hai lần/i);
    for (const article of listGuideArticles("vi").filter((a) => a.quick)) {
      assert.doesNotMatch(JSON.stringify(article.quick), /%|nghiên cứu/i, article.slug);
    }
  });

  it("renders the answer first, then links the checker and home, with no banned words", () => {
    for (const locale of LOCALES) {
      for (const slug of QUICK_GUIDE_SLUGS) {
        const article = getGuideArticle(slug, locale);
        const html = render(slug, locale);
        const prefix = locale === "en" ? "/en" : "";

        assert.ok(html.indexOf('data-testid="quick-do"') < html.indexOf('data-testid="quick-warning"'));
        assert.ok(html.indexOf('data-testid="quick-avoid"') < html.indexOf(article.quick!.why));
        assert.ok(html.includes(`href="${prefix}/tools/kiem-tra-dung-chung-my-pham"`), slug);
        assert.ok(html.includes(`href="${prefix || "/"}"`), slug);
        assert.doesNotMatch(html, BANNED);
        assert.doesNotMatch(
          JSON.stringify([article, guideArticleJsonLd(article, locale), guideFaqJsonLd(article)]),
          BANNED,
        );
      }
    }
  });
});
