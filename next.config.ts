import path from "node:path";
import { fileURLToPath } from "node:url";

import createNextIntlPlugin from "next-intl/plugin";
import type { NextConfig } from "next";

import { dashboardToCheckInRedirects } from "./lib/dashboard-redirect";
import { handoffHeaders } from "./lib/handoff/headers";
import { organicLinkHeaders, organicLinkRedirects } from "./lib/marketing/organic-links";
import { mascotAssetHeaders } from "./lib/mascot/asset-url";
import { wwwToApexRedirects } from "./lib/www-redirect";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const withNextIntl = createNextIntlPlugin("./i18n/request.ts");

const apiOrigin =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ||
  "https://api.dadiary.vn";

const nextConfig: NextConfig = {
  // Avoid picking up an unrelated lockfile higher in ~/Documents when building.
  outputFileTracingRoot: path.join(__dirname),
  experimental: {
    viewTransition: true,
    // Next.js turns the build worker off when the config has a `webpack` hook,
    // which the next-intl plugin adds. Without it, compiler memory is still held
    // while type checking runs, and 8 GB Vercel builds get OOM-killed.
    webpackBuildWorker: true,
    webpackMemoryOptimizations: true,
  },
  // Same-origin /uploads/* → API. Lets canvas/html-to-image read photos without
  // depending on cross-origin CORS (api.dadiary.vn ↔ dadiary.vn).
  async rewrites() {
    return [
      {
        source: "/uploads/:path*",
        destination: `${apiOrigin}/uploads/:path*`,
      },
    ];
  },
  // Bé Da art keeps its file names. `immutable` + a year-long max-age pinned
  // the previous drawing in browsers that had already visited (and in the
  // service worker). Requests carry `?v=` from lib/mascot/asset-url.ts, and
  // this policy revalidates instead of freezing the bytes.
  // 308 only when the Host is www.dadiary.vn. Preview *.vercel.app hosts miss
  // the condition, and the destination is the apex so the rule cannot loop.
  // Next.js forwards the query string when the destination does not set one.
  async headers() {
    return [...mascotAssetHeaders(), ...handoffHeaders(), ...organicLinkHeaders()];
  },
  async redirects() {
    // www → apex first (host-only). Then the unused /dashboard URL, which
    // has no page, permanently to the check-in home. Organic `/l/*` links last.
    return [...wwwToApexRedirects(), ...dashboardToCheckInRedirects(), ...organicLinkRedirects()];
  },
};

export default withNextIntl(nextConfig);
