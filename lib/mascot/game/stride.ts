/**
 * Private-room gait. She walks in a straight line, speeds up from standing,
 * and brakes into the destination. One footfall is a fixed screen distance, so the planted
 * foot stays on the ground. The body stays upright. Facing flips in one frame.
 */

import type { WalkGrid, WalkPoint } from "@/lib/mascot/game/lobby-walk";
import { roomRoute, roomStepTo } from "@/lib/mascot/game/room-walk";

export type KeyDirs = { up: boolean; down: boolean; left: boolean; right: boolean };

export type Travel = {
  x: number;
  y: number;
  speed: number;
  phase: number;
  /** Displayed facing. -1 is left, 1 is right. Flips in one frame. */
  face: number;
  faceTo: -1 | 1;
  goal: WalkPoint | null;
  route: WalkPoint[];
  heading: { x: number; y: number } | null;
};

/** One footfall per this many screen pixels. Same on a phone, an iPad, and a close-up. */
export const STEP_PX = 22;
/** Screen pixels before the destination where she starts to brake. */
export const BRAKE_PX = 56;
/** How quickly a tap walk reaches its target speed (per second). */
const TAP_ACCEL = 8;
export const STEP_LIFT_PX = 8;
/** Peak vertical bob. Kept under 2px so she does not rock. */
export const BOB_PX = 1.5;
/**
 * Degrees the short sleeves leave the hang. Positive swings the right arm
 * back (the mirrored left arm then swings forward). The drawing stays short.
 */
export const ARM_DEG = 12;
/** Screen pixels per second in the private room. About the lobby's pace. */
export const ROOM_SCREEN_PX_PER_SEC = 92;
/** How long the feet and sleeves ease back to standing after she stops. */
export const GAIT_SETTLE_S = 0.28;

export function roomCruise(width: number): number {
  return ROOM_SCREEN_PX_PER_SEC / Math.max(1, width);
}
const ARRIVE = 0.004;

export function directionFromKeys(held: KeyDirs): { x: number; y: number } | null {
  const x = (held.right ? 1 : 0) - (held.left ? 1 : 0);
  const y = (held.down ? 1 : 0) - (held.up ? 1 : 0);
  if (x === 0 && y === 0) return null;
  const len = Math.hypot(x, y);
  return { x: x / len, y: y / len };
}

/** Constant-deceleration ease-out: 1 away from the destination, slowing near it. */
export function brakeFactor(leftPx: number): number {
  return Math.min(1, Math.max(0.28, Math.sqrt(Math.max(0, leftPx) / BRAKE_PX)));
}

/** Screen pixels the body just moved. X uses the room width, Y the room height. */
export function screenTravel(dx: number, dy: number, width: number, height: number): number {
  return Math.hypot(dx * Math.max(1, width), dy * Math.max(1, height));
}

/** Half a cycle (one footfall) per STEP_PX. */
export function phaseForPixels(screenPx: number): number {
  if (screenPx <= 0) return 0;
  return (screenPx / STEP_PX) * Math.PI;
}

export function createTravel(at: WalkPoint): Travel {
  return {
    x: at.x,
    y: at.y,
    speed: 0,
    phase: 0,
    face: 1,
    faceTo: 1,
    goal: null,
    route: [],
    heading: null,
  };
}

/** Screen pixels still to walk along the route. */
export function pathLeft(travel: Pick<Travel, "x" | "y" | "goal" | "route">, width: number, height: number): number {
  if (!travel.goal) return 0;
  let left = screenTravel(travel.goal.x - travel.x, travel.goal.y - travel.y, width, height);
  let prev = travel.goal;
  for (const point of travel.route) {
    left += screenTravel(point.x - prev.x, point.y - prev.y, width, height);
    prev = point;
  }
  return left;
}

/** Tap anywhere. Furniture and the wall become the nearest open floor, then a straight route. */
export function queueTap(travel: Travel, grid: WalkGrid, tap: WalkPoint): Travel {
  const route = roomRoute(grid, travel, { x: tap.x, y: tap.y });
  return {
    ...travel,
    goal: route[0] ?? null,
    route: route.slice(1),
    heading: null,
    speed: travel.speed,
  };
}

/** Her face is nearly symmetric, so a turn is one frame. No horizontal squeeze. */
export function stepFace(_shown: number, target: -1 | 1): -1 | 1 {
  return target;
}

export type FootPose = {
  bob: number;
  lx: number;
  ly: number;
  rx: number;
  ry: number;
  arm: number;
};

const STILL: FootPose = { bob: 0, lx: 0, ly: 0, rx: 0, ry: 0, arm: 0 };

function liftOf(u: number): number {
  const lift = Math.sin(u * Math.PI) * STEP_LIFT_PX;
  return lift === 0 ? 0 : -lift;
}

/**
 * Offsets are inside the facing flip: screen X is local X times `face`.
 * `dir` is the screen direction she is moving (not normalized). A planted foot
 * travels STEP_PX backward along that line, so it stays on the ground.
 * Idle is feet together, no bob, no arm swing.
 */
export function footPose(
  phase: number,
  moving: boolean,
  reduced: boolean,
  dir: { x: number; y: number } | null,
  face: -1 | 1,
): FootPose {
  if (!moving || !dir) return STILL;
  const len = Math.hypot(dir.x, dir.y);
  if (len < 1e-6) return STILL;
  const ux = dir.x / len;
  const uy = dir.y / len;
  const turn = (phase / (Math.PI * 2)) % 1;
  const t = turn < 0 ? turn + 1 : turn;
  const half = STEP_PX / 2;
  const place = (along: number, lift: number) => ({
    x: (ux * along) / face,
    y: uy * along + lift,
  });
  const u = t < 0.5 ? t / 0.5 : (t - 0.5) / 0.5;
  const planted = place(half - u * STEP_PX, 0);
  // Cosine so the swinging shoe eases out of the back plant and into the front one.
  const swing = place(-half * Math.cos(Math.PI * u), liftOf(u));
  const left = t < 0.5 ? planted : swing;
  const right = t < 0.5 ? swing : planted;
  const bobMag = Math.abs(Math.sin(t * Math.PI * 2)) * BOB_PX;
  // Left foot is furthest forward at t = 0. The right sleeve then swings forward
  // (negative degrees: 110° hang minus this). The mirror sends the left sleeve back.
  const arm = -Math.cos(t * Math.PI * 2) * ARM_DEG;
  return {
    bob: reduced || bobMag === 0 ? 0 : -bobMag,
    lx: left.x,
    ly: left.y,
    rx: right.x,
    ry: right.y,
    arm: reduced ? 0 : arm,
  };
}

/** Hip-to-sole length in the 220-wide figure, in viewBox units. */
export const LEG_VIEW_PX = 33.6;

export function legLengthPx(figureWidth: number): number {
  return (LEG_VIEW_PX / 220) * Math.max(1, figureWidth);
}

/**
 * Turn a foot offset into a hip rotation. Positive `localX` is to the right
 * in the facing frame. The sole lands on that offset, and `localY` (already
 * negative while the foot is in the air) lifts it without moving the hip.
 */
export function legSwing(localX: number, localY: number, legPx: number): { degrees: number; y: number } {
  const leg = Math.max(1, legPx);
  const span = leg - 0.001;
  const offset = Math.max(-span, Math.min(span, localX));
  const rad = Math.asin(offset / leg);
  const y = leg - Math.cos(rad) * leg + localY;
  const degrees = -(rad * 180) / Math.PI;
  return {
    degrees: degrees === 0 ? 0 : degrees,
    y: y === 0 ? 0 : y,
  };
}

/** Ease a step pose back to standing. `t` is 0 at the last step and 1 when she is still. */
export function blendFeet(from: FootPose, t: number): FootPose {
  const x = Math.min(1, Math.max(0, t));
  const e = x * x * (3 - 2 * x);
  const rest = (value: number) => {
    const next = value * (1 - e);
    return next === 0 ? 0 : next;
  };
  return {
    bob: rest(from.bob),
    lx: rest(from.lx),
    ly: rest(from.ly),
    rx: rest(from.rx),
    ry: rest(from.ry),
    arm: rest(from.arm),
  };
}

/** What one frame of the stride draws. Lengths are CSS pixels, angles are degrees. */
export type GaitFrame = {
  bob: number;
  la: number;
  ly: number;
  ra: number;
  ry: number;
  arm: number;
  sx: number;
  sy: number;
  shadow: number;
};

/**
 * `amount` is 1 while walking and eases to 0 as she settles. `bobPeak` is the
 * bob of a full footfall in the same pixels as `pose`.
 */
export function gaitFrame(pose: FootPose, amount: number, figureWidth: number, bobPeak = BOB_PX): GaitFrame {
  const legPx = legLengthPx(figureWidth);
  const left = legSwing(pose.lx, pose.ly, legPx);
  const right = legSwing(pose.rx, pose.ry, legPx);
  // Footfall squashes the body a little and spreads the shadow; mid-step stretches.
  const lift = Math.min(1, Math.abs(pose.bob) / bobPeak);
  const stretch = (lift - 0.5) * amount;
  return {
    bob: pose.bob,
    la: left.degrees,
    ly: left.y,
    ra: right.degrees,
    ry: right.y,
    arm: pose.arm,
    sx: 1 - stretch * 0.024,
    sy: 1 + stretch * 0.036,
    shadow: 1 - stretch * 0.3,
  };
}

/** The CSS variables the `.beda-stride` layers read. */
export function setGaitVars(style: Pick<CSSStyleDeclaration, "setProperty">, frame: GaitFrame): void {
  style.setProperty("--bob", `${frame.bob.toFixed(2)}px`);
  style.setProperty("--la", `${frame.la.toFixed(2)}deg`);
  style.setProperty("--ly", `${frame.ly.toFixed(2)}px`);
  style.setProperty("--ra", `${frame.ra.toFixed(2)}deg`);
  style.setProperty("--ry-foot", `${frame.ry.toFixed(2)}px`);
  style.setProperty("--arm", `${frame.arm.toFixed(2)}deg`);
  style.setProperty("--sx", frame.sx.toFixed(4));
  style.setProperty("--sy", frame.sy.toFixed(4));
  style.setProperty("--shadow", frame.shadow.toFixed(3));
}

function approach(current: number, target: number, dt: number, rate: number): number {
  const k = 1 - Math.exp(-rate * dt);
  return current + (target - current) * k;
}

function slideTo(grid: WalkGrid, from: WalkPoint, to: WalkPoint): WalkPoint {
  const direct = roomStepTo(grid, from, to);
  if (Math.hypot(direct.x - from.x, direct.y - from.y) > 1e-5) return direct;
  const xOnly = roomStepTo(grid, from, { x: to.x, y: from.y });
  const yOnly = roomStepTo(grid, from, { x: from.x, y: to.y });
  const xd = Math.hypot(xOnly.x - from.x, xOnly.y - from.y);
  const yd = Math.hypot(yOnly.x - from.x, yOnly.y - from.y);
  return xd >= yd ? xOnly : yOnly;
}

/**
 * `dir` is a held key vector (already normalized). Null follows a tap route,
 * then coasts to a stop. Reduced motion does not change the path.
 */
export function stepTravel(
  travel: Travel,
  dt: number,
  grid: WalkGrid,
  input: { dir: { x: number; y: number } | null; cruise: number; width: number; height: number },
): Travel {
  const safe = Math.min(0.05, Math.max(0, dt));
  const next: Travel = { ...travel, route: travel.route.slice() };
  const cruise = Math.max(0.02, input.cruise);

  if (input.dir) {
    next.goal = null;
    next.route = [];
    next.heading = input.dir;
    next.speed = approach(next.speed, cruise, safe, 6);
  } else if (next.goal) {
    const left = pathLeft(next, input.width, input.height);
    next.speed = approach(next.speed, cruise * brakeFactor(left), safe, TAP_ACCEL);
    const dx = next.goal.x - next.x;
    const dy = next.goal.y - next.y;
    const dist = Math.hypot(dx, dy) || 1;
    next.heading = { x: dx / dist, y: dy / dist };
  } else if (next.heading && next.speed > 0) {
    next.speed = approach(next.speed, 0, safe, 7);
    if (next.speed < cruise * 0.08) next.speed = 0;
  } else {
    next.speed = 0;
    next.heading = null;
  }

  if (!next.heading || next.speed <= 0) {
    next.speed = 0;
    next.heading = next.goal ? next.heading : null;
    next.face = stepFace(next.face, next.faceTo);
    return next;
  }

  // `speed` is world units per second across the room. A tap walk keeps that
  // screen pace in every direction, so feet do not race on a tall phone.
  const across = input.dir
    ? 1
    : Math.max(1, input.width) / Math.max(1, screenTravel(next.heading.x, next.heading.y, input.width, input.height));
  const step = next.speed * safe * across;
  const want = { x: next.x + next.heading.x * step, y: next.y + next.heading.y * step };
  if (next.goal) {
    const dist = Math.hypot(next.goal.x - next.x, next.goal.y - next.y);
    if (dist <= step) {
      want.x = next.goal.x;
      want.y = next.goal.y;
    }
  }
  const from = { x: next.x, y: next.y };
  const placed = input.dir ? slideTo(grid, from, want) : roomStepTo(grid, from, want);
  const moved = Math.hypot(placed.x - from.x, placed.y - from.y);
  next.x = placed.x;
  next.y = placed.y;
  const pixels = screenTravel(placed.x - from.x, placed.y - from.y, input.width, input.height);
  if (pixels > 0) next.phase += phaseForPixels(pixels);

  if (Math.abs(next.heading.x) > Math.abs(next.heading.y) * 0.45 && Math.abs(next.heading.x) > 0.001) {
    next.faceTo = next.heading.x < 0 ? -1 : 1;
  }
  next.face = stepFace(next.face, next.faceTo);

  if (next.goal && Math.hypot(next.goal.x - next.x, next.goal.y - next.y) <= ARRIVE) {
    next.x = next.goal.x;
    next.y = next.goal.y;
    const following = next.route.shift() ?? null;
    next.goal = following;
    if (!following) {
      next.speed = 0;
      next.heading = null;
    }
  } else if (next.goal && moved < 1e-5 && step > 1e-4) {
    next.goal = null;
    next.route = [];
    next.speed = 0;
    next.heading = null;
  }
  return next;
}
