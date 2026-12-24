import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

import {
  lobbyFollowOnJoystick,
  lobbyFollowOnWalkTap,
  pixiResumeFollowOnJoystick,
  pixiResumeFollowOnWalkTap,
} from "@/lib/mascot/game/lobby-camera";

const lobbyMotionSrc = readFileSync(
  fileURLToPath(new URL("../../../components/mascot/game/use-lobby-motion.ts", import.meta.url)),
  "utf8",
);
const pixiSrc = readFileSync(
  fileURLToPath(new URL("./shell/pixi-runtime.ts", import.meta.url)),
  "utf8",
);

describe("lobby camera follow policy", () => {
  it("does not follow on tap-to-walk", () => {
    assert.equal(lobbyFollowOnWalkTap(), false);
    assert.equal(pixiResumeFollowOnWalkTap(), false);
  });

  it("follows while the joystick is active", () => {
    assert.equal(lobbyFollowOnJoystick(true), true);
    assert.equal(lobbyFollowOnJoystick(false), false);
    assert.equal(pixiResumeFollowOnJoystick(true), true);
    assert.equal(pixiResumeFollowOnJoystick(false), false);
  });

  it("wires tap-to-walk without re-enabling follow in lobby motion", () => {
    assert.match(lobbyMotionSrc, /lobbyFollowOnWalkTap/);
    assert.match(lobbyMotionSrc, /lobbyFollowOnJoystick/);
    assert.match(lobbyMotionSrc, /if \(lobbyFollowOnWalkTap\(\)\) follow = true/);
    assert.match(lobbyMotionSrc, /api\.current\.recenter = \(\) => \{[\s\S]*follow = true/);
  });

  it("keeps pixi tap walk from resuming viewport follow", () => {
    assert.match(pixiSrc, /pixiResumeFollowOnWalkTap/);
    assert.match(pixiSrc, /pixiResumeFollowOnJoystick/);
    assert.match(pixiSrc, /if \(pixiResumeFollowOnWalkTap\(\)\) resumeFollow/);
    assert.match(pixiSrc, /paintPixiSpawnBurst/);
  });
});