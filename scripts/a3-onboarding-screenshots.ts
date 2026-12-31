/**
 * Onboarding photo-quality UI screenshots (390px prod, real setInputFiles).
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

import { chromium, devices, request } from "@playwright/test";

import { registerFreeUser } from "../test/e2e/helpers/api";
import { injectAccessToken } from "../test/e2e/helpers/browser";

import { FIXTURE_DIR } from "./a3-playwright-helpers";

const BASE = (process.env.SCREENSHOT_BASE_URL ?? "http://127.0.0.1:3000").replace(
  /\/$/,
  "",
);
const ART = "/opt/cursor/artifacts";
fs.mkdirSync(ART, { recursive: true });

async function openOnboarding(
  page: import("@playwright/test").Page,
  token: string,
  refresh?: string,
) {
  await injectAccessToken(page, token, refresh);
  await page.goto(`${BASE}/vi/onboarding`, { waitUntil: "domcontentloaded" });
  await page.getByTestId("onboarding-step-skin-profile").waitFor({ timeout: 60_000 });
}

async function uploadLibrary(page: import("@playwright/test").Page, filePath: string) {
  const input = page.locator('input[type="file"][multiple]').first();
  await input.setInputFiles(filePath);
  await page.waitForTimeout(2000);
}

async function main() {
  const api = await request.newContext();
  const session = await registerFreeUser(api);
  const browser = await chromium.launch();
  const context = await browser.newContext({
    ...devices["iPhone 12"],
    viewport: { width: 390, height: 844 },
  });

  const good = path.join(FIXTURE_DIR, "good-light.jpg");
  const dark = path.join(FIXTURE_DIR, "dark.jpg");

  const pageA = await context.newPage();
  await openOnboarding(pageA, session.accessToken, session.refreshToken);
  await uploadLibrary(pageA, good);
  await uploadLibrary(pageA, good);
  await uploadLibrary(pageA, dark);
  await pageA.getByTestId("checkin-photo-blur-warning").waitFor({ timeout: 25_000 });
  await pageA.screenshot({ path: path.join(ART, "a3-onb-warning.png"), fullPage: true });

  await pageA.getByTestId("checkin-photo-blur-retake").click();
  await pageA.getByTestId("onboarding-photo-retake-input").setInputFiles(good);
  await pageA.waitForTimeout(3500);
  if ((await pageA.getByTestId("checkin-photo-blur-warning").count()) !== 0) {
    throw new Error("warning still visible after retake");
  }
  if ((await pageA.locator("figure img").count()) !== 3) {
    throw new Error("photo count after retake is not 3");
  }
  if (await pageA.getByText(/Tối đa 3 ảnh/).count()) {
    throw new Error("max photos hint visible after retake at 3/3");
  }
  await pageA.screenshot({ path: path.join(ART, "a3-onb-after-retake.png"), fullPage: true });

  const pageB = await context.newPage();
  await openOnboarding(pageB, session.accessToken, session.refreshToken);
  await uploadLibrary(pageB, good);
  await uploadLibrary(pageB, dark);
  await pageB.getByTestId("checkin-photo-blur-warning").waitFor({ timeout: 25_000 });
  await pageB.getByTestId("onboarding-photo-remove-1").click();
  await pageB.waitForTimeout(800);
  if ((await pageB.getByTestId("checkin-photo-blur-warning").count()) > 0) {
    throw new Error("warning still visible after delete");
  }
  await pageB.screenshot({ path: path.join(ART, "a3-onb-after-delete.png"), fullPage: true });

  const hashes: Record<string, string> = {};
  for (const name of [
    "a3-onb-warning.png",
    "a3-onb-after-retake.png",
    "a3-onb-after-delete.png",
  ]) {
    const p = path.join(ART, name);
    hashes[name] = crypto.createHash("sha256").update(fs.readFileSync(p)).digest("hex");
  }
  console.log(JSON.stringify({ artifacts: ART, sha256: hashes }, null, 2));

  await browser.close();
  await api.dispose();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});