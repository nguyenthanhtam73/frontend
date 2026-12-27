import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  LOBBY_BOUNDS,
  LOBBY_FOUNTAIN,
  SPA_BOUNDS,
  SPA_MAT,
  stepSpaWalker,
  SPA_TREE,
  snapOutsideSpaFurniture,
  clampCamera,
  createWalker,
  depthRank,
  pixelSnap,
  secondsFromDeltaTime,
  ellipseContains,
  snapOutsideFountain,
  adoptServerPoint,
  followCamera,
  screenToWorld,
  segmentHits,
  steerGoal,
  lobbyWorldSpeed,
  stepWalker,
  type Walker,
  zoomAt,
} from "./walk";

describe("lobby walk", () => {
  it("eases to a point and does not overshoot", () => {
    let walker: Walker = { ...createWalker({ x: 0.2, y: 0.6 }), goal: { x: 0.7, y: 0.62 } };
    let peak = 0;
    for (let i = 0; i < 180; i += 1) {
      walker = stepWalker(walker, 1 / 60, LOBBY_FOUNTAIN, LOBBY_BOUNDS, false);
      peak = Math.max(peak, walker.x);
      assert.equal(ellipseContains(walker, LOBBY_FOUNTAIN), false);
      assert.ok(walker.x >= LOBBY_BOUNDS.minX - 0.001 && walker.x <= LOBBY_BOUNDS.maxX + 0.001);
    }
    assert.ok(Math.abs(walker.x - 0.7) < 0.03);
    assert.ok(peak < 0.73);
    assert.equal(walker.goal, null);
  });

  it("pushes feet that land on the stone rim back outside the basin", () => {
    const rim = { x: 0.5, y: 0.56 };
    assert.equal(ellipseContains(rim, LOBBY_FOUNTAIN), true);
    const out = snapOutsideFountain(rim);
    assert.equal(ellipseContains(out, LOBBY_FOUNTAIN), false);
    assert.ok(out.y > rim.y);
    const centre = snapOutsideFountain({ x: LOBBY_FOUNTAIN.x, y: LOBBY_FOUNTAIN.y });
    assert.equal(ellipseContains(centre, LOBBY_FOUNTAIN), false);
    assert.ok(centre.y > LOBBY_FOUNTAIN.y);
    const clear = snapOutsideFountain({ x: 0.2, y: 0.62 });
    assert.deepEqual(clear, { x: 0.2, y: 0.62 });
  });

  it("routes around the fountain instead of through it", () => {
    const from = { x: 0.2, y: 0.62 };
    const via = steerGoal(from, { x: 0.85, y: 0.56 }, LOBBY_FOUNTAIN, LOBBY_BOUNDS);
    assert.equal(ellipseContains(via, LOBBY_FOUNTAIN), false);
    assert.equal(segmentHits(from, via, LOBBY_FOUNTAIN), false);
    assert.equal(segmentHits(via, { x: 0.85, y: 0.56 }, LOBBY_FOUNTAIN), false);
  });

  it("covers about 90 screen pixels per second and eases in", () => {
    const worldPx = 507;
    const speed = lobbyWorldSpeed(worldPx, 1);
    assert.ok(Math.abs(speed * worldPx - 90) < 0.5);
    let early: Walker = { ...createWalker({ x: 0.1, y: 0.5 }), goal: { x: 0.9, y: 0.5 } };
    for (let i = 0; i < 8; i += 1) early = stepWalker(early, 1 / 60, null, LOBBY_BOUNDS, false, speed, true);
    const earlyRate = (early.x - 0.1) / (8 / 60);
    let later = early;
    for (let i = 0; i < 30; i += 1) later = stepWalker(later, 1 / 60, null, LOBBY_BOUNDS, false, speed, true);
    const laterRate = (later.x - early.x) / (30 / 60);
    assert.ok(earlyRate < laterRate);
  });

  it("keeps ten retargets under a 5px frame step", () => {
    const worldPx = 507;
    const speed = lobbyWorldSpeed(worldPx, 1);
    let walker = createWalker({ x: 0.2, y: 0.55 });
    const goals = Array.from({ length: 10 }, (_, index) => ({
      x: 0.28 + (index % 2 === 0 ? 0.12 : -0.04) + index * 0.015,
      y: 0.5 + (index % 3) * 0.03,
    }));
    let goalIndex = 0;
    let last = { x: walker.x, y: walker.y };
    let maxPx = 0;
    for (let frame = 0; frame < 120; frame += 1) {
      if (frame % 12 === 0 && goalIndex < goals.length) {
        walker = { ...walker, goal: goals[goalIndex]! };
        goalIndex += 1;
      }
      walker = stepWalker(walker, 1 / 60, null, LOBBY_BOUNDS, false, speed, true);
      const jumped = Math.hypot((walker.x - last.x) * worldPx, (walker.y - last.y) * worldPx);
      maxPx = Math.max(maxPx, jumped);
      last = { x: walker.x, y: walker.y };
    }
    assert.equal(goalIndex, 10);
    assert.ok(maxPx < 5, `own jump ${maxPx}`);
  });

  it("turns ticker deltaTime into seconds and caps a hitch", () => {
    assert.equal(secondsFromDeltaTime(1), 1 / 60);
    assert.equal(secondsFromDeltaTime(2), 2 / 60);
    assert.equal(secondsFromDeltaTime(0), 0);
    assert.equal(secondsFromDeltaTime(-1), 0);
    assert.equal(secondsFromDeltaTime(Number.NaN), 0);
    assert.equal(secondsFromDeltaTime(100), 0.05);
  });

  it("lands in the same place at 30fps and 60fps", () => {
    const speed = lobbyWorldSpeed(507, 1);
    const goal = { x: 0.84, y: 0.62 };
    let slow: Walker = { ...createWalker({ x: 0.2, y: 0.62 }), goal };
    let fast: Walker = { ...createWalker({ x: 0.2, y: 0.62 }), goal };
    for (let i = 0; i < 20; i += 1) slow = stepWalker(slow, 1 / 30, null, LOBBY_BOUNDS, false, speed, true);
    for (let i = 0; i < 40; i += 1) fast = stepWalker(fast, 1 / 60, null, LOBBY_BOUNDS, false, speed, true);
    assert.ok(Math.abs(slow.x - fast.x) < 0.03, `${slow.x} vs ${fast.x}`);
    assert.ok(fast.x > 0.2);
    assert.ok(fast.face > 0);
  });

  it("sorts nearer feet in front and snaps positions to pixels", () => {
    assert.ok(depthRank(0.42) < depthRank(0.8));
    assert.equal(depthRank(0.8), 8000);
    assert.equal(depthRank(Number.NaN), 0);
    assert.equal(pixelSnap(12.6), 13);
    assert.equal(pixelSnap(12.2), 12);
    assert.equal(pixelSnap(Number.POSITIVE_INFINITY), 0);
  });

  it("snaps when motion is reduced", () => {
    const walker = stepWalker(
      { ...createWalker({ x: 0.2, y: 0.62 }), goal: { x: 0.3, y: 0.66 } },
      1 / 60,
      null,
      LOBBY_BOUNDS,
      true,
    );
    assert.equal(walker.x, 0.3);
    assert.equal(walker.squash, 1);
    assert.equal(walker.goal, null);
  });

  it("keeps a predicted position when the server echo is close", () => {
    const local = { x: 0.42, y: 0.61 };
    assert.deepEqual(adoptServerPoint(local, { x: 0.4, y: 0.6 }, true), local);
    assert.deepEqual(adoptServerPoint(local, { x: 0.8, y: 0.9 }, true), { x: 0.8, y: 0.9 });
    assert.deepEqual(adoptServerPoint(local, { x: 0.5, y: 0.62 }, false), { x: 0.5, y: 0.62 });
  });
});

describe("spa floor", () => {
  it("walks the open floor of the wide room plate", () => {
    assert.deepEqual(SPA_BOUNDS, { minX: 0.08, maxX: 0.92, minY: 0.665, maxY: 0.8 });
  });

  it("keeps taps off the tree pot", () => {
    assert.equal(ellipseContains({ x: 0.458, y: 0.73 }, SPA_TREE), true);
    const offTree = snapOutsideSpaFurniture({ x: 0.458, y: 0.73 });
    assert.equal(ellipseContains(offTree, SPA_TREE), false);
  });

  it("walks round the pot and still reaches the tapped spot", () => {
    // The second floor is the phone's, where the pill row leaves no way in front of the pot.
    const floors = [SPA_BOUNDS, { ...SPA_BOUNDS, maxY: 0.741 }];
    for (const [reduced, floor] of [false, true].flatMap((r) => floors.map((f) => [r, f] as const))) {
      let walker: Walker = { ...createWalker({ x: 0.57, y: 0.74 }), goal: { x: 0.14, y: 0.73 } };
      for (let n = 0; n < 2000 && walker.goal; n += 1) {
        walker = stepSpaWalker(walker, 1 / 60, SPA_MAT, floor, reduced, 0.1);
        assert.equal(ellipseContains(walker, SPA_TREE), false);
      }
      assert.equal(walker.goal, null);
      assert.ok(Math.hypot(walker.x - 0.14, walker.y - 0.73) < 0.02, `${walker.x},${walker.y}`);
    }
  });

  it("clamps a walk into that floor", () => {
    let walker: Walker = { ...createWalker({ x: 0.5, y: 0.6 }), goal: { x: 0.01, y: 0.95 } };
    for (let i = 0; i < 240; i += 1) walker = stepWalker(walker, 1 / 60, null, SPA_BOUNDS, false);
    assert.ok(walker.x >= SPA_BOUNDS.minX - 0.001 && walker.x <= SPA_BOUNDS.maxX + 0.001);
    assert.ok(walker.y >= SPA_BOUNDS.minY - 0.001 && walker.y <= SPA_BOUNDS.maxY + 0.001);
    assert.equal(walker.goal, null);
  });
});

describe("lobby camera", () => {
  it("zooms around the cursor and keeps that world point still", () => {
    const start = { x: -40, y: -10, scale: 1 };
    const focus = { x: 120, y: 80 };
    const before = screenToWorld(focus.x, focus.y, start);
    const zoomed = zoomAt(start, 2, focus.x, focus.y);
    const after = screenToWorld(focus.x, focus.y, zoomed);
    assert.ok(Math.abs(before.x - after.x) < 0.01);
    assert.ok(Math.abs(before.y - after.y) < 0.01);
    assert.equal(zoomed.scale, 2);
    const capped = zoomAt(zoomed, 4, focus.x, focus.y);
    assert.equal(capped.scale, 2.5);
  });

  it("clamps panning to the world edges", () => {
    const camera = clampCamera({ x: 80, y: 40, scale: 1 }, 300, 400, 800, 500);
    assert.equal(camera.x, 0);
    assert.ok(camera.y <= 0);
    const wide = clampCamera({ x: -9999, y: 0, scale: 1 }, 300, 400, 800, 500);
    assert.equal(wide.x, 300 - 800);
  });

  it("follows Bé Da across a world larger than the screen", () => {
    const zoomed = followCamera({ x: 0, y: 0, scale: 2 }, 0.8, 0.6, 400, 600, 1000, 800, 1, true);
    assert.ok(zoomed.x < 0);
    const tall = followCamera({ x: 0, y: 0, scale: 1 }, 0.5, 0.8, 400, 600, 720, 1400, 1, true);
    assert.ok(tall.y < 0);
    const stopped = followCamera({ x: 10, y: 4, scale: 1 }, 0.8, 0.6, 400, 600, 1000, 800, 1, false);
    assert.equal(stopped.x, 10);
    assert.equal(stopped.y, 4);
  });
});
