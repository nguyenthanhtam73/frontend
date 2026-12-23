import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";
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
      });
    }
  }
}

function waitForReady(port: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const start = Date.now();
    const tick = () => {
      fetch(`http://127.0.0.1:${port}/vi/dev/cay-chung?solo=1`, { redirect: "follow" })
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

const port = 3212;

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
    const qs = new URLSearchParams(shot.qs);
    await page.goto(`http://127.0.0.1:${port}/vi/dev/cay-chung?${qs.toString()}`, {
      waitUntil: "networkidle",
    });
    await page.waitForSelector('[data-testid="beda-spa"]', { timeout: 45_000 });
    if (shot.theme === "dark") {
      await page.waitForFunction(() => document.documentElement.classList.contains("dark"), null, {
        timeout: 10_000,
      });
    }
    if (shot.walk) {
      const floor = page.locator('[data-testid="beda-spa-floor"]');
      const box = await floor.boundingBox();
      if (box) {
        await page.mouse.click(box.x + box.width * 0.72, box.y + box.height * 0.88);
        await page.waitForTimeout(450);
      }
    }
    if (shot.qs.open === "1") {
      await page.waitForSelector('[data-testid="beda-tree-card"]', { timeout: 15_000 });
    }
    await page.waitForTimeout(shot.walk ? 200 : 400);
    await page.screenshot({ path: join(outDir, `${shot.name}.png`), fullPage: false });
    await page.close();
  }
  await browser.close();
  console.log(`Saved ${shots.length} screenshots to ${outDir}`);
} finally {
  server.kill("SIGTERM");
}