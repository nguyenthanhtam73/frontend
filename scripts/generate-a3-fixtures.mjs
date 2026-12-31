/**
 * Deterministic JPEG fixtures for A3 photo quality (synthetic scenes, not real photos).
 * Run: node scripts/generate-a3-fixtures.mjs
 * Then: npx tsx scripts/verify-a3-fixtures.ts
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { chromium } from "@playwright/test";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(__dirname, "../test/fixtures/a3-photo-quality");
const W = 480;
const H = 640;

async function jpegFromScene(page, sceneId) {
  const bytes = await page.evaluate(
    async ({ w, h, scene }) => {
      function faceOval(ctx, fill, cx = 0.5, cy = 0.42, rx = 0.22, ry = 0.28) {
        ctx.fillStyle = fill;
        ctx.beginPath();
        ctx.ellipse(w * cx, h * cy, w * rx, h * ry, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      const ctx = c.getContext("2d");
      if (!ctx) return null;
      function mulberry(seed) {
        let s = seed % 2147483647;
        if (s <= 0) s += 2147483646;
        return () => {
          s = (s * 16807) % 2147483647;
          return (s & 0xffff) / 0xffff;
        };
      }
      function faceGrayPixels(ww, hh, amp, seed, deep) {
        const rand = mulberry(seed);
        const img = ctx.createImageData(ww, hh);
        for (let y = 0; y < hh; y++) {
          for (let x = 0; x < ww; x++) {
            const nx = x / ww;
            const ny = y / hh;
            let v = 188 + 18 * Math.sin(ny * Math.PI) - 12 * nx;
            if (ny < 0.18) v = 32;
            if (
              ny > 0.3 &&
              ny < 0.345 &&
              ((nx > 0.22 && nx < 0.42) || (nx > 0.58 && nx < 0.78))
            ) {
              v = 40;
            }
            const paintEye = (cx) => {
              const dx = (nx - cx) * ww;
              const dy = (ny - 0.42) * hh;
              const d2 = dx * dx + dy * dy;
              if (d2 < (ww * 0.045) ** 2) v = 245;
              if (d2 < (ww * 0.025) ** 2) v = 25;
            };
            paintEye(0.33);
            paintEye(0.67);
            if (nx > 0.46 && nx < 0.54 && ny > 0.46 && ny < 0.62) v -= 28;
            if (ny > 0.7 && ny < 0.76 && nx > 0.38 && nx < 0.62) v = 110;
            if (nx < 0.06 || nx > 0.94) v = 210;
            v += (rand() - 0.5) * amp;
            if (deep) v *= 0.52;
            v = Math.max(0, Math.min(255, v));
            const o = (y * ww + x) * 4;
            img.data[o] = v;
            img.data[o + 1] = v;
            img.data[o + 2] = v;
            img.data[o + 3] = 255;
          }
        }
        return img;
      }
      if (scene === "good") {
        ctx.putImageData(faceGrayPixels(w, h, 16, 7, false), 0, 0);
      } else if (scene === "deep") {
        ctx.putImageData(faceGrayPixels(w, h, 12, 19, true), 0, 0);
      } else if (scene === "dark") {
        ctx.fillStyle = "#0a0908";
        ctx.fillRect(0, 0, w, h);
      } else if (scene === "backlit") {
        ctx.fillStyle = "#f2f6ff";
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = "#2e2824";
        ctx.fillRect(w * 0.22, h * 0.18, w * 0.56, h * 0.5);
      } else if (scene === "blur") {
        const off = document.createElement("canvas");
        off.width = w;
        off.height = h;
        const o = off.getContext("2d");
        o.fillStyle = "#b8b0a8";
        o.fillRect(0, 0, w, h);
        o.fillStyle = "#dcc8b8";
        o.beginPath();
        o.ellipse(w * 0.5, h * 0.42, w * 0.22, h * 0.28, 0, 0, Math.PI * 2);
        o.fill();
        ctx.filter = "blur(14px)";
        ctx.drawImage(off, 0, 0);
      }
      const blob = await new Promise((resolve) => c.toBlob(resolve, "image/jpeg", 0.92));
      if (!blob) return null;
      return [...new Uint8Array(await blob.arrayBuffer())];
    },
    { w: W, h: H, scene: sceneId },
  );
  if (!bytes?.length) throw new Error(`encode failed: ${sceneId}`);
  return Buffer.from(bytes);
}

const files = [
  ["good-light.jpg", "good"],
  ["deep-skin-ok.jpg", "deep"],
  ["dark.jpg", "dark"],
  ["backlit.jpg", "backlit"],
  ["blur.jpg", "blur"],
];

fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage();

for (const [name, scene] of files) {
  const buf = await jpegFromScene(page, scene);
  fs.writeFileSync(path.join(OUT, name), buf);
  console.log("wrote", name, buf.length);
}

await browser.close();
console.log("fixtures in", OUT);