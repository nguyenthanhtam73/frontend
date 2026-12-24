import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  JOYSTICK_DEADZONE,
  joystickRingPx,
  joystickThumbRadius,
  joystickVector,
} from "./virtual-joystick";

describe("virtual joystick math", () => {
  it("returns zero inside the deadzone", () => {
    const max = 40;
    const inner = joystickVector(2, 2, max, JOYSTICK_DEADZONE);
    assert.equal(inner.magnitude, 0);
    assert.equal(inner.x, 0);
    assert.equal(inner.y, 0);
  });

  it("clamps to the ring and preserves direction", () => {
    const max = 40;
    const edge = joystickVector(80, 0, max);
    assert.ok(edge.magnitude > 0.9 && edge.magnitude <= 1);
    assert.ok(Math.abs(edge.y) < 0.01);
    assert.equal(edge.x > 0, true);
  });

  it("maps diagonal input with normalized magnitude", () => {
    const max = 44;
    const sample = joystickVector(max, -max, max);
    assert.ok(sample.magnitude > 0.5);
    assert.ok(sample.x > 0);
    assert.ok(sample.y < 0);
  });

  it("picks ring size by viewport width", () => {
    assert.equal(joystickRingPx(390), 88);
    assert.equal(joystickRingPx(820), 96);
    assert.ok(joystickThumbRadius(88) > 0);
  });
});