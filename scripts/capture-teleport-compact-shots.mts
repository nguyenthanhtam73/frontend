import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";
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

type ShotKind = "sanh" | "phong";

const shots: (Shot & { kind: ShotKind })[] = [
  { kind: "sanh", file: "sanh-teleport-compact-390-light.png", w: 390, h: 844, theme: "light" },
  { kind: "sanh", file: "sanh-teleport-compact-820-dark.png", w: 820, h: 1180, theme: "dark" },
  { kind: "phong", file: "phong-chung-tea-table-820-dark.png", w: 820, h: 1180, theme: "dark" },
  { kind: "phong", file: "phong-chung-buttons-390-light.png", w: 390, h: 844, theme: "light" },
];

const port = Number(process.env.CAPTURE_PORT ?? 3216);

function waitHttp(): Promise<void> {
  return new Promise((resolve, reject) => {
    const start = Date.now();
    const tick = () => {
      fetch(`http://127.0.0.1:${port}/vi/dev/sanh?tab=lobby`)
        .then((res) => {
          if (res.ok) resolve();
          else if (Date.now() - start > 120_000) reject(new Error("dev server timeout"));
          else setTimeout(tick, 400);
        })
        .catch(() => {
          if (Date.now() - start > 120_000) reject(new Error("dev server timeout"));
          else setTimeout(tick, 400);
        });
    };
    tick();
  });
}

async function waitMidSpawn(page: playwright.Page, attempts = 4): Promise<boolean> {
  for (let i = 0; i < attempts; i++) {
    if (i > 0) {
      await page.reload({ waitUntil: "domcontentloaded", timeout: 120_000 });
    }
    await page
      .waitForFunction(
        () =>
          document.body.getAttribute("data-beda-ready") === "pixi" ||
          document.querySelector(".beda-lobby[data-engine='dom']"),
        { timeout: 90_000 },
      )
      .catch(() => undefined);
    const locate = page.locator(".beda-zoom .beda-locate, [data-testid='beda-recenter']");
    if (await locate.count()) await locate.first().click({ timeout: 4000 }).catch(() => undefined);
    const ok = await page.evaluate(async () => {
      const deadline = performance.now() + 18_000;
      while (performance.now() < deadline) {
        const ms = Number(document.body.dataset.bedaSpawnBurstMs);
        if (ms >= 380 && ms <= 720) return true;
        await new Promise((r) => requestAnimationFrame(r));
      }
      return false;
    });
    if (ok) return true;
  }
  return false;
}

const server = spawn("npm", ["run", "dev", "--", "-p", String(port)], {
  cwd: root,
  stdio: "ignore",
  env: { ...process.env },
});

async function main() {
  await waitHttp();
  await new Promise((r) => setTimeout(r, 3500));
  const browser = await playwright.chromium.launch();
  const saved: string[] = [];
  try {
    for (const shot of shots) {
      const page = await browser.newPage({ viewport: { width: shot.w, height: shot.h } });
      const errors: string[] = [];
      page.on("pageerror", (err) => errors.push(err.stack ?? err.message));
      const qs = new URLSearchParams({
        w: String(shot.w),
        h: String(shot.h),
        ...(shot.theme === "dark" ? { theme: "dark" } : {}),
      });
      if (shot.kind === "sanh") {
        qs.set("tab", "lobby");
        await page.goto(`http://127.0.0.1:${port}/vi/dev/sanh?${qs.toString()}`, {
          waitUntil: "domcontentloaded",
          timeout: 120_000,
        });
        if (shot.theme === "dark") {
          await page.evaluate(() => {
            document.documentElement.classList.add("dark");
            document.documentElement.style.colorScheme = "dark";
          });
        }
        await page.waitForSelector('[data-testid="beda-lobby"], .beda-lobby', { timeout: 120_000 });
        await page
          .waitForFunction(() => document.body.getAttribute("data-lobby-shot-ready") != null, { timeout: 120_000 })
          .catch(() => undefined);
        const mid = await waitMidSpawn(page);
        if (!mid) console.warn(`warn: mid-spawn window missed for ${shot.file}, capturing anyway`);
      } else {
        qs.set("scene", "s3");
        if (shot.file.includes("tea-table")) qs.set("open", "1");
        await page.goto(`http://127.0.0.1:${port}/vi/dev/cay-chung?${qs.toString()}`, {
          waitUntil: "domcontentloaded",
          timeout: 120_000,
        });
        if (shot.theme === "dark") {
          await page.evaluate(() => {
            document.documentElement.classList.add("dark");
            document.documentElement.style.colorScheme = "dark";
          });
        }
        await page.waitForSelector('[data-testid="beda-tree-open"]', { timeout: 120_000 });
        if (shot.file.includes("tea-table")) {
          await page.waitForSelector('[data-testid="beda-tree-sheet"]', { timeout: 60_000 });
        } else {
          await page.waitForSelector('[data-testid="beda-room-bar"]', { timeout: 60_000 });
        }
        if (errors.length) console.warn(shot.file, "page errors:", errors.join("\n"));
      }
      const out = join(outDir, shot.file);
      await page.screenshot({ path: out, fullPage: false });
      saved.push(out);
      await page.close();
    }
  } finally {
    await browser.close();
    server.kill("SIGTERM");
  }
  console.log(saved.join("\n"));
}

main().catch((err) => {
  server.kill("SIGTERM");
  console.error(err);
  process.exit(1);
});