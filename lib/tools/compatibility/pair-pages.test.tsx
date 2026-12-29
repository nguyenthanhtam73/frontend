import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { NextIntlClientProvider } from "next-intl";
import { renderToStaticMarkup } from "react-dom/server";

import { generateMetadata, generateStaticParams } from "@/app/[locale]/(marketing)/tools/[pair]/page";
import { PairPageLinks } from "@/components/tools/pair-page-links";
import { PairPageView } from "@/components/tools/pair-page-view";
import { isSignupCta } from "@/lib/analytics/traffic";
import { LONG_GUIDE_SLUGS } from "@/lib/guides/types";
import { absoluteUrl, buildSitemapEntries } from "@/lib/seo";

import { COMPATIBILITY_TOOL_PATH } from "./copy";
import { checkCompatibility } from "./engine";
import { pairContent, pairResult } from "./pair-content";
import { PAIR_PAGE_SLUGS, getPairPage, listPairPages, pairPagesForGuide, type PairPageSlug } from "./pair-pages";
import { pairArticleJsonLd, pairBreadcrumbJsonLd, pairFaqJsonLd } from "./pair-schema";

const LOCALES = ["vi", "en"] as const;
const BANNED = /\bbeta\b|hàng rào/iu;

function render(slug: PairPageSlug, locale: "vi" | "en") {
  return renderToStaticMarkup(
    <NextIntlClientProvider locale={locale} messages={{}} timeZone="Asia/Ho_Chi_Minh">
      <PairPageView slug={slug} locale={locale} />
    </NextIntlClientProvider>,
  );
}

const text = (html: string) =>
  html
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ");

const everyPage = LOCALES.flatMap((locale) => PAIR_PAGE_SLUGS.map((slug) => ({ locale, slug })));

describe("ingredient pair pages", () => {
  it("uses flat /tools/<slug> paths that traffic tracking keeps apart", () => {
    assert.deepEqual(generateStaticParams(), PAIR_PAGE_SLUGS.map((pair) => ({ pair })));
    for (const { path } of listPairPages()) {
      // The slug rule of the backend's NormalizePath; anything else becomes /other.
      assert.match(path, /^\/tools\/[a-z0-9]+(-[a-z0-9]+)*$/);
      assert.ok(path.split("/")[2]!.length <= 64);
    }
  });

  it("server-renders the answer, then the table's verdict, reason and routine", () => {
    for (const { locale, slug } of everyPage) {
      const { a, b } = getPairPage(slug);
      const table = checkCompatibility(a, b, locale);
      const shown = pairResult(slug, locale);
      const html = render(slug, locale);
      const body = text(html);
      const where = `${locale}/${slug}`;

      assert.ok(html.indexOf('data-testid="pair-answer"') < html.indexOf('data-testid="compatibility-result"'), where);
      assert.ok(html.includes(`data-level="${table.level}"`), where);
      for (const line of [table.label, shown.summary, table.why, pairContent(slug, locale).answer.headline]) {
        assert.ok(body.includes(line), `${where}: ${line}`);
      }
      assert.ok(html.includes('data-testid="compatibility-order"'), where);
      assert.ok(html.includes('data-testid="compatibility-cautions"'), where);
      assert.doesNotMatch(body, BANNED, where);
    }
  });

  it("states the retinoid pregnancy rule next to the answer and in the card", () => {
    for (const { locale, slug } of everyPage) {
      if (getPairPage(slug).a !== "retinol") continue;
      const pregnancy = locale === "vi" ? /mang thai/i : /pregnant/i;
      assert.match(pairContent(slug, locale).answer.safety ?? "", pregnancy, `${locale}/${slug}`);
      assert.match(text(render(slug, locale).split('data-testid="compatibility-cautions"')[1]!), pregnancy);
    }
  });

  it("names adapalene, not retinol, and calls it a medicine", () => {
    for (const locale of LOCALES) {
      const result = pairResult("adapalene-va-b5", locale);
      assert.match(result.summary, /adapalene/i);
      assert.doesNotMatch(result.summary, /retinol/i);
      const steps = result.order.flatMap((block) => block.steps);
      assert.ok(steps.includes("Adapalene") && !steps.includes("Retinol"));

      // Up to the related-pair links, which rightly name other pages.
      const body = text(render("adapalene-va-b5", locale).split('data-testid="pair-points"')[0]!);
      assert.match(body, locale === "vi" ? /Adapalene là thuốc/ : /Adapalene is a retinoid medicine/);
      assert.match(body, locale === "vi" ? /dược sĩ hoặc bác sĩ/ : /pharmacist or doctor/);
      // The only «Retinol» left is the table's safety notes, which name the whole family.
      assert.doesNotMatch(body.replace(/Retinol \/ Adapalene|retinol or adapalene/g, ""), /Retinol/i);
    }
  });

  it("gives every pair its own copy", () => {
    for (const locale of LOCALES) {
      const lines = PAIR_PAGE_SLUGS.flatMap((slug) => {
        const content = pairContent(slug, locale);
        assert.equal(content.points.length, 3, slug);
        assert.ok(content.faqs.length >= 2 && content.faqs.length <= 3, slug);
        return [
          content.metaTitle,
          content.description,
          content.heading,
          content.answer.text,
          content.pointsHeading,
          ...content.points.flatMap((point) => [point.title, point.text]),
          ...content.faqs.flatMap((faq) => [faq.question, faq.answer]),
        ];
      });
      assert.deepEqual(lines.filter((line, index) => lines.indexOf(line) !== index), []);
    }
  });

  it("has a unique title, description, canonical and hreflang", async () => {
    const titles = new Set<string>();
    const descriptions = new Set<string>();
    for (const { locale, slug } of everyPage) {
      const meta = await generateMetadata({ params: Promise.resolve({ locale, pair: slug }) });
      const content = pairContent(slug, locale);
      titles.add(String(meta.title));
      descriptions.add(String(meta.description));
      assert.ok(content.metaTitle.length <= 65, `${slug}/${locale} title: ${content.metaTitle.length}`);
      assert.ok(
        content.description.length >= 100 && content.description.length <= 160,
        `${slug}/${locale} description: ${content.description.length}`,
      );
      const path = getPairPage(slug).path;
      assert.equal(meta.alternates?.canonical, absoluteUrl(locale, path));
      assert.equal(meta.alternates?.languages?.vi, absoluteUrl("vi", path));
      assert.equal(meta.alternates?.languages?.en, absoluteUrl("en", path));
    }
    assert.equal(titles.size, everyPage.length);
    assert.equal(descriptions.size, everyPage.length);
  });

  it("emits Article, FAQ and breadcrumb JSON-LD that matches the page", () => {
    for (const { locale, slug } of everyPage) {
      const url = absoluteUrl(locale, getPairPage(slug).path);
      const article = pairArticleJsonLd(slug, locale);
      assert.equal(article.url, url);
      assert.equal(article.dateModified, getPairPage(slug).dateModified);
      const body = text(render(slug, locale));
      for (const question of pairFaqJsonLd(slug, locale).mainEntity) {
        assert.ok(body.includes(question.name) && body.includes(question.acceptedAnswer.text), question.name);
      }
      assert.equal(pairBreadcrumbJsonLd(slug, locale).itemListElement.at(-1)?.item, url);
    }
  });

  it("lists both locales in the sitemap with the page's own date", () => {
    const entries = buildSitemapEntries();
    for (const { locale, slug } of everyPage) {
      const page = getPairPage(slug);
      const entry = entries.find((item) => item.url === absoluteUrl(locale, page.path));
      assert.equal(entry?.lastModified, page.dateModified, `${locale}/${slug}`);
    }
  });

  it("links to the tool, related pairs and guides, with a tracked signup CTA", () => {
    for (const { locale, slug } of everyPage) {
      const page = getPairPage(slug);
      const html = render(slug, locale);
      const prefix = locale === "en" ? "/en" : "";
      const hrefs = [...html.matchAll(/href="([^"]+)"/g)].map((match) => match[1]!.replace(/&amp;/g, "&"));

      assert.ok(hrefs.includes(`${prefix}${COMPATIBILITY_TOOL_PATH}`), slug);
      for (const related of page.related) assert.ok(hrefs.includes(`${prefix}${getPairPage(related).path}`), related);
      for (const guide of page.guides) assert.ok(hrefs.includes(`${prefix}/guides/${guide}`), guide);
      assert.ok(
        hrefs.some((href) => isSignupCta({ getAttribute: (name: string) => (name === "href" ? href : null) } as Element)),
        `${slug}: no tracked signup link`,
      );
    }
  });

  it("is reachable from another pair and from long guides", () => {
    const related = new Set(listPairPages().flatMap((page) => page.related));
    assert.deepEqual([...related].sort(), [...PAIR_PAGE_SLUGS].sort());
    for (const page of listPairPages()) {
      assert.ok(!page.related.includes(page.slug), page.slug);
      for (const guide of page.guides) {
        assert.ok((LONG_GUIDE_SLUGS as readonly string[]).includes(guide), guide);
        assert.ok(pairPagesForGuide(guide).some((linked) => linked.slug === page.slug), guide);
      }
    }
  });

  it("renders a link row with the verdict for each pair", () => {
    const html = renderToStaticMarkup(
      <NextIntlClientProvider locale="vi" messages={{}} timeZone="Asia/Ho_Chi_Minh">
        <PairPageLinks pages={listPairPages()} locale="vi" />
      </NextIntlClientProvider>,
    );
    assert.equal(html.match(/href="\/tools\//g)?.length, PAIR_PAGE_SLUGS.length);
    assert.match(text(html), /Retinol \+ BHA Dùng cách ngày/);
  });
});
