/** The longer guides, in the compact visual layout. */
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
  "da-kho-mua-dong-mien-bac",
  "cham-da-truoc-tet",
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
  {
    id: "skinTypes",
    slugs: ["da-dau", "da-kho", "da-nhay-cam", "da-kho-mua-dong-mien-bac"],
  },
  { id: "concerns", slugs: ["mun", "mun-an", "tham-mun", "tham-vs-nam", "kich-ung-adapalene"] },
  { id: "sunOffice", slugs: ["kem-chong-nang", "da-dau-van-phong"] },
  {
    id: "startHere",
    slugs: ["routine-cham-da", "retinol-cho-nguoi-moi", "cham-da-truoc-tet"],
  },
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

export type GuideIconId =
  | "storage"
  | "helmet"
  | "dropper"
  | "patch"
  | "blot"
  | "oil"
  | "spot"
  | "night"
  | "sun"
  | "routine";

export type GuideStep = { title: string; detail: string };

export type QuickGuideStepGroup = {
  heading: string;
  steps: GuideStep[];
};

export type QuickGuide = {
  icon: GuideIconId;
  /** Do/avoid answer shown right under the hero. Keep each item to one phone line. */
  summary: { doItems: string[]; avoidItems: string[] };
  why: string;
  stepGroups: QuickGuideStepGroup[];
  warning: { signs: string[]; action: string };
};

/** One scannable block, rendered in field order. Text fields accept `[label](/guides/slug)` links. */
export type VisualSection = {
  heading: string;
  intro?: string;
  figure?: GuideFigure;
  /** Numbered, for things done in order. */
  steps?: GuideStep[];
  /** Unnumbered, for things to compare or pick from. */
  cards?: GuideStep[];
  checklist?: string[];
};

export type VisualGuide = {
  icon: GuideIconId;
  /** Must not be missed, so it sits above everything else (pregnancy, prescriptions). */
  caution?: string;
  /** Same rule as quick guides: three items a side, each one phone line. */
  summary: { doItems: string[]; avoidItems: string[] };
  sections: VisualSection[];
  safety: { stop: string[]; doctor: string[]; note?: string };
  /** Words above the closing signup button. */
  cta: { heading: string; body: string };
};

export type GuideArticleCopy = {
  title: string;
  description: string;
  kicker: string;
  /** For quick guides this is the one-line takeaway. */
  lede: string;
  faqs: GuideFaq[];
} & ({ quick: QuickGuide; visual?: never } | { visual: VisualGuide; quick?: never });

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
};
