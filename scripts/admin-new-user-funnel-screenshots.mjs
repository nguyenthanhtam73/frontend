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
      return fulfill(route, {
        signed_up_1d: 5,
        signed_up_7d: 20,
        skin_check_users_ever: 0,
        skin_check_users_1d: 0,
        skin_check_users_7d: 0,
        d0_checkin_users: 0,
        d0_checkin_users_7d: 0,
        d1_checkin_users: 0,
        d1_eligible_users: 0,
        d1_checkin_users_7d: 0,
        d1_eligible_users_7d: 0,
        paid_orders_7d: 0,
        paywall_views_1d: 0,
        paywall_views_7d: 0,
      });
    }
    if (p === "/api/v1/admin/stats/registrations-by-source") {
      return fulfill(route, { timezone: "Asia/Ho_Chi_Minh", since: "2026-12-20", days: [] });
    }
    if (p === "/api/v1/admin/traffic-stats") {
      return route.fulfill({ status: 404, body: "not deployed" });
    }
    if (p.startsWith("/api/v1/admin/retention")) {
      return route.fulfill({ status: 404, body: "not deployed" });
    }
    if (p === "/api/v1/admin/stats/new-user-funnel") {
      return fulfill(route, { ...funnelData, days: Number(url.searchParams.get("days") ?? 14) });
    }
    return fulfill(route, {});
  });
}

async function shot(page, name) {
  const file = path.join(OUT, `${name}.png`);
  await page.screenshot({ path: file, fullPage: true });
  return file;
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
    });
    const page = await context.newPage();
    await mockAdmin(page, { ...FUNNEL_14, days });
    await page.addInitScript(() => {
      localStorage.setItem("dadiary_access_token", "mock-access");
      localStorage.setItem("dadiary_refresh_token", "mock-refresh");
    });
    await page.goto(`${BASE}/vi/admin/funnel`, { waitUntil: "domcontentloaded" });
    await page.getByTestId("new-user-funnel-report").scrollIntoViewIfNeeded();
    await page.getByTestId("new-user-funnel-report").waitFor({ timeout: 60_000 });
    if (days === 30) {
      await page.getByTestId("new-user-funnel-days-30").click();
      await page.getByTestId("new-user-funnel-report").waitFor();
    }
    await shot(page, `funnel-new-user-${days}d-light-${suffix}`);
    await context.close();
  }
}

{
  const context = await browser.newContext({
    viewport: { width: 390, height: 900 },
    colorScheme: "dark",
  });
  const page = await context.newPage();
  await mockAdmin(page, FUNNEL_14);
  await page.addInitScript(() => {
    localStorage.setItem("dadiary_access_token", "mock-access");
    localStorage.setItem("dadiary_refresh_token", "mock-refresh");
    document.documentElement.classList.add("dark");
  });
  await page.goto(`${BASE}/vi/admin/funnel`, { waitUntil: "domcontentloaded" });
  await page.getByTestId("new-user-funnel-report").scrollIntoViewIfNeeded();
  await page.getByTestId("new-user-funnel-report").waitFor({ timeout: 60_000 });
  await shot(page, "funnel-new-user-14d-dark-390");
  await context.close();
}

await browser.close();
console.log(`Screenshots saved under ${OUT}`);