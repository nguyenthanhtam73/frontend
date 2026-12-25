import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { GAIT_FIGURE_PX, createGait, stepGait, strideScale, type GaitStep } from "./gait";
import { ARM_DEG, BOB_PX, STEP_PX } from "./stride";

function walk(frames: number, pxPerFrame: number, width = GAIT_FIGURE_PX, face: -1 | 1 = 1) {
  const gait = createGait();
  const drawn: GaitStep[] = [];
  for (let i = 0; i <= frames; i += 1) {
    drawn.push(stepGait(gait, { x: i * pxPerFrame, y: 300, dt: 1 / 60, figureWidth: width, face, reduced: false }));
  }
  return { gait, drawn, x: frames * pxPerFrame };
}

describe("stride from position", () => {
  it("alternates the feet and arms without ever tilting the body", () => {
    const { drawn } = walk(120, 1.5);
    const moving = drawn.slice(5);
    assert.ok(moving.every((frame) => frame.stepping));
    assert.ok(moving.some((frame) => frame.la > 5) && moving.some((frame) => frame.la < -5));
    assert.ok(moving.some((frame) => frame.arm > ARM_DEG - 1) && moving.some((frame) => frame.arm < 1 - ARM_DEG));
    assert.ok(moving.some((frame) => frame.planted === "l") && moving.some((frame) => frame.planted === "r"));
    for (const frame of moving) {
      assert.ok(frame.bob <= 0 && frame.bob >= -BOB_PX - 1e-9);
      assert.ok(Math.abs(frame.sx - 1) < 0.02 && Math.abs(frame.sy - 1) < 0.03);
      assert.equal("rotate" in frame || "tilt" in frame || "sway" in frame, false);
    }
  });

  it("takes one footfall per stride of ground covered, scaled to the figure", () => {
    for (const width of [GAIT_FIGURE_PX, 150, 110]) {
      const { gait, x } = walk(90, 1.5, width);
      // The first frame only records where she stands.
      const footfalls = gait.phase / Math.PI;
      assert.ok(Math.abs(footfalls - x / (STEP_PX * strideScale(width))) < 1e-6, `${width}: ${footfalls}`);
    }
    assert.equal(strideScale(40), 0.75);
    assert.equal(strideScale(900), 1.25);
  });

  it("brings the feet together when she stops and keeps them there", () => {
    const { gait, x } = walk(60, 1.5);
    let frame = stepGait(gait, { x, y: 300, dt: 1 / 60, figureWidth: GAIT_FIGURE_PX, face: 1, reduced: false });
    assert.equal(frame.stepping, true);
    for (let i = 0; i < 40; i += 1) {
      frame = stepGait(gait, { x, y: 300, dt: 1 / 60, figureWidth: GAIT_FIGURE_PX, face: 1, reduced: false });
    }
    assert.equal(frame.stepping, false);
    assert.deepEqual([frame.bob, frame.la, frame.ra, frame.arm], [0, 0, 0, 0]);
    assert.deepEqual([frame.sx, frame.sy, frame.shadow], [1, 1, 1]);
  });

  it("does not step when a figure is moved across the room in one frame", () => {
    const { gait, x } = walk(30, 0);
    const before = gait.phase;
    const frame = stepGait(gait, { x: x + 400, y: 300, dt: 1 / 60, figureWidth: 180, face: 1, reduced: false });
    assert.equal(gait.phase, before);
    assert.equal(frame.stepping, false);
  });

  it("keeps the body level when motion is reduced", () => {
    const gait = createGait();
    for (let i = 0; i < 30; i += 1) {
      const frame = stepGait(gait, { x: i * 1.5, y: 0, dt: 1 / 60, figureWidth: 180, face: -1, reduced: true });
      assert.deepEqual([frame.bob, frame.arm, frame.sx, frame.sy], [0, 0, 1, 1]);
    }
  });
});
