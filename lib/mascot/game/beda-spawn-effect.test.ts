import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { BEDA_SPAWN_MS, spawnDurationMs, spawnFrame } from "./beda-spawn-effect";

describe("beda spawn effect", () => {
  it("finishes near BEDA_SPAWN_MS with clean settled values", () => {
    assert.ok(BEDA_SPAWN_MS >= 1150 && BEDA_SPAWN_MS <= 1250);
    const mid = spawnFrame(BEDA_SPAWN_MS * 0.45, false);
    assert.equal(mid.done, false);
    assert.ok(mid.scale > 0.88);
    assert.ok(mid.opacity > 0.65);
    assert.ok(mid.portal > 0);
    assert.ok(mid.halo > 0);

    const end = spawnFrame(BEDA_SPAWN_MS + 20, false);
    assert.equal(end.done, true);
    assert.equal(end.scale, 1);
    assert.equal(end.opacity, 1);
    assert.equal(end.sparkle, 0);
    assert.equal(end.ring, 0);
    assert.equal(end.ripple2, 0);
    assert.equal(end.portal, 0);
    assert.equal(end.halo, 0);
  });

  it("respects reduced motion with a short fade", () => {
    assert.ok(spawnDurationMs(true) < spawnDurationMs(false));
    const mid = spawnFrame(spawnDurationMs(true) * 0.4, true);
    assert.equal(mid.ring, 0);
    assert.equal(mid.sparkle, 0);
    assert.ok(mid.halo > 0);
    const done = spawnFrame(spawnDurationMs(true) + 5, true);
    assert.equal(done.done, true);
    assert.equal(done.scale, 1);
    assert.equal(done.opacity, 1);
    assert.equal(done.ring, 0);
  });
});