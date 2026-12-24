import { test, expect } from "@playwright/test";

/**
 * Bé Da Sảnh chung ↔ Phòng bạn bè — no error boundary on entry.
 * Requires E2E_WEB_URL with a logged-in mascot session (see test/e2e/README-SMOKE.txt).
 */
test.describe("Bé Da spa round-trip", () => {
  test.skip(!process.env.E2E_BEDA_SPA, "Set E2E_BEDA_SPA=1 with a seeded session to run");

  test("lobby → Vào phòng → ready has no page error", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });

    await page.goto("/be-da");
    await page.getByTestId("beda-game").waitFor({ state: "visible", timeout: 60_000 });

    const enterRoom = page.getByTestId("beda-spa-entry").getByRole("button").filter({ hasText: /Vào phòng/ }).first();
    if ((await enterRoom.count()) === 0) {
      test.skip(true, "No active room pill on this account");
    }
    await enterRoom.click();

    await page.getByTestId("beda-room-loading").waitFor({ state: "visible", timeout: 15_000 });
    await page.getByTestId("beda-spa-floor").waitFor({ state: "visible", timeout: 45_000 });

    await expect(page.getByText("Đã có lỗi xảy ra")).toHaveCount(0);
    expect(errors, errors.join("\n")).toEqual([]);
  });
});