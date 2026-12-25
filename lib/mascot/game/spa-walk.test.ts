import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  clampSpaCamera,
  framePhoneSpaRoom,
  isSpaPhoneFrame,
  SPA_SLOTS,
  spaCameraTarget,
  spaFloorMaxY,
  spaWalkBounds,
  spreadSpaFeet,
  type SpaFrame,
} from "@/lib/mascot/game/spa-room";
import {
  createWalker,
  ellipseContains,
  slideAround,
  SPA_BOUNDS,
  SPA_MAT,
  SPA_PHONE_BOUNDS,
  SPA_TREE,
  stepSpaStick,
  stepSpaWalker,
  type Point,
  type Walker,
} from "@/lib/mascot/game/walk";

const DT = 1 / 60;
/** About 90 screen px a second across a phone plate. */
const SPEED = 0.1;
const PHONE_FLOOR = SPA_PHONE_BOUNDS;
/** The shortest floor any screen allows: it barely passes in front of the pot. */
const SHORT_FLOOR = { ...SPA_BOUNDS, maxY: 0.74 };
const { x: POT_X, y: POT_Y, rx, ry } = SPA_TREE;

function push(from: Point, dir: Point, frames: number, bounds = PHONE_FLOOR) {
  let walker = createWalker(from);
  const path: Walker[] = [];
  for (let i = 0; i < frames; i += 1) {
    walker = stepSpaStick(walker, DT, { ...dir, magnitude: 1 }, SPA_MAT, bounds, false, SPEED);
    assert.equal(ellipseContains(walker, SPA_TREE), false, `inside the pot at ${walker.x},${walker.y}`);
    path.push(walker);
  }
  return path;
}

/** Longest run of frames that barely moved, once the stick has spun up. */
function longestStall(path: readonly Walker[]): number {
  let worst = 0;
  let run = 0;
  for (let i = 30; i < path.length; i += 1) {
    const moved = Math.hypot(path[i]!.x - path[i - 1]!.x, path[i]!.y - path[i - 1]!.y);
    run = moved < SPEED * DT * 0.5 ? run + 1 : 0;
    worst = Math.max(worst, run);
  }
  return worst;
}

function tapWalk(from: Point, goal: Point, bounds = PHONE_FLOOR, reduced = false) {
  let walker: Walker = { ...createWalker(from), goal };
  for (let i = 0; i < 2000 && walker.goal; i += 1) {
    walker = stepSpaWalker(walker, DT, SPA_MAT, bounds, reduced, SPEED);
    assert.equal(ellipseContains(walker, SPA_TREE), false);
  }
  return walker;
}

describe("plant pot collision", () => {
  it("covers the painted base only, leaving the front row clear", () => {
    // The pot art is 9% of the plate wide; its soil rim is the middle 60% of that.
    assert.ok(rx >= 0.027 && rx <= 0.036, `rx ${rx}`);
    assert.ok(POT_Y + ry < 0.74, "the front row walks past without touching");
    assert.equal(ellipseContains({ x: POT_X, y: 0.725 }, SPA_TREE), true);
    for (const side of [-1, 1]) {
      assert.equal(ellipseContains({ x: POT_X + side * 0.04, y: POT_Y }, SPA_TREE), false);
    }
    const path = push({ x: 0.57, y: 0.74 }, { x: -1, y: 0 }, 240);
    for (const at of path) assert.equal(at.y, 0.74);
    assert.ok(path.at(-1)!.x < POT_X - 0.1);
  });

  it("glides past on a dead-centre push from the left and from the right", () => {
    for (const side of [-1, 1]) {
      for (const bounds of [PHONE_FLOOR, SHORT_FLOOR]) {
        const path = push({ x: POT_X + side * 0.08, y: POT_Y }, { x: -side, y: 0 }, 200, bounds);
        assert.ok((path.at(-1)!.x - POT_X) * side < -0.08, `stopped at ${path.at(-1)!.x}`);
        assert.equal(longestStall(path), 0);
      }
    }
  });

  it("glides round on vertical and diagonal pushes", () => {
    const up = push({ x: POT_X, y: 0.77 }, { x: 0, y: -1 }, 200);
    assert.ok(up.at(-1)!.y < POT_Y - ry, `stopped at ${up.at(-1)!.y}`);
    const down = push({ x: POT_X, y: 0.675 }, { x: 0, y: 1 }, 120);
    assert.ok(down.at(-1)!.y > POT_Y + ry, `stopped at ${down.at(-1)!.y}`);
    const diagonal = Math.SQRT1_2;
    for (const dir of [
      { x: -diagonal, y: -diagonal },
      { x: diagonal, y: -diagonal },
      { x: -diagonal, y: diagonal },
      { x: diagonal, y: diagonal },
    ]) {
      const path = push({ x: POT_X - dir.x * 0.06, y: POT_Y - dir.y * 0.03 }, dir, 90);
      const past = (path.at(-1)!.x - POT_X) * dir.x + (path.at(-1)!.y - POT_Y) * dir.y;
      assert.ok(past > rx, `${dir.x},${dir.y}`);
      assert.equal(longestStall(path), 0, `${dir.x},${dir.y}`);
    }
  });

  it("keeps sliding along a wall when the push is angled into it", () => {
    const path = push({ x: 0.2, y: SPA_BOUNDS.minY }, { x: Math.SQRT1_2, y: -Math.SQRT1_2 }, 90);
    assert.equal(path.at(-1)!.y, SPA_BOUNDS.minY);
    assert.ok(path.at(-1)!.x > 0.28);
  });

  it("goes the other way round when a floor edge closes the first side", () => {
    const at = slideAround(
      { x: POT_X - rx * 1.02, y: POT_Y },
      { x: POT_X - rx * 0.8, y: POT_Y },
      SPA_TREE,
      { ...SPA_BOUNDS, maxY: POT_Y + 0.002 },
    );
    assert.ok(at.y < POT_Y, `${at.y}`);
    assert.equal(ellipseContains(at, SPA_TREE), false);
  });
});

describe("tap walks round the pot", () => {
  it("arrives from every side, including spots behind the pot", () => {
    const spots: Point[] = [];
    for (let x = POT_X - 0.08; x <= POT_X + 0.081; x += 0.016) {
      for (let y = 0.668; y <= 0.78; y += 0.012) {
        if (!ellipseContains({ x, y }, SPA_TREE)) spots.push({ x, y });
      }
    }
    for (const from of spots) {
      for (const goal of spots) {
        const end = tapWalk(from, goal);
        assert.equal(end.goal, null, `${from.x},${from.y} -> ${goal.x},${goal.y} stuck at ${end.x},${end.y}`);
        assert.ok(Math.hypot(end.x - goal.x, end.y - goal.y) < 0.02);
      }
    }
  });

  it("arrives with reduced motion and on the shortest floor", () => {
    for (const reduced of [false, true]) {
      const end = tapWalk({ x: 0.4, y: 0.738 }, { x: 0.458, y: 0.7 }, SHORT_FLOOR, reduced);
      assert.equal(end.goal, null);
    }
  });
});

describe("portrait phone framing", () => {
  const FLOOR_BOTTOM: Record<string, number> = { "360x800": 690, "390x844": 730, "390x664": 550 };
  const phone = (viewW: number, viewH: number): SpaFrame => {
    const size = framePhoneSpaRoom(viewW, viewH);
    return {
      viewW,
      viewH,
      worldW: size.width,
      worldH: size.height,
      top: size.top,
      floorBottom: FLOOR_BOTTOM[`${viewW}x${viewH}`]!,
      nameRoom: 40,
    };
  };

  it("applies to upright phones only", () => {
    assert.equal(isSpaPhoneFrame(360, 800), true);
    assert.equal(isSpaPhoneFrame(390, 664), true);
    assert.equal(isSpaPhoneFrame(844, 390), false);
    assert.equal(isSpaPhoneFrame(820, 1180), false);
    assert.equal(isSpaPhoneFrame(0, 0), false);
  });

  it("shows far more of the room than a cover fit, with the floor getting the priority", () => {
    for (const [viewW, viewH] of [
      [360, 800],
      [390, 844],
      [390, 664],
    ] as const) {
      const frame = phone(viewW, viewH);
      assert.ok(frame.viewW / frame.worldW > 0.4, "a cover fit shows under 0.3 of the plate");
      const camera = spaCameraTarget(frame, { x: 0.57, y: 0.74 }, 1);
      assert.equal(camera.y, frame.top);
      const wallLine = camera.y + 0.531 * frame.worldH;
      assert.ok(wallLine < viewH * 0.45, `wall ends at ${wallLine}`);
      const maxY = spaFloorMaxY(frame);
      assert.ok(maxY > SPA_BOUNDS.maxY && maxY <= SPA_PHONE_BOUNDS.maxY);
      assert.deepEqual(spaWalkBounds(frame), { ...SPA_PHONE_BOUNDS, maxY });
      assert.ok(camera.y + maxY * frame.worldH + frame.nameRoom! <= frame.floorBottom + 0.5);
      for (const slot of SPA_SLOTS) assert.ok(slot.y / 1000 <= maxY, slot.id);
    }
  });

  it("zooms both ways without leaving the room", () => {
    const frame = phone(390, 844);
    const zoomedIn = clampSpaCamera({ x: 999, y: 999, scale: 2 }, frame);
    assert.deepEqual(zoomedIn, { x: 0, y: frame.top! * 2, scale: 2 });
    const far = clampSpaCamera({ x: -9999, y: -9999, scale: 2 }, frame);
    assert.equal(far.x, frame.viewW - frame.worldW * 2);
    assert.equal(far.y, frame.viewH - (frame.viewH - frame.top!) * 2);
    const out = clampSpaCamera({ x: -100, y: 500, scale: 0.8 }, frame);
    assert.ok(frame.worldW * 0.8 > frame.viewW);
    const wallLine = (camera: { y: number; scale: number }) => camera.y + 0.531 * frame.worldH * camera.scale;
    assert.ok(Math.abs(wallLine(out) - wallLine({ y: frame.top!, scale: 1 })) < 1e-6);
  });

  it("keeps the desktop floor as it was", () => {
    const wide = { viewW: 1440, viewH: 900, worldW: 1440, worldH: 900, floorBottom: 760 };
    assert.deepEqual(spaWalkBounds(wide), { ...SPA_BOUNDS, maxY: spaFloorMaxY(wide) });
  });

  it("does not pull a friend standing low on a phone floor back to the desktop floor", () => {
    const spots = spreadSpaFeet([{ id: "friend", x: 0.3, y: 0.9 }]);
    assert.deepEqual(spots.get("friend"), { x: 0.3, y: 0.9 });
  });
});
