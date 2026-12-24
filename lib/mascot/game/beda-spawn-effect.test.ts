import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { BEDA_SPAWN_MS, spawnDurationMs, spawnFrame } from "./beda-spawn-effect";

describe("beda spawn effect", () => {
  it("finishes near BEDA_SPAWN_MS with clean settled values", () => {
    const mid = spawnFrame(BEDA_SPAWN_MS * 0.45, false);
    assert.equal(mid.done, false);
    assert.ok(mid.scale > 0.9);
    assert.ok(mid.opacity > 0.8);

    const end = spawnFrame(BEDA_SPAWN_MS + 20, false);
    assert.equal(end.done, true);
    assert.equal(end.scale, 1);
    assert.equal(end.opacity, 1);
    assert.equal(end.sparkle, 0);
    assert.equal(end.ring, 0);
  });

  it("respects reduced motion with a short fade", () => {
    assert.ok(spawnDurationMs(true) < spawnDurationMs(false));
    const done = spawnFrame(spawnDurationMs(true) + 5, true);
    assert.equal(done.done, true);
    assert.equal(done.scale, 1);
    assert.equal(done.ring, 0);
  });
});