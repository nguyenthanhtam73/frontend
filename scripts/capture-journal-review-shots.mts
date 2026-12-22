import { mkdirSync } from "node:fs";
import { join } from "node:path";
import playwright from "playwright";

const outDir = "/opt/cursor/artifacts/panel2-journal-fe";
mkdirSync(outDir, { recursive: true });
const port = Number(process.env.PHONG_DEV_PORT ?? "3199");

const browser = await playwright.chromium.launch();

const ipad = await browser.newPage({ viewport: { width: 820, height: 1180 } });
await ipad.emulateMedia({ colorScheme: "light" });
await ipad.goto(
  `http://127.0.0.1:${port}/vi/dev/phong?journal=form&w=820&h=1180&theme=light&bubble=1`,
  { waitUntil: "networkidle" },
);
await ipad.waitForSelector('[data-testid="beda-journal-prop"]', { timeout: 60_000 });
await ipad.waitForSelector(".beda-bubble", { timeout: 10_000 });
const coverRatio = await ipad.evaluate(() => {
  const journal = document.querySelector('[data-testid="beda-journal-prop"]');
  const bubble = document.querySelector(".beda-bubble");
  if (!journal || !bubble) return -1;
  const j = journal.getBoundingClientRect();
  const b = bubble.getBoundingClientRect();
  const overlapW = Math.max(0, Math.min(j.right, b.right) - Math.max(j.left, b.left));
  const overlapH = Math.max(0, Math.min(j.bottom, b.bottom) - Math.max(j.top, b.top));
  const overlapArea = overlapW * overlapH;
  const journalArea = j.width * j.height;
  return journalArea > 0 ? overlapArea / journalArea : 1;
});
if (coverRatio < 0) throw new Error("room-ipad-light: missing journal or bubble");
if (coverRatio > 0.15) {
  throw new Error(`room-ipad-light: bubble covers ${(coverRatio * 100).toFixed(0)}% of journal`);
}
await ipad.screenshot({ path: join(outDir, "room-ipad-light.png") });
await ipad.close();

const formDark = await browser.newPage({ viewport: { width: 360, height: 800 } });
await formDark.emulateMedia({ colorScheme: "dark" });
await formDark.goto(
  `http://127.0.0.1:${port}/vi/dev/phong?journal=form&journalOpen=1&theme=dark&w=360&h=800`,
  { waitUntil: "networkidle" },
);
await formDark.waitForSelector('[data-testid="beda-journal-form"]', { timeout: 60_000 });
await formDark.waitForFunction(() => document.documentElement.classList.contains("dark"));
const body = formDark.locator(".beda-journal-sheet-body");
await body.evaluate((el) => {
  el.scrollTop = el.scrollHeight;
});
const closeLum = await formDark.evaluate(() => {
  const label = document.querySelector(".beda-journal-label");
  const close = document.querySelector('[data-testid="beda-journal-close"]');
  if (!label || !close) return -1;
  const closeBg = getComputedStyle(close).backgroundColor;
  const m = closeBg.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
  if (!m) return -1;
  return (Number(m[1]) + Number(m[2]) + Number(m[3])) / 3;
});
if (closeLum < 0) throw new Error("journal-form-360-dark-scrolled: missing label or close");
if (closeLum > 80) throw new Error("journal-form-360-dark-scrolled: close button not dark");
await formDark.screenshot({ path: join(outDir, "journal-form-360-dark-scrolled.png") });
await formDark.close();

await browser.close();
console.log("saved room-ipad-light.png");
console.log("saved journal-form-360-dark-scrolled.png");