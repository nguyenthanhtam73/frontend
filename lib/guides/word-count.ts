import type {
  GuideArticleCopy,
  GuideSection,
  GuideSubsection,
  QuickGuide,
  VisualGuide,
} from "./types";

function subsectionWords(sub: GuideSubsection): string[] {
  return [
    sub.heading,
    ...sub.paragraphs,
    ...(sub.checklist ?? []),
    ...(sub.figure ? [sub.figure.alt, sub.figure.caption ?? ""] : []),
  ];
}

function sectionWords(section: GuideSection): string[] {
  return [
    section.heading,
    ...section.paragraphs,
    ...(section.checklist ?? []),
    ...(section.doAvoid
      ? [
          section.doAvoid.doHeading ?? "",
          ...section.doAvoid.doItems,
          section.doAvoid.avoidHeading ?? "",
          ...section.doAvoid.avoidItems,
        ]
      : []),
    ...(section.figure ? [section.figure.alt, section.figure.caption ?? ""] : []),
    ...(section.subsections ?? []).flatMap(subsectionWords),
  ];
}

function quickWords(quick: QuickGuide): string[] {
  return [
    ...quick.summary.doItems,
    ...quick.summary.avoidItems,
    quick.why,
    ...quick.stepGroups.flatMap((group) => [
      group.heading,
      ...group.steps.flatMap((step) => [step.title, step.detail]),
    ]),
    ...quick.warning.signs,
    quick.warning.action,
  ];
}

function visualWords(visual: VisualGuide): string[] {
  return [
    visual.caution ?? "",
    ...visual.summary.doItems,
    ...visual.summary.avoidItems,
    ...visual.sections.flatMap((section) => [
      section.heading,
      section.intro ?? "",
      ...(section.figure ? [section.figure.alt, section.figure.caption ?? ""] : []),
      ...[...(section.steps ?? []), ...(section.cards ?? [])].flatMap((item) => [item.title, item.detail]),
      ...(section.checklist ?? []),
    ]),
    ...visual.safety.stop,
    ...visual.safety.doctor,
    visual.safety.note ?? "",
    visual.cta.heading,
    visual.cta.body,
  ];
}

/** Space-separated token count for catalog copy (vi and en). */
export function countGuideWords(article: GuideArticleCopy): number {
  const parts = [
    article.title,
    article.description,
    article.kicker,
    article.lede,
    ...(article.heroFigure
      ? [article.heroFigure.alt, article.heroFigure.caption ?? ""]
      : []),
    ...article.sections.flatMap(sectionWords),
    ...(article.quick ? quickWords(article.quick) : []),
    ...(article.visual ? visualWords(article.visual) : []),
    ...article.faqs.flatMap((faq) => [faq.question, faq.answer]),
  ];
  return parts.join(" ").split(/\s+/).filter(Boolean).length;
}

/** Rounded up at 200 tokens a minute, never below one minute. */
export function guideReadingMinutes(article: GuideArticleCopy): number {
  return Math.max(1, Math.ceil(countGuideWords(article) / 200));
}
