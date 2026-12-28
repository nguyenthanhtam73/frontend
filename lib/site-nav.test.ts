import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  hasMobileBottomChrome,
  hidesFunnelMarketingNav,
  hidesPwaInstallBanner,
  isAuthEntryPath,
  isMarketingPath,
  isOnboardingFunnelPath,
  navStripEdges,
  navStripScrollLeft,
  normalizePath,
  type NavStrip,
} from "./site-nav";

describe("site-nav funnel helpers", () => {
  it("normalizes trailing slashes", () => {
    assert.equal(normalizePath("/onboarding/"), "/onboarding");
    assert.equal(normalizePath("/onboarding/coach-welcome?x=1"), "/onboarding/coach-welcome");
  });

  it("treats onboarding + coach-welcome as the signup funnel", () => {
    assert.equal(isOnboardingFunnelPath("/onboarding"), true);
    assert.equal(isOnboardingFunnelPath("/onboarding/coach-welcome"), true);
    assert.equal(isOnboardingFunnelPath("/en/onboarding/coach-welcome"), true);
    assert.equal(isOnboardingFunnelPath("/register"), true);
    assert.equal(isOnboardingFunnelPath("/login"), true);
    assert.equal(isOnboardingFunnelPath("/check-in"), false);
    assert.equal(isOnboardingFunnelPath("/"), false);
  });

  it("treats only login/register as auth-entry (wizard can still show check-in CTA)", () => {
    assert.equal(isAuthEntryPath("/login"), true);
    assert.equal(isAuthEntryPath("/register"), true);
    assert.equal(isAuthEntryPath("/en/login"), true);
    assert.equal(isAuthEntryPath("/onboarding"), false);
    assert.equal(isAuthEntryPath("/onboarding/coach-welcome"), false);
    assert.equal(isAuthEntryPath("/check-in"), false);
  });

  it("keeps coach-welcome in mobile bottom chrome", () => {
    assert.equal(hasMobileBottomChrome("/onboarding/coach-welcome"), true);
    assert.equal(hasMobileBottomChrome("/onboarding"), false);
  });

  it("hides marketing nav on check-in / onboarding / register funnel for guests", () => {
    assert.equal(hidesFunnelMarketingNav("/check-in"), true);
    assert.equal(hidesFunnelMarketingNav("/en/check-in"), true);
    assert.equal(hidesFunnelMarketingNav("/onboarding"), true);
    assert.equal(hidesFunnelMarketingNav("/onboarding/coach-welcome"), true);
    assert.equal(hidesFunnelMarketingNav("/register"), true);
    assert.equal(hidesFunnelMarketingNav("/login"), true);
    assert.equal(hidesFunnelMarketingNav("/"), false);
    assert.equal(hidesFunnelMarketingNav("/pricing"), false);
    assert.equal(hidesFunnelMarketingNav("/guides"), false);
    assert.equal(hidesFunnelMarketingNav("/progress"), false);
  });

  it("never hides the strip for signed-in users (app nav stays)", () => {
    assert.equal(hidesFunnelMarketingNav("/check-in", true), false);
    assert.equal(hidesFunnelMarketingNav("/en/check-in", true), false);
    assert.equal(hidesFunnelMarketingNav("/onboarding", true), false);
    assert.equal(hidesFunnelMarketingNav("/onboarding/coach-welcome", true), false);
    assert.equal(hidesFunnelMarketingNav("/register", true), false);
    assert.equal(hidesFunnelMarketingNav("/login", true), false);
    assert.equal(hidesFunnelMarketingNav("/", true), false);
    assert.equal(hidesFunnelMarketingNav("/progress", true), false);
  });

  it("hides the install banner on funnel + pricing", () => {
    assert.equal(hidesPwaInstallBanner("/pricing"), true);
    assert.equal(hidesPwaInstallBanner("/en/pricing"), true);
    assert.equal(hidesPwaInstallBanner("/register"), true);
    assert.equal(hidesPwaInstallBanner("/check-in"), true);
    assert.equal(hidesPwaInstallBanner("/"), false);
  });
});

describe("marketing paths", () => {
  it("treats privacy, terms, and delete-account as public marketing pages", () => {
    assert.equal(isMarketingPath("/privacy"), true);
    assert.equal(isMarketingPath("/terms"), true);
    assert.equal(isMarketingPath("/delete-account"), true);
    assert.equal(isMarketingPath("/check-in"), false);
    assert.equal(isMarketingPath("/dashboard"), false);
  });

  it("keeps the public tool pages on the guest header and footer", () => {
    assert.equal(isMarketingPath("/tools"), true);
    assert.equal(isMarketingPath("/tools/kiem-tra-dung-chung-my-pham"), true);
  });
});

describe("mobile nav strip", () => {
  const widths = [70, 120, 105, 112, 125, 80];
  const tabs = widths.map((width, i) => {
    const left = 10 + widths.slice(0, i).reduce((sum, w) => sum + w + 2, 0);
    return { left, right: left + width };
  });
  const width = 390;
  const strip: NavStrip = { tabs, width, maxScroll: tabs.at(-1)!.right + 10 - width, inset: 36 };

  const sliced = (scrollLeft: number) => {
    const { before, after, clipped } = navStripEdges(strip, scrollLeft);
    const from = scrollLeft + (before ? strip.inset : 0);
    const to = scrollLeft + width - (after ? strip.inset : 0);
    return tabs.filter((tab, i) => !clipped[i] && (tab.left < from - 1 || tab.right > to + 1));
  };

  it("hides the tab the edge would cut through and points to it", () => {
    const { before, after, clipped } = navStripEdges(strip, 0);
    assert.deepEqual([before, after], [false, true]);
    assert.deepEqual(clipped, [false, false, false, true, true, true]);
  });

  it("keeps the first tabs in place while the active one already fits", () => {
    for (const active of [0, 1, 2]) assert.equal(navStripScrollLeft(strip, active), 0);
  });

  it("brings the active tab into view, starting on a whole tab", () => {
    for (let active = 0; active < tabs.length; active += 1) {
      const scrollLeft = navStripScrollLeft(strip, active);
      assert.equal(navStripEdges(strip, scrollLeft).clipped[active], false, `tab ${active}`);
      assert.deepEqual(sliced(scrollLeft), []);
      if (scrollLeft > 0 && scrollLeft < strip.maxScroll) {
        assert.ok(tabs.some((tab) => tab.left - strip.inset === scrollLeft), `tab ${active}`);
      }
    }
  });

  it("does not scroll or hide anything when every tab fits", () => {
    const wide: NavStrip = { ...strip, width: 900, maxScroll: 0 };
    assert.equal(navStripScrollLeft(wide, 5), 0);
    const { before, after, clipped } = navStripEdges(wide, 0);
    assert.equal(before || after || clipped.some(Boolean), false);
  });
});
