import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { scorePhotoBrightness } from "./photo-brightness";
import { fillCenterGray, fillGray, graySampleToRgba } from "./photo-quality-fixtures";
import { deepSkinFaceGray, faceGray } from "./photo-sharpness.test-helpers";
import { scorePhotoSharpness } from "./photo-sharpness";

const W = 160;
const H = 200;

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