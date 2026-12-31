/**
 * Onboarding: warning persists when good photo added; clears after bad removed.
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

async function uploadOne(page: import("@playwright/test").Page, filePath: string) {
  await page.locator('input[type="file"][multiple]').first().setInputFiles(filePath);
  await page.waitForTimeout(2200);
}

async function main() {
  fs.mkdirSync(ART, { recursive: true });
  const api = await request.newContext();
  const session = await registerFreeUser(api);
  const browser = await chromium.launch();
  const page = await (
    await browser.newContext({
      ...devices["iPhone 12"],
      viewport: { width: 390, height: 844 },
    })
  ).newPage();
  await injectAccessToken(page, session.accessToken, session.refreshToken);
  await page.goto(`${BASE}/vi/onboarding`, { waitUntil: "domcontentloaded" });
  await page.getByTestId("onboarding-step-skin-profile").waitFor({ timeout: 60_000 });

  const good = path.join(FIXTURE_DIR, "good-light.jpg");
  const dark = path.join(FIXTURE_DIR, "dark.jpg");

  await uploadOne(page, good);
  await uploadOne(page, dark);
  await page.getByTestId("checkin-photo-blur-warning").waitFor({ timeout: 25_000 });
  await uploadOne(page, good);
  if ((await page.getByTestId("checkin-photo-blur-warning").count()) !== 1) {
    throw new Error("warning should remain after adding a good photo");
  }
  if ((await page.locator("figure img").count()) !== 3) {
    throw new Error("expected three staged photos");
  }
  const warnPath = path.join(ART, "a3-onb-bad-plus-good-warning.png");
  await page.screenshot({ path: warnPath, fullPage: true });

  await page.getByTestId("onboarding-photo-remove-1").click();
  await page.waitForTimeout(800);
  if ((await page.getByTestId("checkin-photo-blur-warning").count()) > 0) {
    throw new Error("warning should clear after deleting bad photo");
  }
  const delPath = path.join(ART, "a3-onb-after-delete-bad.png");
  await page.screenshot({ path: delPath, fullPage: true });

  const hashes = {
    "a3-onb-bad-plus-good-warning.png": crypto
      .createHash("sha256")
      .update(fs.readFileSync(warnPath))
      .digest("hex"),
    "a3-onb-after-delete-bad.png": crypto
      .createHash("sha256")
      .update(fs.readFileSync(delPath))
      .digest("hex"),
  };
  console.log(
    JSON.stringify(
      {
        artifacts: ART,
        paths: [warnPath, delPath],
        sha256: hashes,
      },
      null,
      2,
    ),
  );

  await browser.close();
  await api.dispose();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});