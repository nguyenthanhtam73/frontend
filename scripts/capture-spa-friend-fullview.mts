import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";
import playwright from "playwright";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = "/opt/cursor/artifacts";
mkdirSync(outDir, { recursive: true });

const shots = [
  { name: "spa-friend-full-820-light", w: 820, h: 1180, theme: "light" as const },
  { name: "spa-friend-full-820-dark", w: 820, h: 1180, theme: "dark" as const },
  { name: "spa-friend-full-390-light", w: 390, h: 844, theme: "light" as const },
  { name: "spa-friend-full-390-dark", w: 390, h: 844, theme: "dark" as const },
];

function waitForReady(port: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const start = Date.now();
    const tick = () => {
      fetch(`http://127.0.0.1:${port}/vi/dev/phong?spa=1&friend=1`)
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

const port = 3210;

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
    await page.addInitScript((theme) => {
      window.localStorage.setItem("theme", theme);
    }, shot.theme);
    const qs = new URLSearchParams({
      spa: "1",
      friend: "1",
      theme: shot.theme,
      w: String(shot.w),
      h: String(shot.h),
    });
    await page.goto(`http://127.0.0.1:${port}/vi/dev/phong?${qs.toString()}`, { waitUntil: "load" });
    await page.waitForSelector('[data-testid="beda-spa"]', { timeout: 30_000 });
    await page.waitForSelector('[data-testid="beda-actions"]', { timeout: 30_000 });
    await page.waitForSelector('[data-testid="beda-cheer"]', { timeout: 10_000 });
    if (shot.theme === "dark") {
      await page.waitForFunction(() => document.documentElement.classList.contains("dark"), { timeout: 30_000 });
      await page.waitForFunction(
        () => document.querySelector(".beda-game")?.getAttribute("data-sky") === "night",
        { timeout: 30_000 },
      );
    } else {
      await page.waitForFunction(() => !document.documentElement.classList.contains("dark"), { timeout: 10_000 });
    }
    const isDark = await page.evaluate(() => document.documentElement.classList.contains("dark"));
    if (shot.theme === "dark" && !isDark) {
      throw new Error(`Expected dark mode for ${shot.name}`);
    }
    if (shot.theme === "light" && isDark) {
      throw new Error(`Expected light mode for ${shot.name}`);
    }
    const sky = await page.getAttribute(".beda-game", "data-sky");
    if (shot.theme === "dark" && sky !== "night") {
      throw new Error(`Expected night sky in dark mode for ${shot.name}, got ${sky}`);
    }
    await page.screenshot({ path: join(outDir, `${shot.name}.png`), fullPage: false });
    await page.close();
  }
  await browser.close();
  console.log(`Saved ${shots.length} full-viewport spa screenshots to ${outDir}`);
} finally {
  server.kill("SIGTERM");
}