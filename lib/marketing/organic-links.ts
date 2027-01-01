import type { NextConfig } from "next";

export type OrganicChannel = "tiktok" | "facebook" | "threads";

export type OrganicLink = {
  slug: string;
  channel: OrganicChannel;
  /** Vietnamese default-locale path (no `/vi` prefix). */
  path: string;
};

const HOME = "/";
const TOOL = "/tools/kiem-tra-dung-chung-my-pham";
const KHO = "/guides/da-kho-mua-dong-mien-bac";
const TET = "/guides/cham-da-truoc-tet";

/** One row per short link. Add a line here to ship a new `/l/<slug>`. */
export const ORGANIC_LINKS: readonly OrganicLink[] = [
  { slug: "tt", channel: "tiktok", path: HOME },
  { slug: "fb", channel: "facebook", path: HOME },
  { slug: "th", channel: "threads", path: HOME },
  { slug: "tt-tool", channel: "tiktok", path: TOOL },
  { slug: "fb-tool", channel: "facebook", path: TOOL },
  { slug: "th-tool", channel: "threads", path: TOOL },
  { slug: "tt-kho", channel: "tiktok", path: KHO },
  { slug: "fb-kho", channel: "facebook", path: KHO },
  { slug: "th-kho", channel: "threads", path: KHO },
  { slug: "tt-tet", channel: "tiktok", path: TET },
  { slug: "fb-tet", channel: "facebook", path: TET },
  { slug: "th-tet", channel: "threads", path: TET },
];

export const ORGANIC_LINK_SLUGS: readonly string[] = ORGANIC_LINKS.map((row) => row.slug);

export function organicUtmSearch(slug: string, channel: OrganicChannel): string {
  const params = new URLSearchParams({
    utm_source: channel,
    utm_medium: "organic",
    utm_campaign: slug,
  });
  return params.toString();
}

export function organicDestination(link: OrganicLink): string {
  const query = organicUtmSearch(link.slug, link.channel);
  if (link.path === HOME) return `/?${query}`;
  return `${link.path}?${query}`;
}

type Redirect = Awaited<ReturnType<NonNullable<NextConfig["redirects"]>>>[number];

/** Temporary redirects for bot-posted organic links. `permanent: false` → 307. */
export function organicLinkRedirects(): Redirect[] {
  return ORGANIC_LINKS.map((link) => ({
    source: `/l/${link.slug}`,
    destination: organicDestination(link),
    permanent: false,
  }));
}

/** Short links are not for indexing; applied on the `/l/*` response. */
export function organicLinkHeaders(): { source: string; headers: { key: string; value: string }[] }[] {
  return [
    {
      source: "/l/:slug",
      headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
    },
  ];
}