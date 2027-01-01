/**
 * Onboarding v3 dev preview screenshots — local only, no production API.
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";

const OUT = "/opt/cursor/artifacts/onboarding-v3";
const BASE = process.env.E2E_WEB_URL || "http://127.0.0.1:3001";
const VIEWPORT = { width: 390, height: 844 };

async function hideDevChrome(page) {
  await page.addStyleTag({
    content: `
      nextjs-portal, [data-nextjs-toast], [data-next-mark-loading] { display: none !important; }
    `,
  });
}

async function shotPage(page, name) {
  await page.setViewportSize(VIEWPORT);
  await hideDevChrome(page);
  await page.waitForTimeout(400);
  const file = path.join(OUT, `${name}.png`);
  await page.screenshot({ path: file, fullPage: false });
  const scroll = await page.evaluate(() => ({
    sh: document.documentElement.scrollHeight,
    ch: document.documentElement.clientHeight,
  }));
  if (scroll.sh > scroll.ch + 2) {
    throw new Error(`${name}: page scrolls (${scroll.sh} > ${scroll.ch})`);
  }
  return file;
}

const SHOTS = [
  ["goal-empty", "/vi/dev/onboarding-v3?screen=goal"],
  ["goal-selected-glow", "/vi/dev/onboarding-v3?screen=goal&pick=glow"],
  ["concerns-three", "/vi/dev/onboarding-v3?screen=concerns&pick=acne,dryness,redness"],
  ["skin-selected-combo", "/vi/dev/onboarding-v3?screen=skin-type&pick=combo"],
];

fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch();

for (const scheme of ["light", "dark"]) {
  const context = await browser.newContext({ locale: "vi-VN", colorScheme: scheme });
  const page = await context.newPage();
  if (scheme === "dark") {
    await page.emulateMedia({ colorScheme: "dark" });
  }

  for (const [name, pathSuffix] of SHOTS) {
    await page.goto(`${BASE}${pathSuffix}`, { waitUntil: "domcontentloaded", timeout: 120_000 });
    await page.waitForFunction(
      () => document.body.getAttribute("data-onboarding-v3-preview") === "1",
      { timeout: 60_000 },
    );
    if (scheme === "dark") {
      await page.evaluate(() => document.documentElement.classList.add("dark"));
    } else {
      await page.evaluate(() => document.documentElement.classList.remove("dark"));
    }
    await page.getByTestId("onboarding-v3-shell").waitFor({ timeout: 60_000 });
    await shotPage(page, `${name}-${scheme}`);
  }

  await context.close();
}

await browser.close();
console.log(`Screenshots saved under ${OUT}`);