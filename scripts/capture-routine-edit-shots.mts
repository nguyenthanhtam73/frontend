import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";
import playwright from "playwright";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = "/opt/cursor/artifacts/panel1b-routine-edit-fe";
mkdirSync(outDir, { recursive: true });

const shots: { name: string; w: number; h: number; theme: "light" | "dark" }[] = [
  { name: "edit-360-light", w: 360, h: 800, theme: "light" },
  { name: "edit-360-dark", w: 360, h: 800, theme: "dark" },
  { name: "edit-390-light", w: 390, h: 844, theme: "light" },
  { name: "edit-390-dark", w: 390, h: 844, theme: "dark" },
  { name: "edit-ipad-light", w: 820, h: 1180, theme: "light" },
  { name: "edit-ipad-dark", w: 820, h: 1180, theme: "dark" },
];

function waitForReady(port: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const start = Date.now();
    const tick = () => {
      fetch(`http://127.0.0.1:${port}/vi/dev/phong?routine=filled&open=1&edit=1`)
        .then((res) => {
          if (res.ok) resolve();
          else if (Date.now() - start > 120_000) reject(new Error("dev server timeout"));
          else setTimeout(tick, 500);
        })
        .catch(() => {
          if (Date.now() - start > 120_000) reject(new Error("dev server timeout"));
          else setTimeout(tick, 500);
        });
    };
    tick();
  });
}

const port = 3198;

const server = spawn("npm", ["run", "dev", "--", "-p", String(port)], {
  cwd: root,
  stdio: "ignore",
  env: { ...process.env },
});

try {
  await waitForReady(port);
  const browser = await playwright.chromium.launch();
  for (const shot of shots) {
    const page = await browser.newPage({ viewport: { width: shot.w, height: shot.h } });
    const qs = new URLSearchParams({
      routine: "filled",
      open: "1",
      edit: "1",
      theme: shot.theme,
      w: String(shot.w),
      h: String(shot.h),
    });
    await page.goto(`http://127.0.0.1:${port}/vi/dev/phong?${qs.toString()}`, {
      waitUntil: "networkidle",
    });
    await page.waitForSelector('[data-testid="beda-routine-editing"]', { timeout: 30_000 });
    await page.waitForSelector('[data-testid="beda-routine-edit-save"]', { timeout: 10_000 });
    const overflow = await page.evaluate(() => {
      const el = document.querySelector(".beda-game");
      const target = el ?? document.documentElement;
      return {
        scrollWidth: target.scrollWidth,
        clientWidth: target.clientWidth,
      };
    });
    if (overflow.scrollWidth > overflow.clientWidth) {
      throw new Error(
        `horizontal overflow on ${shot.name}: ${overflow.scrollWidth} > ${overflow.clientWidth}`,
      );
    }
    await page.screenshot({ path: join(outDir, `${shot.name}.png`), fullPage: false });
    await page.close();
  }
  await browser.close();
  console.log(`Saved ${shots.length} screenshots to ${outDir}`);
} finally {
  server.kill("SIGTERM");
}