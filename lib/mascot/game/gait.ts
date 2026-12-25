/**
 * The private-room stride for a Bé Da that is moved by position: the spa floor
 * and the lobby, both her and everyone else. Feed it where the feet are each
 * frame. One footfall covers a fixed share of her width, so the planted shoe
 * stays on the ground at any figure size and walking speed.
 */

import {
  BOB_PX,
  GAIT_SETTLE_S,
  blendFeet,
  footPose,
  gaitFrame,
  phaseForPixels,
  type FootPose,
  type GaitFrame,
} from "@/lib/mascot/game/stride";

/** About her width in the private room, where the stride numbers were tuned. */
export const GAIT_FIGURE_PX = 180;
/** Slower than this is standing still, not a shuffle. */
const MOVING_PX_PER_S = 6;
/** Rides out the pause between two remote position updates. */
const HOLD_S = 0.12;
/** Farther than this in one frame is a respawn, not a step. */
const JUMP_PX = 48;

export type Gait = {
  at: { x: number; y: number } | null;
  dir: { x: number; y: number };
  phase: number;
  /** 0 on the last step, 1 once she stands. */
  settle: number;
  stillFor: number;
  shown: FootPose;
};

export type GaitStep = GaitFrame & {
  /** The feet are moving or easing back together. */
  stepping: boolean;
  /** Which shoe is on the ground. */
  planted: "l" | "r";
};

export function createGait(): Gait {
  return {
    at: null,
    dir: { x: 1, y: 0 },
    phase: 0,
    settle: 1,
    stillFor: HOLD_S,
    shown: footPose(0, false, false, null, 1),
  };
}

/** Small lobby figures take shorter steps, but never so short that the feet blur. */
export function strideScale(figureWidth: number): number {
  return Math.min(1.25, Math.max(0.75, figureWidth / GAIT_FIGURE_PX));
}

function scaled(pose: FootPose, k: number): FootPose {
  return { bob: pose.bob * k, lx: pose.lx * k, ly: pose.ly * k, rx: pose.rx * k, ry: pose.ry * k, arm: pose.arm };
}

/** `x`/`y` are the feet in layout pixels. Mutates `gait` and returns the frame to draw. */
export function stepGait(
  gait: Gait,
  input: { x: number; y: number; dt: number; figureWidth: number; face: -1 | 1; reduced: boolean },
): GaitStep {
  const dt = Math.min(0.05, Math.max(0, input.dt));
  const k = strideScale(input.figureWidth);
  const from = gait.at;
  gait.at = { x: input.x, y: input.y };
  const dx = from ? input.x - from.x : 0;
  const dy = from ? input.y - from.y : 0;
  const distance = Math.hypot(dx, dy);
  const walking = dt > 0 && distance < JUMP_PX && distance / dt > MOVING_PX_PER_S;

  if (walking) {
    gait.dir = { x: dx / distance, y: dy / distance };
    gait.phase += phaseForPixels(distance / k);
    gait.stillFor = 0;
  } else {
    gait.stillFor += dt;
  }

  const moving = gait.stillFor < HOLD_S;
  let pose: FootPose;
  let amount: number;
  if (moving) {
    pose = footPose(gait.phase, true, input.reduced, gait.dir, input.face);
    gait.shown = pose;
    gait.settle = 0;
    amount = 1;
  } else {
    gait.settle = Math.min(1, gait.settle + dt / GAIT_SETTLE_S);
    const t = gait.settle * gait.settle * (3 - 2 * gait.settle);
    pose = blendFeet(gait.shown, t);
    amount = 1 - gait.settle;
  }

  const turn = (((gait.phase / (Math.PI * 2)) % 1) + 1) % 1;
  return {
    ...gaitFrame(scaled(pose, k), input.reduced ? 0 : amount, input.figureWidth, BOB_PX * k),
    stepping: moving || gait.settle < 1,
    planted: turn < 0.5 ? "l" : "r",
  };
}
