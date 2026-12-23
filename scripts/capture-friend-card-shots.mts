import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";
import playwright from "playwright";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = "/opt/cursor/artifacts";
mkdirSync(outDir, { recursive: true });

type Shot = {
  name: string;
  path: "sanh" | "phong";
  w: number;
  h: number;
  theme: "light" | "dark";
  extra: Record<string, string>;
};

const shots: Shot[] = [
  { name: "friend-card-sanh-820-light", path: "sanh", w: 820, h: 1180, theme: "light", extra: { tab: "lobby", friend: "1" } },
  { name: "friend-card-sanh-820-dark", path: "sanh", w: 820, h: 1180, theme: "dark", extra: { tab: "lobby", friend: "1" } },
  { name: "friend-card-sanh-390-light", path: "sanh", w: 390, h: 844, theme: "light", extra: { tab: "lobby", friend: "1" } },
  { name: "friend-card-sanh-390-dark", path: "sanh", w: 390, h: 844, theme: "dark", extra: { tab: "lobby", friend: "1" } },
  { name: "friend-card-phong-820-light", path: "phong", w: 820, h: 1180, theme: "light", extra: { spa: "1", friend: "1" } },
  { name: "friend-card-phong-820-dark", path: "phong", w: 820, h: 1180, theme: "dark", extra: { spa: "1", friend: "1" } },
  { name: "friend-card-phong-390-light", path: "phong", w: 390, h: 844, theme: "light", extra: { spa: "1", friend: "1" } },
  { name: "friend-card-phong-390-dark", path: "phong", w: 390, h: 844, theme: "dark", extra: { spa: "1", friend: "1" } },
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

const port = 3208;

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
      theme: shot.theme,
      w: String(shot.w),
      h: String(shot.h),
      ...shot.extra,
    });
    await page.goto(`http://127.0.0.1:${port}/vi/dev/${shot.path}?${qs.toString()}`, { waitUntil: "networkidle" });
    await page.waitForSelector('[data-testid="beda-actions"]', { timeout: 30_000 });
    const card = page.locator('[data-testid="beda-actions"]');
    await card.screenshot({ path: join(outDir, `${shot.name}.png`) });
    await page.close();
  }
  await browser.close();
  console.log(`Saved ${shots.length} friend-card screenshots to ${outDir}`);
} finally {
  server.kill("SIGTERM");
}