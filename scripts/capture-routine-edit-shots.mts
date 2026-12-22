import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";
import playwright from "playwright";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = "/opt/cursor/artifacts/panel1b-routine-edit-fe";
mkdirSync(outDir, { recursive: true });

const viewShots: { name: string; w: number; h: number; theme: "light" | "dark" }[] = [
  { name: "view-360-dark", w: 360, h: 800, theme: "dark" },
  { name: "view-ipad-dark", w: 820, h: 1180, theme: "dark" },
];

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
    await page.emulateMedia({ colorScheme: shot.theme });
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
    await page.waitForSelector('[data-testid="beda-routine-edit-new-input"]', { timeout: 10_000 });
    await page.waitForSelector('[data-testid="beda-routine-edit-quick"]', { timeout: 10_000 });
    if (shot.theme === "dark") {
      await page.waitForFunction(
        () => document.documentElement.classList.contains("dark"),
        { timeout: 10_000 },
      );
    } else {
      await page.waitForFunction(
        () => !document.documentElement.classList.contains("dark"),
        { timeout: 10_000 },
      );
    }
    const sheetTheme = await page.evaluate(() => {
      const sheet = document.querySelector('[data-testid="beda-routine-sheet"]');
      if (!sheet) return { ok: false as const, reason: "missing sheet" };
      const bg = getComputedStyle(sheet).backgroundColor;
      const m = bg.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
      if (!m) return { ok: false as const, reason: `unparsed bg ${bg}` };
      const r = Number(m[1]);
      const g = Number(m[2]);
      const b = Number(m[3]);
      const lum = (r + g + b) / 3;
      return { ok: true as const, lum, bg };
    });
    if (!sheetTheme.ok) throw new Error(`${shot.name}: ${sheetTheme.reason}`);
    if (shot.theme === "dark" && sheetTheme.lum > 120) {
      throw new Error(`${shot.name}: expected dark sheet, got ${sheetTheme.bg} (lum ${sheetTheme.lum})`);
    }
    if (shot.theme === "light" && sheetTheme.lum < 200) {
      throw new Error(`${shot.name}: expected light sheet, got ${sheetTheme.bg} (lum ${sheetTheme.lum})`);
    }
    const visibility = await page.evaluate(() => {
      const vh = window.innerHeight;
      const addEl = document.querySelector('[data-testid="beda-routine-edit-new-input"]');
      const quickEl = document.querySelector('[data-testid="beda-routine-edit-quick"]');
      const saveEl = document.querySelector('[data-testid="beda-routine-edit-save"]');
      const cancelEl = document.querySelector('[data-testid="beda-routine-edit-cancel"]');
      const r0 = addEl ? addEl.getBoundingClientRect() : { top: -1, bottom: -1, width: 0 };
      const r1 = quickEl ? quickEl.getBoundingClientRect() : { top: -1, bottom: -1, width: 0 };
      const r2 = saveEl ? saveEl.getBoundingClientRect() : { top: -1, bottom: -1, width: 0 };
      const r3 = cancelEl ? cancelEl.getBoundingClientRect() : { top: -1, bottom: -1, width: 0 };
      return {
        addInput: r0.top >= 0 && r0.bottom <= vh + 1 && r0.width > 0,
        quick: r1.top >= 0 && r1.bottom <= vh + 1 && r1.width > 0,
        save: r2.top >= 0 && r2.bottom <= vh + 1 && r2.width > 0,
        cancel: r3.top >= 0 && r3.bottom <= vh + 1 && r3.width > 0,
      };
    });
    if (!visibility.addInput || !visibility.quick || !visibility.save || !visibility.cancel) {
      throw new Error(`${shot.name}: footer/add not visible: ${JSON.stringify(visibility)}`);
    }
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
  for (const shot of viewShots) {
    const page = await browser.newPage({ viewport: { width: shot.w, height: shot.h } });
    await page.emulateMedia({ colorScheme: shot.theme });
    const qs = new URLSearchParams({
      routine: "filled",
      open: "1",
      theme: shot.theme,
      w: String(shot.w),
      h: String(shot.h),
    });
    await page.goto(`http://127.0.0.1:${port}/vi/dev/phong?${qs.toString()}`, {
      waitUntil: "networkidle",
    });
    await page.waitForSelector('[data-testid="beda-routine-step"]', { timeout: 30_000 });
    await page.waitForFunction(
      () => document.documentElement.classList.contains("dark"),
      { timeout: 10_000 },
    );
    const stepCard = await page.evaluate(() => {
      const step = document.querySelector(".beda-routine-overlay .beda-step");
      if (!step) return { ok: false, reason: "missing .beda-step" };
      const bg = getComputedStyle(step).backgroundColor;
      const m = bg.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
      if (!m) return { ok: false, reason: `unparsed step bg ${bg}` };
      const lum = (Number(m[1]) + Number(m[2]) + Number(m[3])) / 3;
      const title = document.querySelector(".beda-routine-step-title");
      const titleColor = title ? getComputedStyle(title).color : "";
      return { ok: lum < 100, lum, bg, titleColor };
    });
    if (!stepCard.ok) {
      throw new Error(`${shot.name}: step card not dark enough: ${JSON.stringify(stepCard)}`);
    }
    const overflow = await page.evaluate(() => {
      const el = document.querySelector(".beda-game");
      const target = el ?? document.documentElement;
      return { scrollWidth: target.scrollWidth, clientWidth: target.clientWidth };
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
  console.log(`Saved ${shots.length + viewShots.length} screenshots to ${outDir}`);
} finally {
  server.kill("SIGTERM");
}