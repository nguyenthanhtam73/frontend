import playwright from "playwright";

const port = Number(process.env.PHONG_DEV_PORT ?? "3199");

async function tapGridOpensCabinet(
  width: number,
  height: number,
  bubble = false,
): Promise<number> {
  const browser = await playwright.chromium.launch();
  const page = await browser.newPage({ viewport: { width, height } });
  const qs = new URLSearchParams({
    w: String(width),
    h: String(height),
    cabinetOpen: "0",
    cabinet: "empty",
  });
  if (bubble) qs.set("bubble", "1");
  await page.goto(`http://127.0.0.1:${port}/vi/dev/phong?${qs}`, {
    waitUntil: "networkidle",
  });
  await page.waitForSelector('[data-testid="beda-shelf"]', { timeout: 60_000 });
  const btn = page.locator('[data-testid="beda-shelf"]');
  const box = await btn.boundingBox();
  if (!box) throw new Error(`${width}x${height}: shelf has no box`);
  const rows = 5;
  const cols = 5;
  let hits = 0;
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const x = box.x + ((col + 0.5) / cols) * box.width;
      const y = box.y + ((row + 0.5) / rows) * box.height;
      const top = await page.evaluate(
        ({ px, py }) => {
          const el = document.elementFromPoint(px, py);
          return el?.closest('[data-testid="beda-shelf"]') != null;
        },
        { px: x, py: y },
      );
      if (top) hits += 1;
    }
  }
  await browser.close();
  if (hits !== rows * cols) {
    throw new Error(`${width}x${height}${bubble ? " bubble" : ""}: tap grid ${hits}/${rows * cols}`);
  }
  console.log(`shelf tap grid ok ${width}x${height}${bubble ? " bubble" : ""} (${hits}/${rows * cols})`);
  return hits;
}

for (const bubble of [false, true]) {
  await tapGridOpensCabinet(360, 780, bubble);
  await tapGridOpensCabinet(390, 844, bubble);
  await tapGridOpensCabinet(820, 1180, bubble);
}
console.log("shelf tap verification passed");