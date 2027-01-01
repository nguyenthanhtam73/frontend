/**
 * Screenshots for admin new-user funnel card — mocked API, no production hosts.
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";

const OUT = "/opt/cursor/artifacts/admin-new-user-funnel";
const BASE = process.env.E2E_WEB_URL || "http://127.0.0.1:3001";

const FUNNEL_14 = {
  days: 14,
  timezone: "Asia/Ho_Chi_Minh",
  as_of: "2026-01-01T12:00:00Z",
  cohort: 120,
  excluded: { test: 3, staff: 2 },
  onboarding_skipped: 8,
  matured_for_second: 95,
  steps: [
    { key: "signed_up", label_vi: "Đăng ký", count: 120 },
    { key: "onboarding_complete", label_vi: "Xong phần giới thiệu", count: 84, pct_from_previous: 70 },
    { key: "first_checkin", label_vi: "Check-in lần 1", count: 52, pct_from_previous: 61.9 },
    { key: "second_checkin", label_vi: "Check-in lần 2", count: 28, pct_from_previous: 53.8 },
  ],
  by_source: [
    {
      source: "tiktok",
      steps: [
        { key: "signed_up", label_vi: "Đăng ký", count: 50 },
        { key: "onboarding_complete", label_vi: "Xong phần giới thiệu", count: 36, pct_from_previous: 72 },
        { key: "first_checkin", label_vi: "Check-in lần 1", count: 22, pct_from_previous: 61.1 },
        { key: "second_checkin", label_vi: "Check-in lần 2", count: 12, pct_from_previous: 54.5 },
      ],
    },
    {
      source: "facebook",
      steps: [
        { key: "signed_up", label_vi: "Đăng ký", count: 40 },
        { key: "onboarding_complete", label_vi: "Xong phần giới thiệu", count: 28, pct_from_previous: 70 },
        { key: "first_checkin", label_vi: "Check-in lần 1", count: 18, pct_from_previous: 64.3 },
        { key: "second_checkin", label_vi: "Check-in lần 2", count: 9, pct_from_previous: 50 },
      ],
    },
    {
      source: "none",
      steps: [
        { key: "signed_up", label_vi: "Đăng ký", count: 30 },
        { key: "onboarding_complete", label_vi: "Xong phần giới thiệu", count: 20, pct_from_previous: 66.7 },
        { key: "first_checkin", label_vi: "Check-in lần 1", count: 12, pct_from_previous: 60 },
        { key: "second_checkin", label_vi: "Check-in lần 2", count: 7, pct_from_previous: 58.3 },
      ],
    },
  ],
};

const FUNNEL_STATS = {
  signed_up_1d: 8,
  signed_up_7d: 42,
  skin_check_users_ever: 310,
  skin_check_users_1d: 12,
  skin_check_users_7d: 56,
  d0_checkin_users: 5,
  d0_checkin_users_7d: 22,
  d1_checkin_users: 3,
  d1_eligible_users: 6,
  d1_checkin_users_7d: 11,
  d1_eligible_users_7d: 28,
  paid_orders_7d: 2,
  paywall_views_1d: 15,
  paywall_views_7d: 90,
  paywall_views: 90,
  as_of: "2026-01-01T12:00:00Z",
};

const REGISTRATIONS = {
  timezone: "Asia/Ho_Chi_Minh",
  since: "2026-12-20",
  days: [
    {
      date: "2026-12-31",
      tiktok: 4,
      tiktok_organic: 1,
      facebook: 2,
      facebook_organic: 1,
      threads: 1,
      other: 0,
      none: 1,
    },
  ],
};

const TRAFFIC_7 = {
  days: 7,
  from: "2026-12-25",
  to: "2026-12-31",
  timezone: "Asia/Ho_Chi_Minh",
  totals: {
    visits: 480,
    signups: 18,
    guide_views: 62,
    tool_uses_free: 20,
    tool_uses_ai: 5,
    signup_cta_clicks: 14,
  },
  by_source: [
    { source_group: "google", visits: 200, signups: 8 },
    { source_group: "direct", visits: 90, signups: 3 },
    { source_group: "unknown", visits: 40, signups: 2 },
    { source_group: "android", visits: 30, signups: 4 },
    { source_group: "social", visits: 50, signups: 1 },
    { source_group: "other", visits: 40, signups: 0 },
    { source_group: "other_search", visits: 30, signups: 0 },
  ],
  top_landing_pages: [{ landing_path: "/guides/da-kho-mua-dong-mien-bac", visits: 55, signups: 4 }],
  top_ingredient_pairs: [
    { ingredient_a: "niacinamide", ingredient_b: "vitamin_c", free: 6, ai: 2, total: 8 },
  ],
  as_of: "2026-01-01T12:00:00Z",
};

function retentionWindow(day, eligible, returned, within, size = eligible) {
  const rate = (part) => (eligible === 0 ? null : Math.round((part * 1000) / eligible) / 10);
  return {
    day,
    eligible,
    returned,
    rate_pct: rate(returned),
    returned_within: within,
    within_rate_pct: rate(within),
    complete: size > 0 && eligible === size,
  };
}

const RETENTION = {
  timezone: "Asia/Ho_Chi_Minh",
  as_of: "2026-01-01T12:00:00Z",
  today: "2026-01-01",
  days: [1, 7, 14, 30],
  accounts: { included: 24, excluded_test: 1, excluded_staff: 1 },
  overall: [
    retentionWindow(1, 20, 8, 9, 24),
    retentionWindow(7, 16, 5, 7, 24),
    retentionWindow(14, 10, 2, 4, 24),
    retentionWindow(30, 4, 1, 1, 24),
  ],
  by_source: [
    {
      source_group: "google",
      accounts: 14,
      windows: [
        retentionWindow(1, 12, 5, 5, 14),
        retentionWindow(7, 10, 3, 4, 14),
        retentionWindow(14, 6, 1, 2, 14),
        retentionWindow(30, 2, 0, 0, 14),
      ],
    },
  ],
  weekly_cohorts: [
    {
      week_start: "2026-12-22",
      week_end: "2026-12-28",
      accounts: 10,
      windows: [
        retentionWindow(1, 8, 3, 3, 10),
        retentionWindow(7, 4, 1, 2, 10),
        retentionWindow(14, 0, 0, 0, 10),
        retentionWindow(30, 0, 0, 0, 10),
      ],
    },
  ],
};

function fulfill(route, data) {
  return route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify({ success: true, data }),
  });
}

async function mockAdmin(page, funnelData) {
  await page.route("http://localhost:8080/**", async (route) => {
    const url = new URL(route.request().url());
    const p = url.pathname;
    if (p === "/api/v1/auth/refresh") {
      return fulfill(route, {
        tokens: { access_token: "mock-access", refresh_token: "mock-refresh" },
      });
    }
    if (p === "/api/v1/me") {
      return fulfill(route, { id: "admin-1", email: "admin@example.com", is_admin: true });
    }
    if (p === "/api/v1/admin/funnel-stats") {
      return fulfill(route, FUNNEL_STATS);
    }
    if (p === "/api/v1/admin/stats/registrations-by-source") {
      return fulfill(route, REGISTRATIONS);
    }
    if (p === "/api/v1/admin/traffic-stats") {
      const days = Number(url.searchParams.get("days") ?? 7);
      return fulfill(route, { ...TRAFFIC_7, days, totals: { ...TRAFFIC_7.totals, visits: days === 30 ? 2100 : 480 } });
    }
    if (p === "/api/v1/admin/retention-stats") {
      return fulfill(route, RETENTION);
    }
    if (p === "/api/v1/admin/stats/new-user-funnel") {
      return fulfill(route, { ...funnelData, days: Number(url.searchParams.get("days") ?? 14) });
    }
    return fulfill(route, {});
  });
}

/** Hide Next dev badge and unblock element captures under sticky chrome. */
async function prepareScreenshotPage(page) {
  await page.addStyleTag({
    content: `
      nextjs-portal,
      [data-nextjs-toast],
      [data-next-mark-loading],
      #__next-build-watcher,
      [class*="nextjs-toast"] {
        display: none !important;
      }
      header[class*="sticky"],
      header[style*="sticky"] {
        position: static !important;
      }
    `,
  });
}

async function shotCard(page, name) {
  const file = path.join(OUT, `${name}.png`);
  const section = page.getByTestId("new-user-funnel-section");
  await section.scrollIntoViewIfNeeded();
  await section.waitFor({ state: "visible", timeout: 60_000 });
  await page.waitForTimeout(300);
  await section.screenshot({ path: file });
  return file;
}

async function shotFullPage(page, name) {
  const file = path.join(OUT, `${name}.png`);
  await page.evaluate(() => window.scrollTo({ top: 0, left: 0, behavior: "instant" }));
  await page.waitForTimeout(400);
  await page.screenshot({ path: file, fullPage: true });
  return file;
}

async function openFunnelPage(context, funnelData, { dark = false } = {}) {
  const page = await context.newPage();
  await mockAdmin(page, funnelData);
  await page.addInitScript(({ useDark }) => {
    localStorage.setItem("dadiary_access_token", "mock-access");
    localStorage.setItem("dadiary_refresh_token", "mock-refresh");
    if (useDark) document.documentElement.classList.add("dark");
  }, { useDark: dark });
  await page.goto(`${BASE}/vi/admin/funnel`, { waitUntil: "domcontentloaded" });
  await page.getByTestId("new-user-funnel-report").waitFor({ timeout: 60_000 });
  await prepareScreenshotPage(page);
  return page;
}

fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch();

for (const { width, suffix } of [
  { width: 390, suffix: "390" },
  { width: 820, suffix: "820" },
]) {
  for (const days of [14, 30]) {
    const context = await browser.newContext({
      viewport: { width, height: 900 },
      colorScheme: "light",
      locale: "vi-VN",
    });
    const page = await openFunnelPage(context, { ...FUNNEL_14, days });
    if (days === 30) {
      await page.getByTestId("new-user-funnel-days-30").click();
      await page.getByTestId("new-user-funnel-report").waitFor();
    }
    await shotCard(page, `funnel-new-user-${days}d-light-${suffix}`);
    await context.close();
  }
}

{
  const context = await browser.newContext({
    viewport: { width: 390, height: 900 },
    colorScheme: "dark",
    locale: "vi-VN",
  });
  const page = await openFunnelPage(context, FUNNEL_14, { dark: true });
  await shotCard(page, "funnel-new-user-14d-dark-390");
  await context.close();
}

{
  const context = await browser.newContext({
    viewport: { width: 390, height: 2400 },
    colorScheme: "light",
    locale: "vi-VN",
  });
  const page = await openFunnelPage(context, FUNNEL_14);
  const bodyText = await page.locator("body").innerText();
  if (bodyText.includes("undefined")) {
    throw new Error("Page still contains literal undefined text");
  }
  await shotFullPage(page, "funnel-admin-full-mocked-390");
  await context.close();
}

await browser.close();
console.log(`Screenshots saved under ${OUT}`);