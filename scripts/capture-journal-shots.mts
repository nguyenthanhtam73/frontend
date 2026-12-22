import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";
import playwright from "playwright";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = "/opt/cursor/artifacts/panel2-journal-fe";
mkdirSync(outDir, { recursive: true });

type Shot = {
  name: string;
  w: number;
  h: number;
  theme: "light" | "dark";
  qs: Record<string, string>;
  waitFor: string;
};

const shots: Shot[] = [
  {
    name: "room-390-light",
    w: 390,
    h: 844,
    theme: "light",
    qs: { theme: "light", w: "390", h: "844" },
    waitFor: '[data-testid="beda-journal-prop"]',
  },
  {
    name: "journal-form-360-light",
    w: 360,
    h: 800,
    theme: "light",
    qs: { journal: "form", journalOpen: "1", theme: "light", w: "360", h: "800" },
    waitFor: '[data-testid="beda-journal-form"]',
  },
  {
    name: "journal-form-360-dark",
    w: 360,
    h: 800,
    theme: "dark",
    qs: { journal: "form", journalOpen: "1", theme: "dark", w: "360", h: "800" },
    waitFor: '[data-testid="beda-journal-form"]',
  },
  {
    name: "journal-done-360-light",
    w: 360,
    h: 800,
    theme: "light",
    qs: { journal: "today", journalOpen: "1", theme: "light", w: "360", h: "800" },
    waitFor: '[data-testid="beda-journal-today"]',
  },
  {
    name: "journal-done-360-dark",
    w: 360,
    h: 800,
    theme: "dark",
    qs: { journal: "today", journalOpen: "1", theme: "dark", w: "360", h: "800" },
    waitFor: '[data-testid="beda-journal-today"]',
  },
  {
    name: "journal-form-ipad-dark",
    w: 820,
    h: 1180,
    theme: "dark",
    qs: { journal: "form", journalOpen: "1", theme: "dark", w: "820", h: "1180" },
    waitFor: '[data-testid="beda-journal-form"]',
  },
  {
    name: "journal-done-ipad-dark",
    w: 820,
    h: 1180,
    theme: "dark",
    qs: { journal: "today", journalOpen: "1", theme: "dark", w: "820", h: "1180" },
    waitFor: '[data-testid="beda-journal-today"]',
  },
];

function waitForReady(port: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const start = Date.now();
    const tick = () => {
      fetch(`http://127.0.0.1:${port}/vi/dev/phong?journal=form&journalOpen=1`, { redirect: "follow" })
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
    await page.emulateMedia({ colorScheme: shot.theme });
    const qs = new URLSearchParams(shot.qs);
    await page.goto(`http://127.0.0.1:${port}/vi/dev/phong?${qs.toString()}`, {
      waitUntil: "networkidle",
    });
    await page.waitForSelector(shot.waitFor, { timeout: 30_000 });
    await page.waitForSelector('[data-testid="beda-game"]', { timeout: 10_000 });
    if (shot.theme === "dark") {
      await page.waitForFunction(
        () => document.documentElement.classList.contains("dark"),
        { timeout: 10_000 },
      );
    }
    const sheetTheme = await page.evaluate(() => {
      const sheet = document.querySelector('[data-testid="beda-journal-sheet"]');
      if (!sheet) return { skip: true as const };
      const bg = getComputedStyle(sheet).backgroundColor;
      const m = bg.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
      if (!m) return { ok: false as const, reason: `unparsed bg ${bg}` };
      const lum = (Number(m[1]) + Number(m[2]) + Number(m[3])) / 3;
      return { ok: true as const, lum, bg };
    });
    if (!sheetTheme.skip && sheetTheme.ok) {
      if (shot.theme === "dark" && sheetTheme.lum > 120) {
        throw new Error(`${shot.name}: expected dark sheet, lum ${sheetTheme.lum}`);
      }
      if (shot.theme === "light" && sheetTheme.lum < 200) {
        throw new Error(`${shot.name}: expected light sheet, lum ${sheetTheme.lum}`);
      }
    }
    const overflow = await page.evaluate(() => {
      const doc = document.documentElement;
      return doc.scrollWidth > doc.clientWidth + 1;
    });
    if (overflow) throw new Error(`${shot.name}: horizontal overflow`);
    await page.screenshot({ path: join(outDir, `${shot.name}.png`), fullPage: false });
    await page.close();
  }
  await browser.close();
} finally {
  server.kill("SIGTERM");
}