import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";

import { dashboardToCheckInRedirects } from "@/lib/dashboard-redirect";
import { wwwToApexRedirects } from "@/lib/www-redirect";
import { buildSitemapEntries } from "@/lib/seo";

import {
  ORGANIC_LINKS,
  organicDestination,
  organicLinkRedirects,
  organicUtmSearch,
} from "./organic-links";

describe("organic short links", () => {
  it("builds the expected UTM query per slug and channel", () => {
    assert.equal(
      organicUtmSearch("tt-tool", "tiktok"),
      "utm_source=tiktok&utm_medium=organic&utm_campaign=tt-tool",
    );
    assert.equal(
      organicUtmSearch("fb-kho", "facebook"),
      "utm_source=facebook&utm_medium=organic&utm_campaign=fb-kho",
    );
    assert.equal(
      organicUtmSearch("th-tet", "threads"),
      "utm_source=threads&utm_medium=organic&utm_campaign=th-tet",
    );
  });

  it("maps tt-tool to the compatibility tool with organic UTMs", () => {
    const dest = organicDestination(ORGANIC_LINKS.find((l) => l.slug === "tt-tool")!);
    assert.equal(
      dest,
      "/tools/kiem-tra-dung-chung-my-pham?utm_source=tiktok&utm_medium=organic&utm_campaign=tt-tool",
    );
  });

  it("emits a temporary redirect per slug", () => {
    const redirects = organicLinkRedirects();
    assert.equal(redirects.length, ORGANIC_LINKS.length);
    for (const row of ORGANIC_LINKS) {
      const rule = redirects.find((r) => r.source === `/l/${row.slug}`);
      assert.ok(rule, row.slug);
      assert.equal(rule.permanent, false);
      assert.equal(rule.destination, organicDestination(row));
    }
  });

  it("keeps /l/* out of the marketing sitemap", () => {
    const urls = buildSitemapEntries().map((e) => e.url);
    assert.equal(urls.some((u) => u.includes("/l/")), false);
  });

  it("lists organic redirects after www and dashboard in next.config", () => {
    const cfg = fs.readFileSync(path.join(process.cwd(), "next.config.ts"), "utf8");
    const organicIdx = cfg.indexOf("organicLinkRedirects()");
    const dashboardIdx = cfg.indexOf("dashboardToCheckInRedirects()");
    const wwwIdx = cfg.indexOf("wwwToApexRedirects()");
    assert.ok(wwwIdx >= 0 && dashboardIdx >= 0 && organicIdx > dashboardIdx && dashboardIdx > wwwIdx);
    const stack = [...wwwToApexRedirects(), ...dashboardToCheckInRedirects(), ...organicLinkRedirects()];
    assert.ok(stack.some((r) => r.source === "/l/tt" && r.permanent === false));
  });
});