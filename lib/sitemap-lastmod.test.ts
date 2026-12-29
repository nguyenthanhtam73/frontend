import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { getGuideArticle } from "@/lib/guides/catalog";
import { SITEMAP_PUBLIC_PATHS, absoluteUrl, buildSitemapEntries } from "@/lib/seo";
import en from "@/messages/en.json";
import vi from "@/messages/vi.json";

const entries = buildSitemapEntries();
const lastmod = (path: string, locale = "vi") =>
  entries.find((entry) => entry.url === absoluteUrl(locale, path))?.lastModified;

describe("sitemap lastmod", () => {
  it("gives every listed page a fixed calendar day, the same in both locales", () => {
    for (const path of SITEMAP_PUBLIC_PATHS) {
      assert.match(lastmod(path) ?? "", /^\d{4}-\d{2}-\d{2}$/, path);
      assert.equal(lastmod(path, "en"), lastmod(path), path);
    }
    assert.deepEqual(buildSitemapEntries(), entries);
  });

  it("follows each guide's own modified date", () => {
    assert.equal(lastmod("/guides/mun"), getGuideArticle("mun", "vi").dateModified);
    assert.equal(lastmod("/guides/giay-tham-dau"), "2026-12-28");
    assert.equal(lastmod("/delete-account"), "2026-10-23");
  });

  it("omits lastmod when no date is known", () => {
    for (const entry of buildSitemapEntries(["/unknown"])) {
      assert.equal("lastModified" in entry, false);
    }
  });

  it("matches the month the privacy page says it was updated", () => {
    const [year, month] = lastmod("/privacy")!.split("-").map(Number);
    assert.equal(vi.legal.privacy.updated, `Cập nhật: tháng ${month}/${year}`);
    const name = new Date(Date.UTC(year!, month! - 1, 1)).toLocaleString("en-US", {
      month: "long",
      timeZone: "UTC",
    });
    assert.equal(en.legal.privacy.updated, `Updated: ${name} ${year}`);
  });
});
