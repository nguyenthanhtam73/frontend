/** Public path (no locale prefix). */
export const HOI_DAP_PATH = "/hoi-dap";

/** FAQ entries — keep in sync with visible headings and FAQPage JSON-LD. */
export const HOI_DAP_FAQ_KEYS = ["scam", "install"] as const;

export type HoiDapFaqKey = (typeof HOI_DAP_FAQ_KEYS)[number];

type Translate = (key: string) => string;

/** Plain-text scam answer as shown on the page (no HTML links). */
export function buildVisibleScamAnswerText({
  t,
  tPrivacy,
}: {
  t: Translate;
  tPrivacy: Translate;
}): string {
  const photoLines = tPrivacy("photos.body").split(/(?<=\.)\s+/);
  return [
    t("faq.scam.body.lead"),
    t("faq.scam.body.who"),
    `${t("faq.scam.body.contactBefore")}${t("links.about")}${t("faq.scam.body.contactAfter")}`,
    ...photoLines,
    tPrivacy("ai.body"),
    t("faq.scam.body.notSold"),
    t("faq.scam.body.free"),
    `${t("faq.scam.body.freeExtraBefore")}${t("links.pricing")}${t("faq.scam.body.freeExtraAfter")}`,
  ].join("\n\n");
}

export function buildHoiDapFaqJsonLd({
  t,
  tPrivacy,
  tIos,
  tAndroid,
}: {
  t: Translate;
  tPrivacy: Translate;
  tIos: Translate;
  tAndroid: Translate;
}) {
  const scamAnswer = buildVisibleScamAnswerText({ t, tPrivacy });

  const installAnswer = [
    t("faq.install.body.intro"),
    t("faq.install.body.inApp"),
    t("faq.install.body.androidIntro"),
    [1, 2, 3, 4].map((n) => tAndroid(`step${n}`)).join(" "),
    t("faq.install.body.iosIntro"),
    [tIos("step1"), tIos("step2"), tIos("step3")].join(" "),
  ].join("\n\n");

  const answers: Record<HoiDapFaqKey, string> = {
    scam: scamAnswer,
    install: installAnswer,
  };

  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: HOI_DAP_FAQ_KEYS.map((key) => ({
      "@type": "Question",
      name: t(`faq.${key}.question`),
      acceptedAnswer: {
        "@type": "Answer",
        text: answers[key],
      },
    })),
  };
}