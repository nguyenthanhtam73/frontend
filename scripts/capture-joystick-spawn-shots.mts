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
      fetch(`http://127.0.0.1:${port}/dev/sanh?tab=lobby`)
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
  await joy.waitFor({ state: "visible", timeout: 120_000 });
  const box = await joy.boundingBox();
  if (!box) return;
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.mouse.move(cx - 22, cy - 28, { steps: 6 });
  await page.waitForTimeout(280);
}

const port = Number(process.env.CAPTURE_PORT ?? 3212);
const skipServer = process.env.CAPTURE_SKIP_SERVER === "1";

const server = skipServer
  ? null
  : spawn("npm", ["run", "dev", "--", "-p", String(port)], {
      cwd: root,
      stdio: "ignore",
      env: { ...process.env },
    });

const paths: string[] = [];

async function warmDev(port: number) {
  await waitForReady(port);
  await new Promise((r) => setTimeout(r, 3_000));
}

try {
  if (!skipServer) await warmDev(port);
  else await warmDev(port);
  const browser = await playwright.chromium.launch();
  for (const shot of shots) {
    const page = await browser.newPage({ viewport: { width: shot.w, height: shot.h } });
    const qs = new URLSearchParams({
      theme: shot.theme,
      w: String(shot.w),
      h: String(shot.h),
      ...(shot.extra ?? {}),
    });
    await page.goto(`http://127.0.0.1:${port}/dev/${shot.path}?${qs.toString()}`, {
      waitUntil: "domcontentloaded",
      timeout: 120_000,
    });
    const readyAttr = shot.path === "sanh" ? "data-lobby-shot-ready" : "data-phong-shot-ready";
    const readyValue = shot.path === "sanh" ? "lobby" : "spa";
    await page.waitForFunction(
      ({ attr, value }) => document.body.getAttribute(attr) === value,
      { attr: readyAttr, value: readyValue },
      { timeout: 120_000 },
    );
    if (shot.path === "sanh") {
      await page
        .waitForFunction(
          () =>
            document.body.getAttribute("data-beda-ready") === "pixi" ||
            document.querySelector(".beda-lobby[data-engine='dom']"),
          { timeout: 90_000 },
        )
        .catch(() => undefined);
      const locate = page.locator(".beda-zoom .beda-locate, [data-testid='beda-recenter']");
      if (await locate.count()) await locate.first().click({ timeout: 5000 }).catch(() => undefined);
      await page.waitForTimeout(900);
    } else {
      await page.waitForSelector('[data-testid="beda-spa-floor"]', { state: "attached", timeout: 120_000 });
      await page.waitForTimeout(700);
    }
    await page.waitForSelector('[data-testid="beda-joystick"]', { state: "visible", timeout: 120_000 });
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
  server?.kill("SIGTERM");
}