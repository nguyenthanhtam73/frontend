/**
 * Prod check-in upload timing (390px, CPU 4×): median of 5 runs per fixture.
 * Uses performance marks in the page around setInputFiles + real measure path.
 * Run: E2E_API_URL=https://api.dadiary.vn npx tsx scripts/a3-measure-quality.ts
 */
import path from "node:path";

import { chromium, devices, request } from "@playwright/test";

import {
  FIXTURE_DIR,
  authCheckInPage,
  measureUploadQualityMs,
  median,
} from "./a3-playwright-helpers";

const BASE = (process.env.SCREENSHOT_BASE_URL ?? "http://127.0.0.1:3000").replace(
  /\/$/,
  "",
);

const FIXTURES = [
  "good-light.jpg",
  "deep-skin-ok.jpg",
  "dark.jpg",
  "backlit.jpg",
  "blur.jpg",
] as const;

const RUNS = 5;

async function main() {
  const api = await request.newContext();
  const browser = await chromium.launch();
  const context = await browser.newContext({
    ...devices["iPhone 12"],
    viewport: { width: 390, height: 844 },
  });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });

  const table: { fixture: string; medianMs: number; runs: number[] }[] = [];

  for (const fixture of FIXTURES) {
    const filePath = path.join(FIXTURE_DIR, fixture);
    const runs: number[] = [];
    for (let i = 0; i < RUNS; i++) {
      await authCheckInPage(page, BASE, api);
      runs.push(await measureUploadQualityMs(page, filePath));
    }
    table.push({ fixture, medianMs: Math.round(median(runs)), runs: runs.map(Math.round) });
  }

  console.log(JSON.stringify({ cpuThrottle: "4x", viewport: "390x844", table }, null, 2));
  await browser.close();
  await api.dispose();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});