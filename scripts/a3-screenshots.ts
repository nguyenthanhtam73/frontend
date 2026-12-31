/**
 * 390px prod screenshots from real fixture uploads (setInputFiles). Not CI.
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

import { chromium, devices, request } from "@playwright/test";

import { authCheckInPage, FIXTURE_DIR, uploadFrontPhoto } from "./a3-playwright-helpers";

const BASE = (process.env.SCREENSHOT_BASE_URL ?? "http://127.0.0.1:3000").replace(
  /\/$/,
  "",
);
const ART = "/opt/cursor/artifacts";
fs.mkdirSync(ART, { recursive: true });

const shots: { file: string; fixture: string; expectWarning: boolean }[] = [
  { file: "a3-good.png", fixture: "good-light.jpg", expectWarning: false },
  { file: "a3-deep-skin-ok.png", fixture: "deep-skin-ok.jpg", expectWarning: false },
  { file: "a3-dark.png", fixture: "dark.jpg", expectWarning: true },
  { file: "a3-backlit.png", fixture: "backlit.jpg", expectWarning: true },
  { file: "a3-blur.png", fixture: "blur.jpg", expectWarning: true },
];

async function main() {
  const api = await request.newContext();
  const browser = await chromium.launch();
  const context = await browser.newContext({
    ...devices["iPhone 12"],
    viewport: { width: 390, height: 844 },
  });
  const page = await context.newPage();

  const hashes: Record<string, string> = {};

  for (const { file, fixture, expectWarning } of shots) {
    await authCheckInPage(page, BASE, api);
    await uploadFrontPhoto(page, path.join(FIXTURE_DIR, fixture));
    if (expectWarning) {
      await page.getByTestId("checkin-photo-blur-warning").waitFor({ timeout: 20_000 });
    } else {
      await page.waitForTimeout(2_500);
      if ((await page.getByTestId("checkin-photo-blur-warning").count()) > 0) {
        throw new Error(`unexpected warning for ${fixture}`);
      }
    }
    await page.evaluate(() => window.scrollTo(0, 0));
    const out = path.join(ART, file);
    await page.screenshot({ path: out, fullPage: true });
    hashes[file] = crypto.createHash("sha256").update(fs.readFileSync(out)).digest("hex");
  }

  console.log(JSON.stringify({ artifacts: ART, sha256: hashes }, null, 2));
  await browser.close();
  await api.dispose();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});