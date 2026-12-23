import { createHash } from "node:crypto";
import { mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawn, type ChildProcess } from "node:child_process";
import playwright from "playwright";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = "/opt/cursor/artifacts/spa-room-fixes";
mkdirSync(outDir, { recursive: true });

type Shot = {
  name: string;
  w: number;
  h: number;
  theme: "light" | "dark";
  qs: Record<string, string>;
  walk?: boolean;
  tree?: boolean;
};

const shots: Shot[] = [];
for (const theme of ["light", "dark"] as const) {
  for (const [label, w, h] of [
    ["ipad", 820, 1180],
    ["phone", 390, 844],
  ] as const) {
    for (const mode of ["still", "walk", "tree"] as const) {
      shots.push({
        name: `${label}-${w}x${h}-${theme}-${mode}`,
        w,
        h,
        theme,
        qs: {
          solo: "1",
          w: String(w),
          h: String(h),
          theme,
          actors: "1",
          ...(mode === "tree" ? { open: "1" } : {}),
        },
        walk: mode === "walk",
        tree: mode === "tree",
      });
    }
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function waitForDevRoute(port: number): Promise<void> {
  const url = `http://127.0.0.1:${port}/vi/dev/cay-chung?solo=1&actors=1`;
  const deadline = Date.now() + 300_000;
  while (Date.now() < deadline) {
    try {
      const head = await fetch(url, { method: "HEAD", redirect: "manual", signal: AbortSignal.timeout(8_000) });
      if (head.status === 307 || head.ok) {
        const warm = await fetch(url, { redirect: "follow", signal: AbortSignal.timeout(120_000) });
        const html = await warm.text();
        if (warm.ok && html.includes('data-testid="beda-spa"')) return;
      }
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

async function assertRoomRendered(page: playwright.Page, shot: Shot): Promise<void> {
  await page.waitForSelector('[data-testid="beda-spa"]', { state: "visible", timeout: 90_000 });
  await page.waitForSelector('[data-testid="beda-nav-care"]', { state: "visible", timeout: 30_000 });

  await page.addStyleTag({
    content: `header, footer, [data-site-header], [data-site-footer] { display: none !important; }
      [role="status"][aria-live="polite"] { display: none !important; }`,
  });

  await page.waitForFunction(
    () => {
      const spa = document.querySelector('[data-testid="beda-spa"]');
      if (!spa) return false;
      const bg = getComputedStyle(spa).backgroundColor;
      const okBg = bg === "rgb(246, 213, 230)" || bg === "rgb(20, 16, 24)";
      const nav = document.querySelector(".beda-nav");
      const navFlex = nav != null && getComputedStyle(nav).display === "flex";
      const game = document.querySelector(".beda-game.is-spa");
      const gameW = game ? parseFloat(getComputedStyle(game).width) : 0;
      const spaRect = (spa as HTMLElement).getBoundingClientRect();
      return okBg && navFlex && gameW > 200 && spaRect.height > 300 && spaRect.width > 200;
    },
    null,
    { timeout: 60_000 },
  );

    await page.waitForSelector('[data-spa-you][data-actor-ready="1"]', { timeout: 60_000 }).catch(() => undefined);
    await page
      .waitForFunction(() => {
        const pot = document.querySelector<HTMLImageElement>(".beda-tree-pot");
        return Boolean(pot && pot.naturalWidth > 1);
      })
      .catch(() => undefined);

  if (shot.theme === "dark") {
    await page.waitForFunction(() => document.documentElement.classList.contains("dark"), null, {
      timeout: 15_000,
    });
  }

  if (shot.tree) {
    await page.waitForSelector('[data-testid="beda-tree-sheet"]', { state: "visible", timeout: 45_000 });
    await page.waitForSelector('[data-testid="beda-tree-card"]', { state: "visible", timeout: 30_000 });
  }

  if (shot.walk) {
    const view = page.locator(".beda-spa-view");
    await view.waitFor({ state: "visible", timeout: 15_000 });
    const box = await view.boundingBox();
    if (box) {
      await page.mouse.click(box.x + box.width * 0.22, box.y + box.height * 0.78);
    }
    await page.waitForFunction(
      () => document.querySelector('[data-spa-you][data-moving="1"]') != null,
      null,
      { timeout: 8_000 },
    ).catch(() => undefined);
    const sheet = page.locator('[data-testid="beda-room-sheet"]');
    if ((await sheet.count()) > 0 && (await sheet.isVisible())) {
      await page.locator('[data-testid="beda-room-sheet-close"]').click();
      await page.waitForTimeout(250);
    }
    await page.waitForTimeout(700);
  } else {
    await page.waitForTimeout(shot.tree ? 900 : 2_200);
  }

  const check = await page.evaluate(() => {
    const spa = document.querySelector('[data-testid="beda-spa"]');
    const you = document.querySelector("[data-spa-you]");
    const label = document.querySelector(".beda-spa-label");
    const pill = document.querySelector('[data-testid="beda-tree-status"]');
    const spaVisible = spa != null && (spa as HTMLElement).offsetHeight > 100;
    const art = you?.querySelector(".beda-spa-art") ?? you;
    const artBox = art?.getBoundingClientRect();
    const bar = document.querySelector(".beda-room-bar");
    const barTop = bar?.getBoundingClientRect().top ?? 0;
    const feetBottom = artBox?.bottom ?? 0;
    const feetAboveBar = feetBottom > 0 && barTop > 0 && feetBottom < barTop - 6;
    const pot = document.querySelector<HTMLImageElement>(".beda-tree-pot");
    let pillBesidePot = false;
    if (pot && pill) {
      const box = pot.getBoundingClientRect();
      const nw = pot.naturalWidth || box.width;
      const nh = pot.naturalHeight || box.height;
      const fit = Math.min(box.width / nw, box.height / nh);
      const pw = nw * fit;
      const left = box.left + (box.width - pw) / 2;
      const right = left + pw;
      const pr = pill.getBoundingClientRect();
      const besideLeft = pr.right <= left + 8 && left - pr.right < 48;
      const besideRight = pr.left >= right - 8 && pr.left - right < 48;
      pillBesidePot =
        (besideLeft || besideRight) &&
        Math.abs(pr.top + pr.height / 2 - (box.top + box.height * 0.55)) < 56;
    }
    const tag = label?.querySelector(".beda-tag") ?? label;
    const tagBox = tag?.getBoundingClientRect();
    const hairTop = you ? Number((you as HTMLElement).dataset.spaHairTop) : NaN;
    const tagGap =
      tagBox && Number.isFinite(hairTop)
        ? hairTop - tagBox.bottom
        : null;
    return {
      spaVisible,
      you: you != null,
      label: label != null && (label as HTMLElement).offsetHeight > 8,
      pill: pill != null && (pill as HTMLElement).offsetHeight > 8,
      artH: artBox?.height ?? 0,
      hasTreeSheet: document.querySelector('[data-testid="beda-tree-sheet"]') != null,
      feetAboveBar,
      pillBesidePot,
      tagGap,
    };
  });

  if (!check.spaVisible || !check.you || !check.label || (!shot.tree && !check.pill)) {
    throw new Error(`Capture preflight failed for ${shot.name}: ${JSON.stringify(check)}`);
  }
  if (!shot.tree && (!check.feetAboveBar || !check.pillBesidePot)) {
    throw new Error(`Layout check failed for ${shot.name}: ${JSON.stringify(check)}`);
  }
  if (!shot.tree && !shot.walk && check.tagGap != null && (check.tagGap < 1 || check.tagGap > 14)) {
    throw new Error(`Name tag gap out of range for ${shot.name}: ${JSON.stringify(check)}`);
  }
  if (!shot.tree && check.hasTreeSheet) {
    throw new Error(`${shot.name}: tree sheet visible in non-tree shot`);
  }
  if (shot.tree && !check.hasTreeSheet) {
    throw new Error(`${shot.name}: tree sheet missing`);
  }
}

const port = Number(process.env.SPA_CAPTURE_PORT) || 3230;
const ownServer = process.env.SPA_CAPTURE_NO_SERVER !== "1";
const server = ownServer ? startDevServer(port) : null;

try {
  await waitForDevRoute(port);

  const browser = await playwright.chromium.launch();
  const digests = new Map<string, string>();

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
    const qs = new URLSearchParams(shot.qs);
    await page.goto(`http://127.0.0.1:${port}/vi/dev/cay-chung?${qs.toString()}`, {
      waitUntil: "load",
      timeout: 120_000,
    });
    await page.waitForResponse(
      (res) => res.url().includes("_next/static") && res.status() === 200,
      { timeout: 60_000 },
    ).catch(() => undefined);

    await assertRoomRendered(page, shot);

    const outPath = join(outDir, `${shot.name}.png`);
    await page.screenshot({ path: outPath, fullPage: false });

    const digest = createHash("sha256").update(readFileSync(outPath)).digest("hex");
    for (const [other, hash] of digests) {
      if (hash === digest && !other.startsWith(shot.name.split("-").slice(0, 2).join("-"))) {
        /* same viewport family ok if different theme */
      }
      const sameDeviceTheme = other.replace(/-(still|walk|tree)$/, "") === shot.name.replace(/-(still|walk|tree)$/, "");
      if (hash === digest && sameDeviceTheme && other !== shot.name) {
        throw new Error(`Duplicate screenshot bytes: ${shot.name} matches ${other}`);
      }
    }
    digests.set(shot.name, digest);

    await context.close();
    console.log(`OK ${shot.name}`);
  }

  await browser.close();
  console.log(`Saved ${shots.length} screenshots to ${outDir}`);
} finally {
  server?.kill("SIGTERM");
}