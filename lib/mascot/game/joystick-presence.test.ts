import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  JOYSTICK_MOVE_INTERVAL_MS,
  JOYSTICK_RELEASE_QUIET_MS,
  joystickMoveDue,
  joystickReleaseDelay,
  simulateJoystickPresence,
  withinPresenceRateCap,
} from "./joystick-presence";

describe("joystick presence rate cap", () => {
  it("spaces drag move-to broadcasts by at least 650ms", () => {
    assert.equal(joystickMoveDue(0, -1), true);
    assert.equal(joystickMoveDue(400, 0), false);
    assert.equal(joystickMoveDue(650, 0), true);
    assert.equal(joystickMoveDue(1299, 650), false);
    assert.equal(joystickMoveDue(1300, 650), true);
  });

  it("delays idle after release when the last move was recent", () => {
    assert.equal(joystickReleaseDelay(700, 0), 0);
    assert.equal(joystickReleaseDelay(200, -1), 0);
    assert.equal(joystickReleaseDelay(200, 100), JOYSTICK_RELEASE_QUIET_MS - 100);
    assert.equal(joystickReleaseDelay(900, 400), JOYSTICK_RELEASE_QUIET_MS - 500);
  });

  it("keeps drag plus trailing idle under two messages per rolling second", () => {
    const cases = [
      { drag: 300, release: 300 },
      { drag: 1200, release: 1200 },
      { drag: 800, release: 850 },
      { drag: 2000, release: 2050 },
    ];
    for (const { drag, release } of cases) {
      const sends = simulateJoystickPresence(drag, release);
      for (const send of sends) {
        assert.equal(
          withinPresenceRateCap(sends, send),
          true,
          `burst at ${send.at}ms drag=${drag} release=${release} sends=${JSON.stringify(sends)}`,
        );
      }
      const moves = sends.filter((s) => s.kind === "move");
      for (let i = 1; i < moves.length; i += 1) {
        assert.ok(moves[i]!.at - moves[i - 1]!.at >= JOYSTICK_MOVE_INTERVAL_MS - 1);
      }
    }
  });
});