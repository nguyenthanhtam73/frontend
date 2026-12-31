import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { centerLuminanceP95, scorePhotoBrightness } from "./photo-brightness";
import { fillCenterGray, fillGray, graySampleToRgba } from "./photo-quality-fixtures";
import { deepSkinFaceGray, faceGray } from "./photo-sharpness.test-helpers";
import { scorePhotoSharpness } from "./photo-sharpness";

const W = 160;
const H = 200;

function centerLuminanceP95BySort(
  rgba: Uint8ClampedArray,
  w: number,
  h: number,
  region: { x: number; y: number; width: number; height: number },
): number | null {
  const values: number[] = [];
  for (let y = region.y; y < region.y + region.height; y++) {
    for (let x = region.x; x < region.x + region.width; x++) {
      const src = (y * w + x) * 4;
      values.push(
        0.299 * (rgba[src] ?? 0) +
          0.587 * (rgba[src + 1] ?? 0) +
          0.114 * (rgba[src + 2] ?? 0),
      );
    }
  }
  if (values.length === 0) return null;
  values.sort((a, b) => a - b);
  const idx = Math.min(values.length - 1, Math.max(0, Math.ceil(0.95 * values.length) - 1));
  return values[idx]!;
}

describe("center luminance p95 histogram", () => {
  const region = { x: 0, y: 0, width: 4, height: 4 };

  it("matches sort-based p95 on varied samples", () => {
    const rgba = graySampleToRgba(faceGray(W, H), W, H);
    const cropW = Math.round(W * 0.8);
    const cropH = Math.round(H * 0.8);
    const crop = {
      x: Math.floor((W - cropW) / 2),
      y: Math.floor((H - cropH) / 2),
      width: cropW,
      height: cropH,
    };
    assert.equal(centerLuminanceP95(rgba, W, H, crop), centerLuminanceP95BySort(rgba, W, H, crop));
    const flat = graySampleToRgba(fillGray(8, 8, 42), 8, 8);
    assert.equal(centerLuminanceP95(flat, 8, 8, region), centerLuminanceP95BySort(flat, 8, 8, region));
    assert.equal(centerLuminanceP95(flat, 8, 8, region), 42);
  });

  it("returns null for an empty region", () => {
    assert.equal(centerLuminanceP95(new Uint8ClampedArray(16), 4, 4, { x: 2, y: 2, width: 0, height: 0 }), null);
  });
});

describe("photo brightness / backlight", () => {
  it("does not flag well-lit light or deep skin tones", () => {
    const lightScore = scorePhotoBrightness(
      graySampleToRgba(faceGray(W, H), W, H),
      W,
      H,
    );
    assert.ok(lightScore);
    assert.equal(lightScore.tooDark, false);
    assert.equal(lightScore.backlit, false);

    const deepScore = scorePhotoBrightness(
      graySampleToRgba(deepSkinFaceGray(W, H), W, H),
      W,
      H,
    );
    assert.ok(deepScore);
    assert.equal(deepScore.tooDark, false, "well-lit deep skin");
  });

  it("flags too dark and backlit on synthetic frames", () => {
    const dark = scorePhotoBrightness(graySampleToRgba(fillGray(W, H, 22), W, H), W, H);
    assert.ok(dark);
    assert.equal(dark.tooDark, true);
    assert.equal(dark.backlit, false);

    const backlit = scorePhotoBrightness(
      graySampleToRgba(fillCenterGray(W, H, 92, 215), W, H),
      W,
      H,
    );
    assert.ok(backlit);
    assert.equal(backlit.backlit, true);
    assert.equal(backlit.tooDark, false);
  });
});

describe("brightness does not false-positive on dim-but-sharp skin", () => {
  it("keeps blur scoring separate from darkness", () => {
    const dimFace = graySampleToRgba(faceGray(W, H, 8, 11), W, H);
    const bright = scorePhotoBrightness(dimFace, W, H);
    const blur = scorePhotoSharpness(dimFace, W, H);
    assert.ok(bright);
    assert.equal(bright.tooDark, false);
    assert.ok(blur);
    assert.equal(blur.blurry, false);
  });
});