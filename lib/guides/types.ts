/** Long-form articles: sections, figures and FAQs. */
export const LONG_GUIDE_SLUGS = [
  "da-dau",
  "mun",
  "kem-chong-nang",
  "routine-cham-da",
  "tham-mun",
  "da-dau-van-phong",
  "da-kho",
  "da-nhay-cam",
  "retinol-cho-nguoi-moi",
  "kich-ung-adapalene",
  "tham-vs-nam",
  "mun-an",
] as const;

/** One-habit guides read in a minute or two: a do/avoid box, short steps, warning signs. */
export const QUICK_GUIDE_SLUGS = [
  "bao-quan-my-pham",
  "mun-cam-mu-bao-hiem",
  "ong-nho-giot-serum",
  "mieng-dan-mun",
  "giay-tham-dau",
] as const;

export const GUIDE_SLUGS = [...LONG_GUIDE_SLUGS, ...QUICK_GUIDE_SLUGS] as const;

/** `path` has no locale prefix. */
export function isQuickGuidePath(path: string): boolean {
  return QUICK_GUIDE_SLUGS.some((slug) => path === `/guides/${slug}`);
}

export type GuideSlug = (typeof GUIDE_SLUGS)[number];

/** Climate-intent hub URL — not an article slug. */
export const GUIDE_CLIMATE_HUB_PATH = "/guides/da-nong-am";
export const GUIDE_CLIMATE_HUB_SLUG = "da-nong-am";

export type GuideClusterId = "habits" | "skinTypes" | "concerns" | "sunOffice" | "startHere";

export type GuideClusterDef = {
  id: GuideClusterId;
  slugs: readonly GuideSlug[];
};

/** Every article slug appears in exactly one cluster. */
export const GUIDE_CLUSTERS: readonly GuideClusterDef[] = [
  { id: "habits", slugs: QUICK_GUIDE_SLUGS },
  { id: "skinTypes", slugs: ["da-dau", "da-kho", "da-nhay-cam"] },
  { id: "concerns", slugs: ["mun", "mun-an", "tham-mun", "tham-vs-nam", "kich-ung-adapalene"] },
  { id: "sunOffice", slugs: ["kem-chong-nang", "da-dau-van-phong"] },
  { id: "startHere", slugs: ["routine-cham-da", "retinol-cho-nguoi-moi"] },
] as const;

export type GuideLocale = "vi" | "en";

export type GuideFaq = {
  question: string;
  answer: string;
};

export type GuideFigure = {
  src: string;
  width: number;
  height: number;
  alt: string;
  caption?: string;
};

export type GuideDoAvoid = {
  doItems: string[];
  avoidItems: string[];
  doHeading?: string;
  avoidHeading?: string;
};

export type GuideSubsection = {
  heading: string;
  paragraphs: string[];
  checklist?: string[];
  figure?: GuideFigure;
};

export type GuideSection = {
  heading: string;
  paragraphs: string[];
  checklist?: string[];
  doAvoid?: GuideDoAvoid;
  figure?: GuideFigure;
  subsections?: GuideSubsection[];
};

export type QuickGuideIcon = "storage" | "helmet" | "dropper" | "patch" | "blot";

export type QuickGuideStepGroup = {
  heading: string;
  steps: { title: string; detail: string }[];
};

export type QuickGuide = {
  icon: QuickGuideIcon;
  /** Do/avoid answer shown right under the hero. Keep each item to one phone line. */
  summary: { doItems: string[]; avoidItems: string[] };
  why: string;
  stepGroups: QuickGuideStepGroup[];
  warning: { signs: string[]; action: string };
};

export type GuideArticleCopy = {
  title: string;
  description: string;
  kicker: string;
  lede: string;
  heroFigure?: GuideFigure;
  sections: GuideSection[];
  faqs: GuideFaq[];
  /** Set for quick guides, which leave `sections` empty. `lede` is the one-line takeaway. */
  quick?: QuickGuide;
};

export type GuideOgImage = {
  url: string;
  width: number;
  height: number;
  alt: string;
};

export type GuideArticle = GuideArticleCopy & {
  slug: GuideSlug;
  locale: GuideLocale;
  path: string;
  related: GuideSlug[];
  datePublished: string;
  dateModified: string;
  ogImage: GuideOgImage;
};

export type GuideChrome = {
  indexTitle: string;
  indexDescription: string;
  indexHeading: string;
  indexSub: string;
  ctaPhoto: string;
  ctaHint: string;
  relatedHeading: string;
  disclaimer: string;
  readGuide: string;
  updatedLabel: string;
  breadcrumbHome: string;
  breadcrumbGuides: string;
  breadcrumbHub: string;
  climateHubLabel: string;
  doLabel: string;
  avoidLabel: string;
};
