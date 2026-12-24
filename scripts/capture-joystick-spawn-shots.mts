import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { dirname } from "node:path";
import { spawn } from "node:child_process";
import playwright from "playwright";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = "/opt/cursor/artifacts/joystick-spawn";
mkdirSync(outDir, { recursive: true });

type Shot = {
  name: string;
  path: "sanh" | "phong";
  w: number;
  h: number;
  theme: "light" | "dark";
  extra?: Record<string, string>;
};

const shots: Shot[] = [
  { name: "sanh-820-light", path: "sanh", w: 820, h: 1180, theme: "light", extra: { tab: "lobby" } },
  { name: "sanh-820-dark", path: "sanh", w: 820, h: 1180, theme: "dark", extra: { tab: "lobby" } },
  { name: "sanh-390-light", path: "sanh", w: 390, h: 844, theme: "light", extra: { tab: "lobby" } },
  { name: "sanh-390-dark", path: "sanh", w: 390, h: 844, theme: "dark", extra: { tab: "lobby" } },
  { name: "phong-820-light", path: "phong", w: 820, h: 1180, theme: "light", extra: { spa: "1" } },
  { name: "phong-820-dark", path: "phong", w: 820, h: 1180, theme: "dark", extra: { spa: "1" } },
  { name: "phong-390-light", path: "phong", w: 390, h: 844, theme: "light", extra: { spa: "1" } },
  { name: "phong-390-dark", path: "phong", w: 390, h: 844, theme: "dark", extra: { spa: "1" } },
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

async function nudgeJoystick(page: playwright.Page) {
  const joy = page.locator('[data-testid="beda-joystick"]');
  await joy.waitFor({ state: "visible", timeout: 30_000 });
  const box = await joy.boundingBox();
  if (!box) return;
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.mouse.move(cx - 22, cy - 28, { steps: 6 });
  await page.waitForTimeout(280);
}

const port = 3212;

const server = spawn("npm", ["run", "dev", "--", "-p", String(port)], {
  cwd: root,
  stdio: "ignore",
  env: { ...process.env },
});

const paths: string[] = [];

try {
  await waitForReady(port);
  const browser = await playwright.chromium.launch();
  for (const shot of shots) {
    const page = await browser.newPage({ viewport: { width: shot.w, height: shot.h } });
    const qs = new URLSearchParams({
      theme: shot.theme,
      w: String(shot.w),
      h: String(shot.h),
      ...(shot.extra ?? {}),
    });
    await page.goto(`http://127.0.0.1:${port}/vi/dev/${shot.path}?${qs.toString()}`, { waitUntil: "load" });
  if (shot.path === "sanh") {
      await page.waitForSelector('[data-testid="beda-lobby"]', { timeout: 60_000 });
    } else {
      await page.waitForSelector('[data-testid="beda-spa"]', { timeout: 60_000 });
      await page.waitForSelector('[data-testid="beda-spa-floor"]', { timeout: 60_000 });
    }
    await page.waitForSelector('[data-testid="beda-joystick"]', { timeout: 30_000 });
    await page.waitForTimeout(400);
    await nudgeJoystick(page);
    const file = join(outDir, `${shot.name}.png`);
    await page.screenshot({ path: file, fullPage: false });
    paths.push(file);
    await page.mouse.up();
    await page.close();
  }
  await browser.close();
  console.log(paths.join("\n"));
} finally {
  server.kill("SIGTERM");
}