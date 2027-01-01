/**
 * Short-viewport screenshots for onboarding v3 (in-app browsers).
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";

const OUT = "/opt/cursor/artifacts/onboarding-v3";
const BASE = process.env.E2E_WEB_URL || "http://127.0.0.1:3001";

const SKIN_IDS = ["oily", "dry", "combo", "normal", "sensitive"];

async function hideDevChrome(page) {
  await page.addStyleTag({
    content: `
      nextjs-portal, [data-nextjs-toast], [data-next-mark-loading] { display: none !important; }
    `,
  });
}

async function prep(page, pathSuffix) {
  await page.goto(`${BASE}${pathSuffix}`, { waitUntil: "domcontentloaded", timeout: 120_000 });
  await page.waitForFunction(
    () => document.body.getAttribute("data-onboarding-v3-preview") === "1",
    { timeout: 60_000 },
  );
  await page.getByTestId("onboarding-v3-shell").waitFor({ timeout: 60_000 });
  await hideDevChrome(page);
  await page.waitForTimeout(350);
}

async function assertNoDocumentScroll(page, name) {
  const scroll = await page.evaluate(() => ({
    sh: document.documentElement.scrollHeight,
    ch: document.documentElement.clientHeight,
  }));
  if (scroll.sh > scroll.ch + 2) {
    throw new Error(`${name}: document scrolls (${scroll.sh} > ${scroll.ch})`);
  }
}

async function assertSkinTapTargets(page, name) {
  const prefer = page.getByTestId("onboarding-v3-skin-prefer-ai");
  await prefer.waitFor({ state: "visible" });
  const primary = page.getByTestId("onboarding-v3-primary");
  await primary.waitFor({ state: "visible" });
  const vp = page.viewportSize();
  for (const id of SKIN_IDS) {
    const row = page.getByTestId(`onboarding-v3-skin-${id}`);
    await row.waitFor({ state: "visible" });
    const box = await row.boundingBox();
    if (!box) throw new Error(`${name}: missing box for ${id}`);
    if (box.y + box.height > (vp?.height ?? 0) + 1) {
      throw new Error(`${name}: row ${id} clipped below viewport`);
    }
  }
}

async function shot(page, name, viewport, { verifySkin = false, allowDocumentScroll = false } = {}) {
  await page.setViewportSize(viewport);
  if (!allowDocumentScroll) {
    await assertNoDocumentScroll(page, name);
  }
  if (verifySkin) {
    await assertSkinTapTargets(page, name);
  }
  const file = path.join(OUT, `${name}.png`);
  await page.screenshot({ path: file, fullPage: false });
  return file;
}

fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage({ locale: "vi-VN" });

await prep(page, "/vi/dev/onboarding-v3?screen=skin-type&pick=combo");
await shot(page, "skin-combo-390x844", { width: 390, height: 844 }, { verifySkin: true });
await prep(page, "/vi/dev/onboarding-v3?screen=skin-type&pick=combo");
await shot(page, "skin-combo-360x740", { width: 360, height: 740 }, { verifySkin: true });
await prep(page, "/vi/dev/onboarding-v3?screen=skin-type&pick=combo");
await shot(page, "skin-combo-360x640", { width: 360, height: 640 }, { verifySkin: true });
await prep(page, "/vi/dev/onboarding-v3?screen=skin-type&pick=combo");
await shot(page, "skin-combo-320x568", { width: 320, height: 568 }, { allowDocumentScroll: true });

await prep(page, "/vi/dev/onboarding-v3?screen=goal&pick=glow");
await shot(page, "goal-glow-360x640", { width: 360, height: 640 });

await prep(page, "/vi/dev/onboarding-v3?screen=concerns&pick=acne,dryness,redness");
await shot(page, "concerns-three-360x640", { width: 360, height: 640 });

await browser.close();
console.log(`Short-viewport screenshots saved under ${OUT}`);