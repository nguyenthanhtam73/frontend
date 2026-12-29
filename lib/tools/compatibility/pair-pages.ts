import type { GuideSlug } from "@/lib/guides/types";

import { TOOLS_INDEX_PATH } from "./copy";
import type { IngredientId } from "./pairs";

/**
 * Indexable pages for often-searched pairs. The slugs sit directly under
 * `/tools/` because traffic tracking (backend PR #115) keeps `/tools/<slug>`
 * and collapses anything deeper into `/other`.
 */
export const PAIR_PAGE_SLUGS = [
  "retinol-va-bha",
  "vitamin-c-va-niacinamide",
  "aha-va-bha",
  "retinol-va-vitamin-c",
  "adapalene-va-b5",
] as const;

export type PairPageSlug = (typeof PAIR_PAGE_SLUGS)[number];

export type PairPage = {
  slug: PairPageSlug;
  path: string;
  /** Reads the same in both locales. */
  name: string;
  /** The entries of the compatibility table that answer this page. */
  a: IngredientId;
  b: IngredientId;
  related: PairPageSlug[];
  /** Guides this page links to; each of them links back. */
  guides: GuideSlug[];
  datePublished: string;
  /** Bump with the page's copy: shown to search engines and in the sitemap. */
  dateModified: string;
};

type PairPageDef = Omit<PairPage, "slug" | "path" | "datePublished" | "dateModified">;

const PAGES: Record<PairPageSlug, PairPageDef> = {
  "retinol-va-bha": {
    name: "Retinol + BHA",
    a: "retinol",
    b: "bha",
    related: ["aha-va-bha", "retinol-va-vitamin-c", "adapalene-va-b5"],
    guides: ["retinol-cho-nguoi-moi", "mun-an", "kich-ung-adapalene"],
  },
  "vitamin-c-va-niacinamide": {
    name: "Vitamin C + Niacinamide",
    a: "vitamin-c",
    b: "niacinamide",
    related: ["retinol-va-vitamin-c", "aha-va-bha"],
    guides: ["tham-mun", "tham-vs-nam", "routine-cham-da"],
  },
  "aha-va-bha": {
    name: "AHA + BHA",
    a: "aha",
    b: "bha",
    related: ["retinol-va-bha", "vitamin-c-va-niacinamide"],
    guides: ["mun-an", "da-nhay-cam", "da-dau"],
  },
  "retinol-va-vitamin-c": {
    name: "Retinol + Vitamin C",
    a: "retinol",
    b: "vitamin-c",
    related: ["vitamin-c-va-niacinamide", "retinol-va-bha"],
    guides: ["retinol-cho-nguoi-moi", "tham-mun", "routine-cham-da"],
  },
  "adapalene-va-b5": {
    name: "Adapalene + B5",
    a: "retinol",
    b: "b5",
    related: ["retinol-va-bha", "retinol-va-vitamin-c"],
    guides: ["kich-ung-adapalene", "mun", "da-nhay-cam"],
  },
};

export function isPairPageSlug(value: string): value is PairPageSlug {
  return (PAIR_PAGE_SLUGS as readonly string[]).includes(value);
}

export function getPairPage(slug: PairPageSlug): PairPage {
  return {
    slug,
    path: `${TOOLS_INDEX_PATH}/${slug}`,
    datePublished: "2026-12-29",
    dateModified: "2026-12-29",
    ...PAGES[slug],
  };
}

export function listPairPages(): PairPage[] {
  return PAIR_PAGE_SLUGS.map(getPairPage);
}

export function pairPagesForGuide(guide: GuideSlug): PairPage[] {
  return listPairPages().filter((page) => page.guides.includes(guide));
}
