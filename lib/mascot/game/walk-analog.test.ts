import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  LOBBY_BOUNDS,
  LOBBY_FOUNTAIN,
  createWalker,
  ellipseContains,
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
});