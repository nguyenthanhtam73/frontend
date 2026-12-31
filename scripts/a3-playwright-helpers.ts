import type { APIRequestContext, Page } from "@playwright/test";

import {
  completeOnboardingViaApi,
  registerFreeUser,
} from "../test/e2e/helpers/api";
import { injectAccessToken, injectSkipFaceCapture } from "../test/e2e/helpers/browser";

export const FIXTURE_DIR = new URL(
  "../test/fixtures/a3-photo-quality/",
  import.meta.url,
).pathname;

export async function authCheckInPage(
  page: Page,
  baseUrl: string,
  api: APIRequestContext,
): Promise<void> {
  const session = await registerFreeUser(api);
  await completeOnboardingViaApi(api, session.accessToken, { locale: "vi" });
  await injectAccessToken(page, session.accessToken, session.refreshToken);
  await injectSkipFaceCapture(page, false);
  await page.goto(`${baseUrl}/vi/check-in`, { waitUntil: "domcontentloaded" });
  const photoMode = page.getByTestId("checkin-mode-photo");
  if (await photoMode.isVisible()) {
    await photoMode.click();
  }
  await page.getByTestId("checkin-photo-slot-front").waitFor({ timeout: 60_000 });
}

export async function uploadFrontPhoto(page: Page, filePath: string): Promise<void> {
  const input = page.getByTestId("checkin-photo-slot-front").locator('input[type="file"]');
  await input.setInputFiles(filePath);
  await page.locator('[data-testid="checkin-photo-slot-front"] img').waitFor({
    timeout: 30_000,
  });
}

/** Time from mark before setInputFiles until preview + quality async window ends. */
export async function measureUploadQualityMs(
  page: Page,
  filePath: string,
): Promise<number> {
  await page.evaluate(() => {
    performance.clearMarks();
    performance.clearMeasures();
    performance.mark("a3-quality-start");
  });
  await uploadFrontPhoto(page, filePath);
  await page
    .getByText(/Đang chuẩn bị ảnh/)
    .waitFor({ state: "hidden", timeout: 15_000 })
  await page.waitForTimeout(2_500);
  return page.evaluate(() => {
    performance.mark("a3-quality-end");
    performance.measure("a3-quality", "a3-quality-start", "a3-quality-end");
    const e = performance.getEntriesByName("a3-quality")[0];
    return e?.duration ?? -1;
  });
}

export function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}