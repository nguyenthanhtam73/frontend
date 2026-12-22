import playwright from "playwright";

const port = Number(process.env.PHONG_DEV_PORT ?? "3199");

async function frameTapGrid(
  width: number,
  height: number,
  options: { bubble?: boolean; routine?: "empty" | "filled" } = {},
): Promise<number> {
  const { bubble = false, routine = "empty" } = options;
  const browser = await playwright.chromium.launch();
  const page = await browser.newPage({ viewport: { width, height } });
  const qs = new URLSearchParams({
    w: String(width),
    h: String(height),
    progressOpen: "0",
    bubble: bubble ? "1" : "0",
  });
  if (routine === "filled") qs.set("routine", "filled");
  await page.goto(`http://127.0.0.1:${port}/vi/dev/phong?${qs}`, {
    waitUntil: "networkidle",
  });
  await page.waitForSelector('[data-testid="beda-progress-frame"]', { timeout: 60_000 });
  const btn = page.locator('[data-testid="beda-progress-frame"]');
  const box = await btn.boundingBox();
  if (!box) throw new Error(`${width}x${height}: progress frame has no box`);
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
          return el?.closest('[data-testid="beda-progress-frame"]') != null;
        },
        { px: x, py: y },
      );
      if (top) hits += 1;
    }
  }
  await browser.close();
  const tag = `${width}x${height}${bubble ? " bubble" : ""}${routine === "filled" ? " filled" : ""}`;
  if (hits !== rows * cols) {
    throw new Error(`${tag}: frame tap grid ${hits}/${rows * cols}`);
  }
  console.log(`progress frame tap grid ok ${tag} (${hits}/${rows * cols})`);
  return hits;
}

async function neighborStillTappable(
  width: number,
  height: number,
  routine: "empty" | "filled" = "empty",
): Promise<void> {
  const browser = await playwright.chromium.launch();
  const page = await browser.newPage({ viewport: { width, height } });
  const qs = new URLSearchParams({ w: String(width), h: String(height) });
  if (routine === "filled") qs.set("routine", "filled");
  await page.goto(`http://127.0.0.1:${port}/vi/dev/phong?${qs}`, {
    waitUntil: "networkidle",
  });
  await page.waitForSelector('[data-testid="beda-progress-frame"]', { timeout: 60_000 });
  const targets = [
    "beda-mirror-sink",
    "beda-shelf",
    "beda-journal-prop",
    "beda-cabinet",
    "beda-quest",
  ] as const;
  for (const id of targets) {
    const locator = page.locator(`[data-testid="${id}"]`);
    const box = await locator.boundingBox();
    if (!box) throw new Error(`${width}x${height}: missing ${id}`);
    const cx = box.x + box.width / 2;
    const cy = box.y + box.height / 2;
    const hit = await page.evaluate(
      ({ px, py, testId }) => {
        const el = document.elementFromPoint(px, py);
        return el?.closest(`[data-testid="${testId}"]`) != null;
      },
      { px: cx, py: cy, testId: id },
    );
    if (!hit) throw new Error(`${width}x${height}${routine === "filled" ? " filled" : ""}: ${id} center not tappable`);
  }
  const door = page.locator(".beda-door");
  const doorBox = await door.boundingBox();
  if (!doorBox) throw new Error(`${width}x${height}: missing beda-door`);
  const doorHit = await page.evaluate(
    ({ px, py }) => {
      const el = document.elementFromPoint(px, py);
      return el?.closest(".beda-door") != null;
    },
    { px: doorBox.x + doorBox.width / 2, py: doorBox.y + doorBox.height / 2 },
  );
  if (!doorHit) throw new Error(`${width}x${height}: beda-door center not tappable`);
  await browser.close();
  console.log(`neighbor taps ok ${width}x${height}${routine === "filled" ? " filled" : ""}`);
}

const sizes = [
  [360, 800],
  [375, 812],
  [390, 844],
  [820, 1180],
] as const;

for (const routine of ["empty", "filled"] as const) {
  for (const bubble of [false, true]) {
    for (const [w, h] of sizes) {
      await frameTapGrid(w, h, { bubble, routine });
    }
  }
}
for (const routine of ["empty", "filled"] as const) {
  for (const [w, h] of sizes) {
    await neighborStillTappable(w, h, routine);
  }
}
console.log("progress frame tap verification passed");