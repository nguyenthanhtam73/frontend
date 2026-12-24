import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { dirname } from "node:path";
import { spawn } from "node:child_process";
import playwright from "playwright";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = "/opt/cursor/artifacts";
mkdirSync(outDir, { recursive: true });

type Shot = {
  file: string;
  path: string;
  w: number;
  h: number;
  theme: "light" | "dark";
  ready?: string;
};

const shots: Shot[] = [
  { file: "joystick-sanh-390-light.png", path: "/vi/dev/sanh?tab=lobby&w=390&h=844", w: 390, h: 844, theme: "light", ready: "data-lobby-shot-ready" },
  { file: "joystick-sanh-820-dark.png", path: "/vi/dev/sanh?tab=lobby&w=820&h=1180&theme=dark", w: 820, h: 1180, theme: "dark", ready: "data-lobby-shot-ready" },
  { file: "joystick-friend-card-390-light.png", path: "/vi/dev/sanh?tab=lobby&friend=keo-deo&w=390&h=844", w: 390, h: 844, theme: "light", ready: "data-lobby-shot-ready" },
  { file: "joystick-phong-820-light.png", path: "/vi/dev/phong?spa=1&w=820&h=1180", w: 820, h: 1180, theme: "light", ready: "data-phong-shot-ready" },
  { file: "gate-wait-390-light.png", path: "/vi/dev/gate-wait?theme=light", w: 390, h: 844, theme: "light", ready: "data-gate-wait-shot-ready" },
  { file: "gate-wait-820-dark.png", path: "/vi/dev/gate-wait?theme=dark", w: 820, h: 1180, theme: "dark", ready: "data-gate-wait-shot-ready" },
  { file: "admin-reset-phong-390-light.png", path: "/vi/dev/phong?admin=1&w=390&h=844", w: 390, h: 844, theme: "light", ready: "data-phong-shot-ready" },
];

const port = Number(process.env.CAPTURE_PORT ?? 3214);

function waitHttp(path: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const start = Date.now();
    const tick = () => {
      fetch(`http://127.0.0.1:${port}${path}`)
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

const server = spawn("npm", ["run", "dev", "--", "-p", String(port)], {
  cwd: root,
  stdio: "ignore",
  env: { ...process.env },
});

async function main() {
  await waitHttp("/vi/dev/sanh");
  await new Promise((r) => setTimeout(r, 4000));
  const browser = await playwright.chromium.launch();
  const saved: string[] = [];
  try {
    for (const shot of shots) {
      const page = await browser.newPage({ viewport: { width: shot.w, height: shot.h } });
      await page.goto(`http://127.0.0.1:${port}${shot.path}`, { waitUntil: "networkidle", timeout: 120_000 });
      if (shot.theme === "dark") {
        await page.evaluate(() => {
          document.documentElement.classList.add("dark");
          document.documentElement.style.colorScheme = "dark";
        });
      }
      if (shot.ready) {
        await page.waitForFunction(
          (attr) => document.body.getAttribute(attr) != null,
          shot.ready,
          { timeout: 120_000 },
        );
      }
      await page.waitForTimeout(600);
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