import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { describe, it } from "node:test";
import { NextIntlClientProvider } from "next-intl";
import { renderToStaticMarkup } from "react-dom/server";

import { generateMetadata } from "@/app/[locale]/(marketing)/guides/[slug]/page";
import { ClimateHub } from "@/components/guides/guides-climate-hub";
import { QuickGuideArticle } from "@/components/guides/quick-guide-article";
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
  "da-dau-van-phong": {
    published: "2026-09-05",
    modified: "2026-12-30",
    links: ["da-dau", "da-kho"],
    safety: {
      vi: [/theo đơn/, /thử ổn rồi mới để ở công ty/, /đang rát/, /thoa lại chống nắng/, /hỏi bác sĩ/, /sưng lan/, /để lại sẹo/, /không chẩn đoán/],
      en: [/prescribed/, /Patch-test/, /stinging/, /put sunscreen back on/, /ask a doctor/, /spreading swelling/, /Scars/, /does not diagnose/],
    },
  },
  "da-kho": {
    published: "2026-09-05",
    modified: "2026-12-30",
    links: ["da-dau-van-phong", "kem-chong-nang"],
    safety: {
      vi: [/vùng nhỏ/, /ban lan/, /ngưng acid và retinol/, /Khó thở hoặc sưng mắt/, /cấp cứu/, /Nứt chảy máu/, /có mủ/, /sưng lan/, /sẹo/, /không chẩn đoán/],
      en: [/Patch-test/, /spreading rash/, /stop acids and retinol/, /Trouble breathing or swollen eyes/, /emergency/, /bleed/, /pus/, /spreading swelling/, /Scars/, /does not diagnose/],
    },
  },
  "tham-vs-nam": {
    published: "2026-09-06",
    modified: "2026-12-30",
    links: ["tham-mun", "kem-chong-nang", "kich-ung-adapalene"],
    appLinks: ["/onboarding", "/check-in"],
    safety: {
      vi: [/tự uống thuốc/, /thử vùng nhỏ/, /hỏi bác sĩ/, /[Kk]hông chà/, /không nặn/, /kem đánh răng/, /livestream/, /Mảng lan nhanh/, /thuốc mới/, /mụn nang/, /không chẩn đoán/],
      en: [/start a pill/, /patch-test/, /ask your doctor/, /[Nn]o scrubbing/, /picking/, /toothpaste/, /livestream/, /spreading fast/, /new medicine/, /cysts/, /does not diagnose/],
    },
  },
  "kich-ung-adapalene": {
    published: "2026-09-06",
    modified: "2026-12-30",
    links: ["retinol-cho-nguoi-moi", "mun-an", "da-nhay-cam", "routine-cham-da", "kem-chong-nang"],
    appLinks: ["/onboarding", "/check-in"],
    safety: {
      vi: [/Tạm dừng acid, peel, retinoid, tẩy hạt/, /AHA, peel/, /là thuốc/i, /hỏi trước khi tự ngưng/, /theo đơn/, /khó thở/, /môi phù/, /cấp cứu/, /sốt/, /Mắt sưng/, /đẩy mụn/],
      en: [/Pause acids, peels, retinoids, scrubs/, /AHA, peels/, /medicine/, /ask before you pause/, /prescri/, /trouble breathing/, /puffy lips/, /urgent care/, /fever/, /Swollen eyes/, /purg/],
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
  "da-kho-mua-dong-mien-bac": {
    published: "2026-12-31",
    modified: "2026-12-31",
    links: ["da-kho", "da-nhay-cam", "kem-chong-nang", "da-dau-van-phong"],
    safety: {
      vi: [/ngưng hoạt chất/, /nứt chảy máu/i, /bác sĩ da liễu/, /không chẩn đoán/],
      en: [/stop actives/, /Bleeding cracks/, /dermatologist/, /not a diagnosis/],
    },
  },
  "cham-da-truoc-tet": {
    published: "2026-12-31",
    modified: "2026-12-31",
    links: ["routine-cham-da", "da-nhay-cam", "kem-chong-nang", "da-kho", "da-kho-mua-dong-mien-bac"],
    safety: {
      vi: [/ngưng/, /không lột da/i, /bác sĩ/, /không chẩn đoán/i],
      en: [/stop actives/, /No scrubs/, /dermatologist/, /does not diagnose/],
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
  it("covers every long guide", () => {
    assert.deepEqual([...LONG_GUIDE_SLUGS].sort(), [...SLUGS].sort());
    for (const { slug, locale } of every) assert.ok(getGuideArticle(slug, locale).visual, `${slug}/${locale}`);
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
        // Checked at 390px: this one is mostly narrow letters and stays on one line.
        const limit = /peel/.test(item) ? 38 : 36;
        assert.ok(item.length <= limit, `${where} wraps on a phone: ${item}`);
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
  /** A slug in a link or file path is not a mention: only words a reader sees count. */
  const copyOf = (slug: GuideSlug, locale: "vi" | "en") => {
    const { title, description, kicker, lede, faqs, quick, visual } = getGuideArticle(slug, locale);
    return JSON.stringify({ title, description, kicker, lede, faqs, quick, visual }).replace(
      /\/guides\/[a-z0-9./-]+/g,
      "",
    );
  };
  const page = (slug: GuideSlug, locale: "vi" | "en") => {
    const article = getGuideArticle(slug, locale);
    if (!article.quick) return text(render(slug, locale));
    return text(
      renderToStaticMarkup(
        <NextIntlClientProvider locale={locale} messages={{}} timeZone="Asia/Ho_Chi_Minh">
          <QuickGuideArticle
            article={article}
            quick={article.quick}
            locale={locale}
            chrome={guideChrome(locale)}
            related={[]}
          />
        </NextIntlClientProvider>,
      ),
    );
  };

  it("shows the warning on every guide that mentions a retinoid", () => {
    for (const locale of LOCALES) {
      const mentioning = GUIDE_SLUGS.filter((slug) => /retino|adapalene|tretinoin/i.test(copyOf(slug, locale)));
      assert.deepEqual(
        [...mentioning].sort(),
        [
          "cham-da-truoc-tet",
          "da-dau",
          "da-kho",
          "da-kho-mua-dong-mien-bac",
          "da-nhay-cam",
          "kich-ung-adapalene",
          "mun",
          "mun-an",
          "retinol-cho-nguoi-moi",
          "tham-mun",
          "tham-vs-nam",
        ],
        locale,
      );
      for (const slug of mentioning) {
        const body = page(slug, locale);
        const wording = /adapalene/i.test(copyOf(slug, locale)) ? ADAPALENE : RETINOL;
        assert.ok(body.includes(wording[locale]), `${slug}/${locale} lacks: ${wording[locale]}`);
      }
      const hub = getClimateHub(locale);
      assert.equal(hub.caution, ADAPALENE[locale], `hub/${locale}`);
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

describe("plain Vietnamese in guides", () => {
  it("never says patch test or the unclear window check-in", () => {
    const pages = [...GUIDE_SLUGS.map((slug) => getGuideArticle(slug, "vi")), getClimateHub("vi")];
    const blob = JSON.stringify(pages);
    assert.doesNotMatch(blob, /patch.?test/i);
    assert.doesNotMatch(blob, /check-in cạnh|cùng cửa sổ/i);
    assert.match(JSON.stringify(getGuideArticle("mun-an", "vi")), /chụp ảnh da cạnh cùng một cửa sổ/);
    assert.match(JSON.stringify(getGuideArticle("kich-ung-adapalene", "vi")), /chụp ảnh da cạnh cùng một cửa sổ/);
  });
});

describe("climate hub", () => {
  const renderHub = (locale: "vi" | "en") =>
    renderToStaticMarkup(
      <NextIntlClientProvider locale={locale} messages={{}} timeZone="Asia/Ho_Chi_Minh">
        <ClimateHub locale={locale} />
      </NextIntlClientProvider>,
    );

  it("server-renders its copy, links every guide and keeps both tracked signup CTAs", () => {
    for (const locale of LOCALES) {
      const hub = getClimateHub(locale);
      const html = renderHub(locale);
      const body = text(html);
      const prefix = locale === "en" ? "/en" : "";
      const lines = [
        hub.heading,
        hub.lede,
        hub.caution,
        ...hub.picks.flatMap((pick) => [pick.need, pick.read]),
        ...hub.climate.flatMap((moment) => [moment.title, moment.detail]),
        ...hub.principles,
        hub.doctor.text,
        ...hub.clusters.flatMap((cluster) => [cluster.heading, cluster.intro, ...cluster.articles.map((a) => a.title)]),
        ...hub.faqs.flatMap((faq) => [faq.question, faq.answer]),
      ];
      for (const line of lines) assert.ok(body.includes(plain(line)), `${locale}: ${line}`);
      const hrefs = [...html.matchAll(/href="([^"]+)"/g)].map((match) => match[1]!);
      for (const slug of GUIDE_SLUGS) assert.ok(hrefs.includes(`${prefix}/guides/${slug}`), `${locale} lost ${slug}`);
      assert.ok(hrefs.includes(`${prefix}/guides`), locale);
      assert.ok(hrefs.includes(`${prefix}/tools/kiem-tra-dung-chung-my-pham`), locale);
      assert.equal([...html.matchAll(/<a [^>]*data-signup-cta=""[^>]*>/g)].length, 2, locale);
      assert.ok(html.indexOf('data-testid="guide-caution"') < html.indexOf('data-testid="hub-picks"'), locale);
      assert.ok(html.indexOf('data-testid="hub-picks"') < html.indexOf(hub.clusters[0]!.heading), locale);
      assert.doesNotMatch(body, /\]\(\//, locale);
      assert.doesNotMatch(html, BANNED);
    }
  });
});
