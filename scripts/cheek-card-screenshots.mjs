import { chromium } from "playwright";
import path from "node:path";

const OUT = "/opt/cursor/artifacts";
const BASE = process.env.E2E_WEB_URL || "http://127.0.0.1:3000";
const TOKEN_KEY = "dadiary_access_token";
const REFRESH_KEY = "dadiary_refresh_token";
const USER_ID = "user-cheek-shot";
const MILESTONE_KEY = `dadiary.streak.milestones.v1:${USER_ID}`;

const PNG_1X1 = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

const meUser = {
  id: USER_ID,
  email: "cheek@dadiary.vn",
  display_name: "Mai",
  created_at: "2026-12-01T00:00:00Z",
  onboarding_completed: true,
};

function coachPayload({ cheekSideKnown, zoneNotes }) {
  return {
    situation_summary: "Hôm nay vùng má cần chú ý thêm.",
    skin_score_gauges: { overall: 0.68, hydration: 0.62, clarity: 0.7, barrier: 0.65 },
    cheek_side_known: cheekSideKnown,
    zone_notes: zoneNotes,
    care_suggestions: [{ slot: "morning", step: "Thoa kem chống nắng.", why: "Bảo vệ da." }],
  };
}

function skinCheckResponse(coach) {
  return {
    check: {
      id: "chk-cheek",
      user_id: USER_ID,
      visibility: "private",
      check_date: "2026-12-30",
      created_at: "2026-12-30T08:00:00Z",
    },
    analysis: {
      id: "an-cheek",
      skin_check_id: "chk-cheek",
      status: "completed",
      coach,
    },
    image_urls: ["https://example.test/face.jpg"],
  };
}

const scenarios = [
  {
    file: "cheek-card-false-pair.png",
    coach: coachPayload({
      cheekSideKnown: false,
      zoneNotes: [
        { zone: "left_cheek", note: "Một bên má trông giống vài nốt nhỏ.", severity: "mild" },
        { zone: "right_cheek", note: "Bên còn lại hơi đỏ.", severity: "moderate" },
      ],
    }),
  },
  {
    file: "cheek-card-false-single.png",
    coach: coachPayload({
      cheekSideKnown: false,
      zoneNotes: [
        { zone: "forehead", note: "Da mịn màng.", severity: "mild" },
        { zone: "left_cheek", note: "Vùng má có vài chấm nhỏ.", severity: "mild" },
      ],
    }),
  },
  {
    file: "cheek-card-true-sides.png",
    coach: coachPayload({
      cheekSideKnown: true,
      zoneNotes: [
        { zone: "left_cheek", note: "Trông giống vài nốt nhỏ.", severity: "mild" },
        { zone: "right_cheek", note: "Hơi đỏ nhẹ.", severity: "mild" },
      ],
    }),
  },
];

async function settle(page) {
  await page.waitForTimeout(800);
  await page.evaluate(
    () =>
      new Promise((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(resolve));
      }),
  );
}

const browser = await chromium.launch();
try {
  for (const { file, coach } of scenarios) {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      locale: "vi-VN",
    });
    const page = await context.newPage();
    await page.addInitScript(
      ({ accessKey, refreshKey, milestoneKey }) => {
        localStorage.setItem(accessKey, "screenshot-access");
        localStorage.setItem(refreshKey, "screenshot-refresh");
        localStorage.setItem(milestoneKey, JSON.stringify([3, 7, 14, 30, 60, 100]));
      },
      { accessKey: TOKEN_KEY, refreshKey: REFRESH_KEY, milestoneKey: MILESTONE_KEY },
    );
    const body = skinCheckResponse(coach);
    await page.route("**/api/v1/**", async (route) => {
      const url = new URL(route.request().url());
      if (!url.pathname.includes("/api/v1/")) return route.continue();
      if (url.pathname.includes("/skin-checks") && route.request().method() === "POST") {
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ success: true, data: body }),
        });
      }
      if (url.pathname.endsWith("/me/streak")) {
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            success: true,
            data: {
              current_streak: 3,
              longest_streak: 3,
              freezes_available: 0,
              is_at_risk: false,
              is_protected: false,
            },
          }),
        });
      }
      if (url.pathname.endsWith("/me/usage")) {
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ success: true, data: { plan_tier: "free" } }),
        });
      }
      if (url.pathname.endsWith("/me") || url.pathname.endsWith("/me/")) {
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ success: true, data: meUser }),
        });
      }
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, data: null }),
      });
    });
    await page.goto(`${BASE}/vi/check-in`, { waitUntil: "networkidle" });
    await page.getByTestId("checkin-capture-front").waitFor({ timeout: 30_000 });
    await page.locator('input[type="file"]').first().setInputFiles({
      name: "face.png",
      mimeType: "image/png",
      buffer: PNG_1X1,
    });
    await page.getByTestId("checkin-submit").click();
    await page.getByTestId("coach-zone-notes").waitFor({ timeout: 45_000 });
    const card = page.getByTestId("coach-zone-notes");
    await card.scrollIntoViewIfNeeded();
    await settle(page);
    await card.screenshot({ path: path.join(OUT, file) });
    await context.close();
  }
} finally {
  await browser.close();
}
console.log("OK");