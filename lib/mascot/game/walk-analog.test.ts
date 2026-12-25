import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  LOBBY_BOUNDS,
  LOBBY_FOUNTAIN,
  createWalker,
  ellipseContains,
  isCoasting,
  lobbyWorldSpeed,
  stepWalkerAnalog,
} from "./walk";

describe("walk analog stick", () => {
  it("steps along the vector without entering the fountain", () => {
    let walker = createWalker({ x: 0.35, y: 0.62 });
    const speed = lobbyWorldSpeed(507, 1);
    for (let i = 0; i < 40; i += 1) {
      walker = stepWalkerAnalog(
        walker,
        1 / 60,
        { x: 0.85, y: -0.2, magnitude: 0.9 },
        LOBBY_FOUNTAIN,
        LOBBY_BOUNDS,
        false,
        speed,
      );
      assert.equal(ellipseContains(walker, LOBBY_FOUNTAIN), false);
    }
    assert.ok(walker.x > 0.38);
    assert.ok(walker.y < 0.62);
  });

  it("pushes off and coasts to a stop instead of jumping to speed", () => {
    const speed = lobbyWorldSpeed(507, 1);
    const stick = { x: 1, y: 0, magnitude: 1 };
    let walker = createWalker({ x: 0.2, y: 0.62 });
    walker = stepWalkerAnalog(walker, 1 / 60, stick, null, LOBBY_BOUNDS, false, speed);
    assert.ok(walker.vx > 0 && walker.vx < speed * 0.3, `first frame ${walker.vx / speed}`);
    for (let i = 0; i < 60; i += 1) walker = stepWalkerAnalog(walker, 1 / 60, stick, null, LOBBY_BOUNDS, false, speed);
    assert.ok(walker.vx > speed * 0.95);
    const released = walker.x;
    let frames = 0;
    do {
      walker = stepWalkerAnalog(walker, 1 / 60, { x: 0, y: 0, magnitude: 0 }, null, LOBBY_BOUNDS, false, speed);
      frames += 1;
    } while (isCoasting(walker) && frames < 60);
    assert.ok(frames > 3 && frames < 20, `coasted ${frames} frames`);
    assert.ok(walker.x > released);
    assert.ok((walker.x - released) * 507 < 8);
  });

  it("stops at once when motion is reduced", () => {
    const walker = stepWalkerAnalog(
      { ...createWalker({ x: 0.2, y: 0.62 }), vx: 0.2 },
      1 / 60,
      { x: 0, y: 0, magnitude: 0 },
      null,
      LOBBY_BOUNDS,
      true,
    );
    assert.equal(isCoasting(walker), false);
    assert.equal(walker.x, 0.2);
  });
});
