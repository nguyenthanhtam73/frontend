import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { createTranslator, NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { HoiDapView } from "@/components/faq/hoi-dap-view";
import {
  buildHoiDapFaqJsonLd,
  buildVisibleScamAnswerText,
  HOI_DAP_FAQ_KEYS,
  HOI_DAP_PATH,
} from "@/lib/marketing/hoi-dap-faq";
import { buildSitemapEntries } from "@/lib/seo";
import { isMarketingPath } from "@/lib/site-nav";
import en from "@/messages/en.json";
import vi from "@/messages/vi.json";

const BANNED_VI =
  /\bhàng rào\b|\bkỵ nhau\b|(?<![\p{L}])(mày|tao)(?![\p{L}])|\bBeta\b|\bPWA\b|\bSPF\b|serum|peel|viral|\bMH chính\b|\bFree\b|token|SePay/iu;

const withLocale = (locale: "vi" | "en", children: ReactNode) => (
  <NextIntlClientProvider locale={locale} messages={locale === "en" ? en : vi} timeZone="Asia/Ho_Chi_Minh">
    {children}
  </NextIntlClientProvider>
);

function hoiDapHtml(locale: "vi" | "en"): string {
  const messages = locale === "en" ? en : vi;
  const t = createTranslator({ locale, messages, namespace: "hoiDap" });
  const tPrivacy = createTranslator({ locale, messages, namespace: "legal.privacy" });
  return renderToStaticMarkup(
    withLocale(
      locale,
      <HoiDapView t={(key) => t(key as never)} tPrivacy={(key) => tPrivacy(key as never)} locale={locale} />,
    ),
  );
}

function collectHoiDapStrings(obj: unknown, prefix: string, out: { path: string; text: string }[]) {
  if (typeof obj === "string") {
    out.push({ path: prefix, text: obj });
    return;
  }
  if (!obj || typeof obj !== "object") return;
  for (const [key, val] of Object.entries(obj)) {
    collectHoiDapStrings(val, prefix ? `${prefix}.${key}` : key, out);
  }
}

describe("Hỏi đáp /hoi-dap", () => {
  it("lists both locales in the sitemap", () => {
    const urls = buildSitemapEntries().map((entry) => entry.url.replace(/^https?:\/\/[^/]+/, ""));
    assert.ok(urls.includes(HOI_DAP_PATH));
    assert.ok(urls.includes(`/en${HOI_DAP_PATH}`));
  });

  it("marks the route as marketing", () => {
    assert.equal(isMarketingPath(HOI_DAP_PATH), true);
  });

  it("links from the footer next to About", () => {
    const src = fs.readFileSync(path.join(process.cwd(), "components/site/site-footer-nav.tsx"), "utf8");
    assert.match(src, /HOI_DAP_PATH/);
    assert.match(src, /footer\.hoiDap/);
    const aboutIdx = src.indexOf("ABOUT_PATH");
    const hoiIdx = src.indexOf("HOI_DAP_PATH");
    assert.ok(aboutIdx >= 0 && hoiIdx > aboutIdx);
  });

  it("keeps FAQPage JSON-LD questions aligned with visible headings", () => {
    for (const locale of ["vi", "en"] as const) {
      const messages = locale === "en" ? en : vi;
      const t = createTranslator({ locale, messages, namespace: "hoiDap" });
      const tPrivacy = createTranslator({ locale, messages, namespace: "legal.privacy" });
      const tIos = createTranslator({ locale, messages, namespace: "iosInstall" });
      const ld = buildHoiDapFaqJsonLd({
        t: (key) => t(key as never),
        tPrivacy: (key) => tPrivacy(key as never),
        tIos: (key) => tIos(key as never),
        tAndroid: (key) => t(`android.${key}` as never),
      });
      const html = hoiDapHtml(locale);
      for (const key of HOI_DAP_FAQ_KEYS) {
        const question = t(`faq.${key}.question`);
        assert.ok(html.includes(question), `${locale} visible ${key}`);
        const entity = ld.mainEntity.find((q) => q.name === question);
        assert.ok(entity, `${locale} ld ${key}`);
        assert.equal(entity?.name, question);
        assert.ok(entity?.acceptedAnswer.text.length > 40);
        if (key === "scam") {
          const visible = buildVisibleScamAnswerText({
            t: (k) => t(k as never),
            tPrivacy: (k) => tPrivacy(k as never),
          });
          assert.equal(entity?.acceptedAnswer.text, visible);
        }
      }
    }
  });

  it("keeps Vietnamese copy free of banned wording in hoiDap messages", () => {
    const lines: { path: string; text: string }[] = [];
    collectHoiDapStrings(vi.hoiDap, "hoiDap", lines);
    for (const { path: p, text } of lines) {
      assert.doesNotMatch(text, BANNED_VI, `vi ${p}`);
    }
    const blob = lines.map((l) => l.text).join("\n");
    assert.match(blob, /bạn/i, "uses «bạn» in reader-facing copy");
    assert.match(blob, /Không\. Bạn dùng miễn phí/);
  });
});