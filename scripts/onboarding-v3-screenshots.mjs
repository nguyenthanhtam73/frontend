/**
 * Onboarding v3 dev preview screenshots — local only, no production API.
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";

const OUT = "/opt/cursor/artifacts/onboarding-v3";
const BASE = process.env.E2E_WEB_URL || "http://127.0.0.1:3001";

async function hideDevChrome(page) {
  await page.addStyleTag({
    content: `
      nextjs-portal, [data-nextjs-toast], [data-next-mark-loading] { display: none !important; }
    `,
  });
}

async function shotPage(page, name, viewport) {
  await page.setViewportSize(viewport);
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

fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch();
const context = await browser.newContext({ locale: "vi-VN", colorScheme: "light" });
const page = await context.newPage();

const shots = [
  ["goal-empty", "/vi/dev/onboarding-v3?screen=goal", { width: 390, height: 844 }],
  ["goal-clear-acne", "/vi/dev/onboarding-v3?screen=goal&pick=clear_acne", { width: 390, height: 844 }],
  ["concerns-one", "/vi/dev/onboarding-v3?screen=concerns&pick=acne", { width: 390, height: 844 }],
  [
    "concerns-three",
    "/vi/dev/onboarding-v3?screen=concerns&pick=acne,dryness,redness",
    { width: 390, height: 844 },
  ],
  ["skin-combo", "/vi/dev/onboarding-v3?screen=skin-type&pick=combo", { width: 390, height: 844 }],
  ["skin-prefer-ai", "/vi/dev/onboarding-v3?screen=skin-type&pick=prefer_not", { width: 390, height: 844 }],
  ["skin-type-tall-360", "/vi/dev/onboarding-v3?screen=skin-type&pick=combo", { width: 360, height: 740 }],
];

for (const [name, pathSuffix, viewport] of shots) {
  await page.goto(`${BASE}${pathSuffix}`, { waitUntil: "domcontentloaded", timeout: 120_000 });
  await page.getByTestId("onboarding-v3-shell").waitFor({ timeout: 60_000 });
  await shotPage(page, name, viewport);
}

{
  const pageDark = await context.newPage();
  await pageDark.goto(`${BASE}/vi/dev/onboarding-v3?screen=goal&pick=glow`, {
    waitUntil: "domcontentloaded",
  });
  await pageDark.getByTestId("onboarding-v3-shell").waitFor();
  await pageDark.emulateMedia({ colorScheme: "dark" });
  await shotPage(pageDark, "goal-glow-dark-390", { width: 390, height: 844 });
}

await browser.close();
console.log(`Screenshots saved under ${OUT}`);