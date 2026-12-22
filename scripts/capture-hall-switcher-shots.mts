import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";
import playwright from "playwright";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = "/opt/cursor/artifacts";
mkdirSync(outDir, { recursive: true });

const shots: { name: string; w: number; h: number; theme: "light" | "dark"; picker?: boolean }[] = [
  { name: "hall-chip-360-light", w: 360, h: 780, theme: "light" },
  { name: "hall-chip-360-dark", w: 360, h: 780, theme: "dark" },
  { name: "hall-picker-360-light", w: 360, h: 780, theme: "light", picker: true },
  { name: "hall-picker-360-dark", w: 360, h: 780, theme: "dark", picker: true },
  { name: "hall-chip-390-light", w: 390, h: 844, theme: "light" },
  { name: "hall-chip-390-dark", w: 390, h: 844, theme: "dark" },
  { name: "hall-picker-390-light", w: 390, h: 844, theme: "light", picker: true },
  { name: "hall-picker-390-dark", w: 390, h: 844, theme: "dark", picker: true },
  { name: "hall-chip-ipad-light", w: 768, h: 1024, theme: "light" },
  { name: "hall-chip-ipad-dark", w: 768, h: 1024, theme: "dark" },
  { name: "hall-picker-ipad-light", w: 768, h: 1024, theme: "light", picker: true },
  { name: "hall-picker-ipad-dark", w: 768, h: 1024, theme: "dark", picker: true },
  { name: "hall-chip-ipad-820-light", w: 820, h: 1180, theme: "light" },
  { name: "hall-chip-ipad-820-dark", w: 820, h: 1180, theme: "dark" },
  { name: "hall-picker-ipad-820-light", w: 820, h: 1180, theme: "light", picker: true },
  { name: "hall-picker-ipad-820-dark", w: 820, h: 1180, theme: "dark", picker: true },
];

function waitForReady(port: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const start = Date.now();
    const tick = () => {
      fetch(`http://127.0.0.1:${port}/vi/dev/sanh?tab=lobby`)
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

const port = 3199;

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
      tab: "lobby",
      theme: shot.theme,
      w: String(shot.w),
      h: String(shot.h),
      ...(shot.picker ? { picker: "1" } : {}),
    });
    await page.goto(`http://127.0.0.1:${port}/vi/dev/sanh?${qs.toString()}`, { waitUntil: "networkidle" });
    await page.waitForSelector('[data-testid="beda-hall"]', { timeout: 30_000 });
    if (shot.picker) await page.waitForSelector('[data-testid="beda-hall-sheet"]', { timeout: 10_000 });
    await page.screenshot({ path: join(outDir, `${shot.name}.png`), fullPage: false });
    await page.close();
  }
  await browser.close();
  console.log(`Saved ${shots.length} screenshots to ${outDir}`);
} finally {
  server.kill("SIGTERM");
}