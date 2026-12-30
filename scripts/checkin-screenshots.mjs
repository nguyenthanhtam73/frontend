import { chromium } from "playwright";
import path from "node:path";

const OUT = "/opt/cursor/artifacts";
const BASE = process.env.E2E_WEB_URL || "http://127.0.0.1:3000";
const TOKEN_KEY = "dadiary_access_token";
const REFRESH_KEY = "dadiary_refresh_token";
const USER_ID = "user-screenshot";
const MILESTONE_KEY = `dadiary.streak.milestones.v1:${USER_ID}`;

const PNG_1X1 = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

const streakReturning = {
  current_streak: 5,
  longest_streak: 8,
  freezes_available: 1,
  is_at_risk: false,
  is_protected: false,
  first_check_in_date: "2026-11-01",
  last_check_in_date: "2026-12-29",
};

const usageFree = {
  plan_tier: "free",
  progress_history_months: 3,
  features: {
    advanced_skin_analysis: { allowed: false, unlimited: false },
    milestone_full: { allowed: false, unlimited: false },
  },
};

const meUser = {
  id: USER_ID,
  email: "screenshot@dadiary.vn",
  display_name: "Mai",
  created_at: "2026-12-01T00:00:00Z",
  onboarding_completed: true,
};

function fulfill(route, data, status = 200) {
  return route.fulfill({
    status,
    contentType: "application/json",
    body: JSON.stringify(
      status < 400 ? { success: true, data } : { success: false, message: data },
    ),
  });
}

async function routeApi(page, { onSkinCheckPost }) {
  await page.route("**/api/v1/**", async (route) => {
    const url = new URL(route.request().url());
    if (!url.pathname.includes("/api/v1/")) return route.continue();
    const p = url.pathname;
    if (p.includes("/skin-checks") && route.request().method() === "POST") {
      return onSkinCheckPost(route);
    }
    if (p.endsWith("/me/streak")) return fulfill(route, streakReturning);
    if (p.endsWith("/me/usage")) return fulfill(route, usageFree);
    if (p.endsWith("/me") || p.endsWith("/me/")) return fulfill(route, meUser);
    return fulfill(route, null);
  });
}

async function authContext(browser, guest) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    colorScheme: "light",
    locale: "vi-VN",
  });
  const page = await context.newPage();
  if (!guest) {
    await page.addInitScript(
      ({ accessKey, refreshKey, milestoneKey }) => {
        localStorage.setItem(accessKey, "screenshot-access");
        localStorage.setItem(refreshKey, "screenshot-refresh");
        localStorage.setItem(milestoneKey, JSON.stringify([3, 7, 14, 30, 60, 100]));
      },
      { accessKey: TOKEN_KEY, refreshKey: REFRESH_KEY, milestoneKey: MILESTONE_KEY },
    );
  }
  return { context, page };
}

async function shot(page, file) {
  await page.screenshot({ path: path.join(OUT, file) });
}

const browser = await chromium.launch();
try {
  {
    const { context, page } = await authContext(browser, true);
    await routeApi(page, {
      onSkinCheckPost: (route) => fulfill(route, { id: "guest-local" }),
    });
    await page.goto(`${BASE}/vi/check-in`, { waitUntil: "networkidle" });
    await page.getByTestId("checkin-mode-skip").click();
    await page.getByTestId("checkin-submit").click();
    await page.getByTestId("guest-checkin-saved").waitFor({ timeout: 30_000 });
    await page.getByRole("link", { name: "Đăng ký để lưu nhật ký" }).waitFor();
    await shot(page, "checkin-a1-guest.png");
    await context.close();
  }

  {
    const { context, page } = await authContext(browser, false);
    await routeApi(page, {
      onSkinCheckPost: (route) => fulfill(route, { id: "x" }),
    });
    await page.goto(`${BASE}/vi/check-in`, { waitUntil: "networkidle" });
    await page.getByTestId("checkin-capture-front").waitFor();
    await shot(page, "checkin-a1-returning-signed-in.png");
    await page.getByTestId("checkin-condition-inflammation").scrollIntoViewIfNeeded();
    await page.waitForTimeout(250);
    await shot(page, "checkin-a1-chips-closeup.png");
    await context.close();
  }

  {
    const { context, page } = await authContext(browser, false);
    await routeApi(page, {
      onSkinCheckPost: async (route) => {
        await new Promise((r) => setTimeout(r, 45_000));
        return fulfill(route, { id: "slow" });
      },
    });
    await page.goto(`${BASE}/vi/check-in`, { waitUntil: "networkidle" });
    const fileInput = page.locator('input[type="file"]').first();
    await fileInput.setInputFiles({
      name: "face.png",
      mimeType: "image/png",
      buffer: PNG_1X1,
    });
    await page.getByTestId("checkin-submit").click();
    await page.getByTestId("checkin-feedback-loading").waitFor({ timeout: 15_000 });
    await shot(page, "checkin-a1-loading.png");
    await context.close();
  }

  {
    const { context, page } = await authContext(browser, false);
    await routeApi(page, {
      onSkinCheckPost: (route) => fulfill(route, "server error", 500),
    });
    await page.goto(`${BASE}/vi/check-in`, { waitUntil: "networkidle" });
    await page.locator('input[type="file"]').first().setInputFiles({
      name: "face.png",
      mimeType: "image/png",
      buffer: PNG_1X1,
    });
    await page.getByTestId("checkin-submit").click();
    await page.getByTestId("checkin-submit-error").waitFor({ timeout: 30_000 });
    await shot(page, "checkin-a1-error.png");
    await context.close();
  }
} finally {
  await browser.close();
}
console.log("OK");