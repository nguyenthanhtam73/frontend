import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { describe, it } from "node:test";
import { NextIntlClientProvider } from "next-intl";
import { renderToStaticMarkup } from "react-dom/server";

import { generateMetadata } from "@/app/[locale]/(marketing)/guides/[slug]/page";
import { VisualGuideArticle } from "@/components/guides/visual-guide-article";
import { isSignupCta } from "@/lib/analytics/traffic";
import { getGuideArticle, guideChrome } from "@/lib/guides/catalog";
import { listGuideFigures } from "@/lib/guides/figures";
import { guideArticleJsonLd, guideBreadcrumbJsonLd, guideFaqJsonLd } from "@/lib/guides/schema";
import { getClimateHub } from "@/lib/guides/hub";
import { GUIDE_SLUGS, LONG_GUIDE_SLUGS, type GuideSlug } from "@/lib/guides/types";
import { countGuideWords } from "@/lib/guides/word-count";
import { absoluteUrl, buildSitemapEntries } from "@/lib/seo";
import { pairContent } from "@/lib/tools/compatibility/pair-content";

/** Add a slug here when its guide moves to the visual layout. */
const VISUAL: Partial<
  Record<
    GuideSlug,
    {
      published: string;
      modified: string;
      /** In-article guide links the copy had before the rewrite. */
      links: GuideSlug[];
      /** In-article links into the app, on top of the two signup buttons. */
      appLinks?: Array<"/onboarding" | "/check-in">;
      /** Safety points that must survive any edit. */
      safety: { vi: RegExp[]; en: RegExp[] };
    }
  >
> = {
  "da-dau": {
    published: "2026-08-16",
    modified: "2026-12-30",
    links: ["da-dau-van-phong", "retinol-cho-nguoi-moi"],
    safety: {
      vi: [/2–3 đêm/, /sưng lan/, /sốt/, /để lại sẹo/, /ngưng hoạt chất/, /hỏi bác sĩ trước/],
      en: [/2–3 nights/, /spreading swelling/, /fever/, /Scars/, /stop actives/, /Ask your doctor first/],
    },
  },
  mun: {
    published: "2026-08-16",
    modified: "2026-12-30",
    links: ["tham-mun", "kem-chong-nang", "mun-an", "retinol-cho-nguoi-moi", "kich-ung-adapalene"],
    safety: {
      vi: [/Không nặn/, /2–3 đêm/, /bạc màu vải/, /isotretinoin/, /sưng lan/, /để lại sẹo/, /thuốc mới/, /theo đơn/],
      en: [/pick/i, /2–3 nights/, /bleach fabric/, /isotretinoin/, /spreading swelling/, /Scars/, /new medicine/, /prescribed/],
    },
  },
  "retinol-cho-nguoi-moi": {
    published: "2026-09-05",
    modified: "2026-12-30",
    links: ["da-nhay-cam", "mun", "routine-cham-da", "tham-mun"],
    safety: {
      vi: [/mang thai/, /cho con bú/, /theo đơn/, /2–3 đêm/, /khó thở/, /mắt, môi, cánh mũi/, /ngưng retinol/, /mụn nang/i],
      en: [/Pregnant/, /breastfeeding/, /prescri/, /2–3 nights/, /trouble breathing/, /eyes, lips/, /stop retinol/, /cysts/i],
    },
  },
  "kem-chong-nang": {
    published: "2026-08-16",
    modified: "2026-12-30",
    links: ["da-dau-van-phong"],
    safety: {
      vi: [/2–3 ngày/, /khó thở/, /mụn nước/, /đi khám/, /dược sĩ/, /đắp acid/],
      en: [/2–3 days/, /trouble breathing/, /blisters/, /see a doctor/, /pharmacist/, /acids on skin/],
    },
  },
  "routine-cham-da": {
    published: "2026-08-16",
    modified: "2026-12-30",
    links: ["kem-chong-nang"],
    safety: {
      vi: [/2–3 đêm/, /sưng lan/, /để lại sẹo/, /Nổi ban/, /quay về 3 bước/, /Bác sĩ đã kê kem/],
      en: [/2–3 nights/, /spreading swelling/, /scars/, /A rash/, /back to three steps/, /doctor prescribed/],
    },
  },
  "tham-mun": {
    published: "2026-09-05",
    modified: "2026-12-30",
    links: ["tham-vs-nam", "kem-chong-nang"],
    safety: {
      vi: [/2–3 đêm/, /không nặn/i, /không chà/i, /theo đơn/, /mụn nang/, /sẹo/, /ngứa nhiều/, /không chẩn đoán/],
      en: [/2–3 nights/, /no picking/i, /no scrubbing/i, /prescribed/, /cysts/, /scars/i, /itches a lot/, /not a diagnosis/],
    },
  },
  "mun-an": {
    published: "2026-09-06",
    modified: "2026-12-30",
    links: ["mun", "da-dau", "routine-cham-da", "kich-ung-adapalene"],
    appLinks: ["/onboarding", "/check-in"],
    safety: {
      vi: [/2–3 đêm/, /theo đơn/, /ngưng BHA/, /sưng lan/, /sốt/, /[Ss]ẹo/, /thuốc mới/, /isotretinoin/, /đừng nặn/i],
      en: [/2–3 nights/, /prescri/, /stop BHA/, /spreading swelling/, /fever/, /[Ss]cars/, /new medicine/, /isotretinoin/, /no picking/],
    },
  },
  "kich-ung-adapalene": {
    published: "2026-09-06",
    modified: "2026-12-30",
    links: ["retinol-cho-nguoi-moi", "mun-an", "da-nhay-cam", "routine-cham-da", "kem-chong-nang"],
    appLinks: ["/onboarding", "/check-in"],
    safety: {
      vi: [/là thuốc/i, /hỏi trước khi tự ngưng/, /theo đơn/, /khó thở/, /môi phù/, /cấp cứu/, /sốt/, /Mắt sưng/, /đẩy mụn/],
      en: [/medicine/, /ask before you pause/, /prescri/, /trouble breathing/, /puffy lips/, /urgent care/, /fever/, /Swollen eyes/, /purg/],
    },
  },
  "da-nhay-cam": {
    published: "2026-09-05",
    modified: "2026-12-30",
    links: ["da-kho", "mun", "kich-ung-adapalene", "retinol-cho-nguoi-moi"],
    safety: {
      vi: [/2–3 đêm/, /theo đơn/, /khó thở/, /cấp cứu/, /mụn nước/, /nhìn mờ/, /sẹo/, /ngưng dùng/, /rosacea/, /mặt nạ đất sét/],
      en: [/2–3 nights/, /prescription/, /trouble breathing/, /emergency/, /blisters/, /blurred vision/, /scars/, /wash it off, stop/, /rosacea/, /clay masks/],
    },
  },
};

const SLUGS = Object.keys(VISUAL) as GuideSlug[];
const LOCALES = ["vi", "en"] as const;
const BANNED = /beta|h\u00e0ng r\u00e0o/iu;
const every = SLUGS.flatMap((slug) => LOCALES.map((locale) => ({ slug, locale })));

function render(slug: GuideSlug, locale: "vi" | "en") {
  const article = getGuideArticle(slug, locale);
  return renderToStaticMarkup(
    <NextIntlClientProvider locale={locale} messages={{}} timeZone="Asia/Ho_Chi_Minh">
      <VisualGuideArticle
        article={article}
        visual={article.visual!}
        locale={locale}
        chrome={guideChrome(locale)}
        related={article.related.map((related) => getGuideArticle(related, locale))}
      />
    </NextIntlClientProvider>,
  );
}

const text = (html: string) =>
  html
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&gt;/g, ">")
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"');

const plain = (value: string) => value.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");

describe("compact visual guides", () => {
  it("lists exactly the guides that use the visual layout", () => {
    const actual = LONG_GUIDE_SLUGS.filter((slug) => getGuideArticle(slug, "vi").visual);
    assert.deepEqual([...actual].sort(), [...SLUGS].sort());
    for (const { slug, locale } of every) {
      const article = getGuideArticle(slug, locale);
      assert.ok(article.visual, `${slug}/${locale}`);
      assert.equal(article.sections.length, 0, `${slug}/${locale}`);
    }
  });

  it("keeps URLs and publish dates, and moves lastmod with dateModified", () => {
    const entries = buildSitemapEntries();
    for (const { slug, locale } of every) {
      const article = getGuideArticle(slug, locale);
      const { published, modified } = VISUAL[slug]!;
      assert.equal(article.path, `/guides/${slug}`);
      assert.equal(article.datePublished, published, slug);
      assert.equal(article.dateModified, modified, slug);
      const entry = entries.find((item) => item.url === absoluteUrl(locale, article.path));
      assert.equal(entry?.lastModified, modified, `${locale}/${slug}`);
    }
  });

  it("keeps titles, descriptions and summaries phone-sized", async () => {
    for (const { slug, locale } of every) {
      const article = getGuideArticle(slug, locale);
      const where = `${slug}/${locale}`;
      const meta = await generateMetadata({ params: Promise.resolve({ locale, slug }) });
      assert.equal(meta.title, `${article.title} · DaDiary`);
      assert.ok(article.title.length <= 65, `${where} title: ${article.title.length}`);
      assert.ok(article.description.length >= 100 && article.description.length <= 160, where);
      const { summary } = article.visual!;
      assert.equal(summary.doItems.length, 3, where);
      assert.equal(summary.avoidItems.length, 3, where);
      for (const item of [...summary.doItems, ...summary.avoidItems]) {
        assert.ok(item.length <= 36, `${where} wraps on a phone: ${item}`);
      }
      const words = countGuideWords(article);
      assert.ok(words >= 550 && words <= 1100, `${where} word count ${words}`);
      assert.ok(article.faqs.length >= 4, where);
      const figures = listGuideFigures(article);
      assert.ok(figures.length >= 1, where);
      for (const image of figures) assert.ok(existsSync(`public${image.src}`), image.src);
    }
  });

  it("server-renders every block, with the answer first", () => {
    for (const { slug, locale } of every) {
      const article = getGuideArticle(slug, locale);
      const visual = article.visual!;
      const html = render(slug, locale);
      const body = text(html);
      const where = `${slug}/${locale}`;
      const lines = [
        article.title,
        article.lede,
        visual.caution ?? "",
        ...visual.summary.doItems,
        ...visual.summary.avoidItems,
        ...visual.sections.flatMap((section) => [
          section.heading,
          section.intro ?? "",
          ...[...(section.steps ?? []), ...(section.cards ?? [])].flatMap((item) => [item.title, item.detail]),
          ...(section.checklist ?? []),
        ]),
        ...visual.safety.stop,
        ...visual.safety.doctor,
        visual.safety.note ?? "",
        visual.cta.heading,
        visual.cta.body,
        ...article.faqs.flatMap((faq) => [faq.question, faq.answer]),
      ];
      for (const line of lines) assert.ok(body.includes(plain(line)), `${where}: ${line}`);
      assert.doesNotMatch(body, /\]\(\//, where);
      const first = html.indexOf('data-testid="guide-do"');
      assert.ok(first > 0 && first < html.indexOf(visual.sections[0]!.heading), where);
      assert.ok(html.indexOf('data-testid="guide-avoid"') < html.indexOf('data-testid="guide-safety"'), where);
    }
  });

  it("keeps the safety points", () => {
    for (const { slug, locale } of every) {
      const body = text(render(slug, locale));
      for (const point of VISUAL[slug]!.safety[locale]) assert.match(body, point, `${slug}/${locale}`);
    }
  });

  it("keeps internal links and both tracked signup CTAs", () => {
    for (const { slug, locale } of every) {
      const article = getGuideArticle(slug, locale);
      const html = render(slug, locale);
      const prefix = locale === "en" ? "/en" : "";
      const hrefs = [...html.matchAll(/href="([^"]+)"/g)].map((match) => match[1]!);
      for (const target of [...VISUAL[slug]!.links, ...article.related, "da-nong-am"]) {
        assert.ok(hrefs.includes(`${prefix}/guides/${target}`), `${slug}/${locale} lost ${target}`);
      }
      for (const target of VISUAL[slug]!.appLinks ?? []) {
        assert.ok(hrefs.includes(`${prefix}${target}`), `${slug}/${locale} lost ${target}`);
      }
      assert.ok(hrefs.includes(`${prefix}/tools/kiem-tra-dung-chung-my-pham`), slug);
      const signups = [...html.matchAll(/<a [^>]*data-signup-cta=""[^>]*>/g)];
      assert.equal(signups.length, 2, `${slug}/${locale} signup CTAs`);
      assert.ok(isSignupCta({ getAttribute: (name: string) => (name === "data-signup-cta" ? "" : null) } as Element));
    }
  });

  it("emits Article, FAQ and breadcrumb JSON-LD without markdown", () => {
    for (const { slug, locale } of every) {
      const article = getGuideArticle(slug, locale);
      const ld = guideArticleJsonLd(article, locale);
      const faq = guideFaqJsonLd(article);
      assert.equal(ld.headline, article.title);
      assert.equal(ld.dateModified, article.dateModified);
      assert.equal(ld.image.length, 1 + listGuideFigures(article).length);
      assert.equal(faq.mainEntity.length, article.faqs.length);
      assert.doesNotMatch(JSON.stringify(faq), /\]\(\//);
      assert.equal(guideBreadcrumbJsonLd(article, locale, guideChrome(locale)).itemListElement.length, 3);
      assert.doesNotMatch(JSON.stringify([article, ld, faq]), BANNED);
    }
  });
});

describe("retinoid pregnancy wording", () => {
  const RETINOL = {
    vi: "Đang mang thai, cho con bú hoặc chuẩn bị có thai: không dùng retinol.",
    en: "Pregnant, breastfeeding or planning to be: do not use retinol.",
  };
  const ADAPALENE = {
    vi: "Đang mang thai, cho con bú hoặc chuẩn bị có thai: không dùng adapalene hay retinol.",
    en: "Pregnant, breastfeeding or planning to be: do not use adapalene or retinol.",
  };
  /** A slug in a link is not a mention: only words a reader sees count. */
  const mentionsAdapalene = (copy: unknown) =>
    /adapalene/i.test(JSON.stringify(copy).replaceAll("kich-ung-adapalene", ""));

  it("tells every guide that names adapalene not to use it in pregnancy", () => {
    for (const locale of LOCALES) {
      const named = GUIDE_SLUGS.filter((slug) => mentionsAdapalene(getGuideArticle(slug, locale)));
      assert.deepEqual(
        [...named].sort(),
        ["da-nhay-cam", "kich-ung-adapalene", "mun", "mun-an", "tham-mun", "tham-vs-nam"],
      );
      for (const slug of named) {
        assert.ok(JSON.stringify(getGuideArticle(slug, locale)).includes(ADAPALENE[locale]), `${slug}/${locale}`);
      }
      const { clusters, ...hub } = getClimateHub(locale);
      assert.ok(clusters.length > 0 && mentionsAdapalene(hub));
      assert.ok(hub.howToPickParagraphs.join(" ").includes(ADAPALENE[locale]), `hub/${locale}`);
    }
  });

  it("matches the ingredient check tool's wording", () => {
    for (const locale of LOCALES) {
      const tool = pairContent("retinol-va-bha", locale).answer.safety!;
      assert.equal(tool.replace("Retinol", "retinol"), RETINOL[locale]);
    }
  });

  it("says do not use retinol in the beginner guide, with no ask-first variant", () => {
    for (const locale of LOCALES) {
      const { visual } = getGuideArticle("retinol-cho-nguoi-moi", locale);
      assert.ok(visual!.caution!.startsWith(RETINOL[locale]));
      assert.ok(visual!.safety.stop.includes(RETINOL[locale]));
      assert.doesNotMatch(visual!.safety.doctor.join(" "), /mang thai|pregnan/i);
    }
    const vi = JSON.stringify(getGuideArticle("retinol-cho-nguoi-moi", "vi"));
    assert.doesNotMatch(vi, /đừng tự bắt đầu|tăng liều|patch test/);
    assert.match(vi, /tăng nồng độ/);
  });
});
