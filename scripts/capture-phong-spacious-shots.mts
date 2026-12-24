import { mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawn, type ChildProcess } from "node:child_process";
import playwright from "playwright";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = "/opt/cursor/artifacts";
mkdirSync(outDir, { recursive: true });

type Shot = {
  file: string;
  w: number;
  h: number;
  theme: "light" | "dark";
};

const shots: Shot[] = [
  { file: "phong-spacious-820-light.png", w: 820, h: 1180, theme: "light" },
  { file: "phong-spacious-820-dark.png", w: 820, h: 1180, theme: "dark" },
  { file: "phong-spacious-390-light.png", w: 390, h: 844, theme: "light" },
];

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function waitForDevRoute(port: number): Promise<void> {
  const url = `http://127.0.0.1:${port}/dev/cay-chung?solo=1&actors=1`;
  const deadline = Date.now() + 300_000;
  while (Date.now() < deadline) {
    try {
      const warm = await fetch(url, { redirect: "follow", signal: AbortSignal.timeout(120_000) });
      const html = await warm.text();
      if (warm.ok && !html.includes("Internal Server Error") && html.length > 200) return;
    } catch {
      /* retry */
    }
    await sleep(2_000);
  }
  throw new Error(`Dev route not ready on port ${port}`);
}

function startDevServer(port: number): ChildProcess {
  return spawn("npm", ["run", "dev", "--", "-p", String(port)], {
    cwd: root,
    stdio: "ignore",
    env: { ...process.env, NODE_ENV: "development" },
  });
}

const port = Number(process.env.SPA_CAPTURE_PORT) || 3231;
const ownServer = process.env.SPA_CAPTURE_NO_SERVER !== "1";
const server = ownServer ? startDevServer(port) : null;

try {
  await waitForDevRoute(port);
  const browser = await playwright.chromium.launch();

  for (const shot of shots) {
    const context = await browser.newContext({
      serviceWorkers: "block",
      locale: "vi-VN",
      viewport: { width: shot.w, height: shot.h },
      colorScheme: shot.theme,
    });
    await context.addInitScript(() => {
      Object.defineProperty(navigator, "onLine", { get: () => true, configurable: true });
    });
    const page = await context.newPage();
    const qs = new URLSearchParams({
      solo: "1",
      w: String(shot.w),
      h: String(shot.h),
      theme: shot.theme,
      actors: "1",
    });
    await page.goto(`http://127.0.0.1:${port}/dev/cay-chung?${qs.toString()}`, {
      waitUntil: "load",
      timeout: 120_000,
    });
    await page.waitForSelector('[data-testid="beda-spa"]', { state: "visible", timeout: 90_000 });
    await page.waitForSelector('[data-testid="beda-nav-care"]', { state: "visible", timeout: 30_000 });
    await page.addStyleTag({
      content: `header, footer, [data-site-header], [data-site-footer] { display: none !important; }
        [role="status"][aria-live="polite"] { display: none !important; }`,
    });
    await page.waitForTimeout(2_500);
    await page.waitForSelector('[data-spa-you][data-actor-ready="1"]', { timeout: 60_000 }).catch(() => undefined);

    const layout = await page.evaluate(() => {
      const view = document.querySelector(".beda-spa-view");
      const bar = document.querySelector(".beda-room-bar");
      const barBox = bar?.getBoundingClientRect();
      const nav = document.querySelector(".beda-nav");
      const navTop = nav?.getBoundingClientRect().top ?? window.innerHeight;
      const viewBox = view?.getBoundingClientRect();
      const potEls = document.querySelectorAll(".beda-tree-pot");
      let potTop = Infinity;
      let potBottom = 0;
      potEls.forEach((el) => {
        const r = el.getBoundingClientRect();
        potTop = Math.min(potTop, r.top);
        potBottom = Math.max(potBottom, r.bottom);
      });
      const pillBox = bar?.getBoundingClientRect();
      const zoom = Number.parseFloat(getComputedStyle(document.querySelector(".beda-spa")!).getPropertyValue("--beda-zoom")) || 0;
      const viewTop = viewBox?.top ?? 0;
      const viewBottom = viewBox?.bottom ?? 0;
      return {
        viewTop,
        viewBottom,
        viewBoxH: viewBox?.height ?? 0,
        barTop: barBox?.top ?? 0,
        pillBottom: pillBox?.bottom ?? 0,
        navTop,
        potTop,
        potBottom,
        zoom,
        potsAboveBar: potBottom > 0 && barBox != null && potBottom < barBox.top - 2,
        pillsAboveNav: pillBox != null && pillBox.bottom < navTop + 1,
        zoomedOut: zoom > 0.4 && zoom < 0.99,
        topGutter: viewTop >= -2,
      };
    });

    if (!layout.zoomedOut || !layout.potsAboveBar || !layout.pillsAboveNav || !layout.topGutter) {
      throw new Error(`Layout check failed for ${shot.file}: ${JSON.stringify(layout)}`);
    }

    const outPath = join(outDir, shot.file);
    await page.screenshot({ path: outPath, fullPage: false });
    const nbytes = readFileSync(outPath).length;
    if (nbytes < 8_000) throw new Error(`Screenshot too small: ${shot.file}`);
    await context.close();
    console.log(`OK ${shot.file}`, layout);
  }

  await browser.close();
} finally {
  server?.kill("SIGTERM");
}