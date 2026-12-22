import playwright from "playwright";

const port = Number(process.env.PHONG_DEV_PORT ?? "3199");

async function tapGridOpensJournal(width: number, height: number): Promise<void> {
  const browser = await playwright.chromium.launch();
  const page = await browser.newPage({ viewport: { width, height } });
  await page.goto(`http://127.0.0.1:${port}/vi/dev/phong?journal=form&w=${width}&h=${height}`, {
    waitUntil: "networkidle",
  });
  await page.waitForSelector('[data-testid="beda-journal-prop"]', { timeout: 60_000 });
  const hero = page.locator('[data-testid="beda-hero"]');
  const heroPe = await hero.evaluate((el) => getComputedStyle(el).pointerEvents);
  if (heroPe !== "none") {
    throw new Error(`${width}x${height}: expected hero pointer-events none, got ${heroPe}`);
  }
  const btn = page.locator('[data-testid="beda-journal-prop"]');
  const box = await btn.boundingBox();
  if (!box) throw new Error(`${width}x${height}: journal prop has no box`);
  const rows = 5;
  const cols = 5;
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const x = ((col + 0.5) / cols) * box.width;
      const y = ((row + 0.5) / rows) * box.height;
      const sheet = page.locator('[data-testid="beda-journal-sheet"]');
      if (await sheet.isVisible()) {
        await page.locator('[data-testid="beda-journal-close"]').click();
        await sheet.waitFor({ state: "hidden", timeout: 10_000 });
      }
      await btn.click({ position: { x, y } });
      await page.waitForSelector('[data-testid="beda-journal-form"]', { timeout: 10_000 });
    }
  }
  await browser.close();
  console.log(`tap grid ok ${width}x${height} (${rows * cols} cells)`);
}

await tapGridOpensJournal(360, 800);
await tapGridOpensJournal(390, 844);
console.log("journal tap verification passed");