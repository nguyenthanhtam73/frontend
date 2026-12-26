/**
 * Client-only motion for the shared lobby and the spa floor.
 * Positions stay in 0–1 world space. The screen draws them with transforms.
 * Server messages are unchanged; callers still send at the existing cap.
 */

import { LOBBY_WORLD } from "@/lib/mascot/game/lobby";

export const ZOOM_MIN = 0.6;
export const ZOOM_MAX = 2.5;
/** A jump this far in 0–1 world space is a respawn, not a step. Anything nearer is walked. */
export const REMOTE_SNAP_NORM = 0.35;
/** A server echo this far from the local player moves her there. */
export const LOCAL_ADOPT_NORM = 0.28;
/**
 * Seconds planned to reach each new point. Longer than the 0.45–0.6s between
 * server hops, so the next one arrives while she is still walking.
 */
export const REMOTE_HORIZON_S = 0.9;
/** How long a figure that left the screen keeps its place, to outlast a reconnect. */
export const REMOTE_MEMORY_MS = 90_000;

export type Point = { x: number; y: number };

export type Bounds = { minX: number; maxX: number; minY: number; maxY: number };

export type Obstacle = { x: number; y: number; rx: number; ry: number };

export type Camera = { x: number; y: number; scale: number };

/** Screen pixels the follow camera keeps clear. Zero on every side matches the old frame. */
export type CameraPad = { top: number; right: number; bottom: number; left: number };

function cameraPad(pad?: CameraPad): CameraPad {
  return { top: pad?.top ?? 0, right: pad?.right ?? 0, bottom: pad?.bottom ?? 0, left: pad?.left ?? 0 };
}

export type Walker = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  goal: Point | null;
  phase: number;
  squash: number;
  /** -1 faces left, 1 faces right. Smoothed, never zero. */
  face: number;
};

/** Plaza the feet may use. Same rectangle as `LOBBY_WORLD.walk`. */
export const LOBBY_BOUNDS: Bounds = LOBBY_WORLD.walk;

/**
 * Drawn fountain, not the centre of its texture.
 * The 400px frame has empty space at the top and left, so the stone rim
 * (opaque pixels, scale 0.7, anchor centre) runs about
 * x 0.455–0.567, y 0.453–0.566. Feet are the bottom of Bé Da's sprite,
 * so the blocked oval adds a margin past that rim and she cannot stand on the lip.
 */
export const LOBBY_FOUNTAIN: Obstacle = { x: 0.5113, y: 0.5094, rx: 0.078, ry: 0.08 };

/**
 * Walkable floor on the 1600×1000 room plate: below the bed, sofa, and tea table,
 * above the front plants. A screen with a low HUD line may stop short of maxY.
 */
export const SPA_BOUNDS: Bounds = { minX: 0.08, maxX: 0.92, minY: 0.665, maxY: 0.8 };

/**
 * Upright phones walk further toward the front of the rug, where their screen has room.
 * That far forward the sides stop short of the plate's corner plants.
 */
export const SPA_PHONE_BOUNDS: Bounds = { minX: 0.13, maxX: 0.87, minY: SPA_BOUNDS.minY, maxY: 0.96 };

/** Fallback mat in that same room box. The spa hook measures the real mat. */
export const SPA_MAT: Obstacle = { x: 0.5, y: 0.3, rx: 0.42, ry: 0.15 };

/**
 * The painted base of the shared DaDiary pot, not the whole plant. It ends above the
 * front row (y 0.74), so the main path passes in front of it without touching.
 */
export const SPA_TREE: Obstacle = { x: 0.458, y: 0.722, rx: 0.032, ry: 0.014 };
export const SPA_FURNITURE: readonly Obstacle[] = [SPA_TREE];

/** Push feet off the furniture ellipses (reuses rim math from the fountain). */
export function snapOutsideSpaFurniture(point: Point): Point {
  let next = point;
  for (const piece of SPA_FURNITURE) next = snapOutsideFountain(next, piece);
  return next;
}

const MAX_SPEED = 0.45;
const ACCEL = 2.4;
/** Tap walks reach the lobby pace in about a sixth of a second, like the private room. */
const PACE_ACCEL = 6;
/** The stick pushes off a little faster than it lets go. */
const STICK_ACCEL = 10;
const STICK_BRAKE = 14;
/** How fast lobby feet move across the screen. */
export const LOBBY_SCREEN_PX_PER_SEC = 90;

/** Normalized units per second so the feet cover `LOBBY_SCREEN_PX_PER_SEC` CSS pixels. */
export function lobbyWorldSpeed(worldPx: number, scale = 1): number {
  const span = Math.max(1, worldPx) * Math.max(0.05, scale);
  return LOBBY_SCREEN_PX_PER_SEC / span;
}

export function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

export function clampPoint(point: Point, bounds: Bounds): Point {
  return {
    x: clamp(point.x, bounds.minX, bounds.maxX),
    y: clamp(point.y, bounds.minY, bounds.maxY),
  };
}

/** Push feet that landed in the basin out to the near side of the rim. */
export function snapOutsideFountain(point: Point, obstacle: Obstacle = LOBBY_FOUNTAIN): Point {
  const nx = (point.x - obstacle.x) / obstacle.rx;
  const ny = (point.y - obstacle.y) / obstacle.ry;
  const dist = Math.hypot(nx, ny);
  if (dist >= 1) return point;
  if (dist < 1e-6) return { x: obstacle.x, y: obstacle.y + obstacle.ry * 1.04 };
  return {
    x: obstacle.x + (nx / dist) * obstacle.rx * 1.04,
    y: obstacle.y + (ny / dist) * obstacle.ry * 1.04,
  };
}

export function ellipseContains(point: Point, obstacle: Obstacle): boolean {
  const nx = (point.x - obstacle.x) / obstacle.rx;
  const ny = (point.y - obstacle.y) / obstacle.ry;
  return nx * nx + ny * ny < 1;
}

export function segmentHits(from: Point, to: Point, obstacle: Obstacle): boolean {
  for (let i = 1; i <= 8; i += 1) {
    const t = i / 8;
    if (ellipseContains({ x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t }, obstacle)) {
      return true;
    }
  }
  return false;
}

/** A point on the way to `goal` that does not cross the obstacle. */
export function steerGoal(from: Point, goal: Point, obstacle: Obstacle, bounds: Bounds): Point {
  const target = clampPoint(goal, bounds);
  if (!segmentHits(from, target, obstacle) && !ellipseContains(target, obstacle)) return target;
  const pads = [
    { x: -1.7, y: 0 },
    { x: 1.7, y: 0 },
    { x: 0, y: -1.7 },
    { x: 0, y: 1.7 },
    { x: -1.35, y: -1.35 },
    { x: 1.35, y: -1.35 },
    { x: -1.35, y: 1.35 },
    { x: 1.35, y: 1.35 },
  ]
    .map((pad) =>
      clampPoint(
        { x: obstacle.x + pad.x * obstacle.rx, y: obstacle.y + pad.y * obstacle.ry },
        bounds,
      ),
    )
    .filter((via) => !ellipseContains(via, obstacle) && !segmentHits(from, via, obstacle));
  const cost = (via: Point) =>
    Math.hypot(from.x - via.x, from.y - via.y) + Math.hypot(target.x - via.x, target.y - via.y);
  const clear = pads.filter((via) => !segmentHits(via, target, obstacle));
  const pool = (clear.length > 0 ? clear : pads).sort((a, b) => cost(a) - cost(b));
  const via = pool[0];
  if (via) return via;
  const sx = Math.sign(from.x - obstacle.x) || 1;
  const sy = Math.sign(from.y - obstacle.y) || 1;
  return clampPoint(
    { x: obstacle.x + sx * obstacle.rx * 1.7, y: obstacle.y + sy * obstacle.ry * 1.7 },
    bounds,
  );
}

function approach(current: number, target: number, dt: number, rate: number): number {
  return current + (target - current) * (1 - Math.exp(-rate * dt));
}

export function createWalker(at: Point): Walker {
  return { x: at.x, y: at.y, vx: 0, vy: 0, goal: null, phase: 0, squash: 1, face: 1 };
}

/**
 * Ease toward the goal. Speed ramps up, then down near the point, and the
 * step never passes the steered goal. Reduced motion snaps.
 */
export function stepWalker(
  walker: Walker,
  dt: number,
  obstacle: Obstacle | null,
  bounds: Bounds,
  reduced: boolean,
  speed = MAX_SPEED,
  ease = false,
): Walker {
  const safeDt = Math.min(0.05, Math.max(0, dt));
  if (!walker.goal) {
    return {
      ...walker,
      vx: 0,
      vy: 0,
      squash: approach(walker.squash, 1, safeDt, 10),
      phase: walker.phase + safeDt * 1.4,
    };
  }
  const lobbyPace = ease;
  const goal = obstacle
    ? steerGoal(walker, walker.goal, obstacle, bounds)
    : clampPoint(walker.goal, bounds);
  const dx = goal.x - walker.x;
  const dy = goal.y - walker.y;
  const dist = Math.hypot(dx, dy);
  if (reduced || dist < (lobbyPace ? 0.002 : 0.008)) {
    const face = dx < -0.004 ? -1 : dx > 0.004 ? 1 : walker.face || 1;
    const real = clampPoint(walker.goal, bounds);
    const arrived = Math.hypot(real.x - goal.x, real.y - goal.y) < 0.02;
    return {
      ...walker,
      x: goal.x,
      y: goal.y,
      vx: 0,
      vy: 0,
      squash: 1,
      face,
      goal: arrived ? null : walker.goal,
    };
  }
  const easeDist = lobbyPace ? Math.max(0.02, (72 * speed) / LOBBY_SCREEN_PX_PER_SEC) : 0.18;
  const arrive = Math.min(1, dist / easeDist);
  const pace = speed * Math.max(lobbyPace ? 0.1 : 0.22, arrive);
  const blend = 1 - Math.exp(-(lobbyPace ? PACE_ACCEL : ACCEL) * safeDt);
  let vx = walker.vx + ((dx / dist) * pace - walker.vx) * blend;
  let vy = walker.vy + ((dy / dist) * pace - walker.vy) * blend;
  let nx = walker.x + vx * safeDt;
  let ny = walker.y + vy * safeDt;
  if (vx * (goal.x - nx) + vy * (goal.y - ny) < 0) {
    if (lobbyPace) {
      const step = Math.min(dist, Math.max(0, pace) * safeDt);
      nx = walker.x + (dx / dist) * step;
      ny = walker.y + (dy / dist) * step;
    } else {
      nx = goal.x;
      ny = goal.y;
    }
    vx = 0;
    vy = 0;
  }
  if (obstacle && ellipseContains({ x: nx, y: ny }, obstacle)) {
    const ox = (nx - obstacle.x) / obstacle.rx;
    const oy = (ny - obstacle.y) / obstacle.ry;
    const len = Math.hypot(ox, oy) || 1;
    nx = obstacle.x + (ox / len) * obstacle.rx * 1.04;
    ny = obstacle.y + (oy / len) * obstacle.ry * 1.04;
    vx *= 0.35;
    vy *= 0.35;
  }
  const placed = clampPoint({ x: nx, y: ny }, bounds);
  const moving = Math.hypot(vx, vy) > 0.02;
  const phase = walker.phase + (moving ? safeDt * (ease ? Math.PI * 2 : 11 * (speed / MAX_SPEED)) : 0);
  const squash = reduced
    ? 1
    : approach(walker.squash, moving ? 1 + Math.sin(phase) * 0.04 : 1, safeDt, moving ? 16 : 10);
  const wantFace = vx < -0.012 ? -1 : vx > 0.012 ? 1 : walker.face || 1;
  const face = reduced ? wantFace : approach(walker.face || wantFace, wantFace, safeDt, 9);
  const atGoal = Math.hypot(walker.goal.x - placed.x, walker.goal.y - placed.y) < 0.014 && Math.hypot(vx, vy) < 0.04;
  return {
    x: placed.x,
    y: placed.y,
    vx: atGoal ? 0 : vx,
    vy: atGoal ? 0 : vy,
    goal: atGoal ? null : walker.goal,
    phase,
    squash,
    face: face === 0 ? wantFace : face,
  };
}

/** Gap kept between the feet and a furniture rim while gliding along it. */
const SLIDE_RIM = 1.02;
/** Below this share of the push lying along the rim, the push counts as dead centre. */
const HEAD_ON = 0.2;

/** Angle of a point round a piece, measured as if the piece were a circle. */
function rimAngle(point: Point, piece: Obstacle): number {
  return Math.atan2((point.y - piece.y) / piece.ry, (point.x - piece.x) / piece.rx);
}

/**
 * Turn a step that would enter `piece` into the same length of travel along its rim.
 * A tap walk goes the short way round to its `goal`, so it never changes its mind.
 * A stick push goes the way it already leans; a dead-centre one is nudged toward the
 * front of the room, or sideways when pushing up or down, so holding a direction
 * always carries her past instead of pinning her.
 */
export function slideAround(from: Point, to: Point, piece: Obstacle, bounds: Bounds, goal?: Point): Point {
  if (!ellipseContains(to, piece)) return to;
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy);
  if (length === 0) return clampPoint(snapOutsideFountain(to, piece), bounds);
  const theta = rimAngle(from, piece);
  const tx = -piece.rx * Math.sin(theta);
  const ty = piece.ry * Math.cos(theta);
  const reach = Math.hypot(tx, ty);
  const lean = (dx * tx + dy * ty) / (length * reach);
  const nudge = Math.abs(dx) > Math.abs(dy) ? ty : tx * (from.x < piece.x ? -1 : 1);
  const round = goal ? Math.sin(rimAngle(goal, piece) - theta) : 0;
  const turn = Math.sign(round || (Math.abs(lean) > HEAD_ON ? lean : nudge)) || 1;
  // The other side is for a floor edge that closes the first one.
  for (const side of [turn, -turn]) {
    const angle = theta + (side * length) / reach;
    const at = clampPoint(
      {
        x: piece.x + Math.cos(angle) * piece.rx * SLIDE_RIM,
        y: piece.y + Math.sin(angle) * piece.ry * SLIDE_RIM,
      },
      bounds,
    );
    if (!ellipseContains(at, piece)) return at;
  }
  return from;
}

function slideFurniture(from: Walker, next: Walker, bounds: Bounds, goal?: Point): Walker {
  let at: Point = next;
  for (const piece of SPA_FURNITURE) at = slideAround(from, at, piece, bounds, goal);
  return at === next ? next : { ...next, x: at.x, y: at.y };
}

/**
 * Thumbstick step in the spa. The velocity keeps following the stick while the feet
 * glide round the pot, so the glide runs at walking pace.
 */
export function stepSpaStick(
  walker: Walker,
  dt: number,
  dir: Point & { magnitude?: number },
  mat: Obstacle,
  bounds: Bounds,
  reduced: boolean,
  speed: number,
): Walker {
  return slideFurniture(walker, stepWalkerAnalog(walker, dt, dir, mat, bounds, reduced, speed), bounds);
}

/** One step of a tap walk in the spa. The tapped goal outlives any detour round the pot. */
export function stepSpaWalker(
  walker: Walker,
  dt: number,
  mat: Obstacle,
  bounds: Bounds,
  reduced: boolean,
  speed: number,
): Walker {
  const goal = walker.goal;
  if (!goal) return stepWalker(walker, dt, mat, bounds, reduced, speed, true);
  const headed = { ...walker, goal: steerGoal(walker, goal, mat, bounds) };
  const next = slideFurniture(walker, stepWalker(headed, dt, mat, bounds, reduced, speed, true), bounds, goal);
  const end = clampPoint(goal, bounds);
  const arrived = Math.hypot(end.x - next.x, end.y - next.y) < 0.014;
  return { ...next, goal: arrived ? null : goal };
}

/**
 * Analog thumbstick drive. `dir` is normalized with magnitude 0…1 (after deadzone).
 * Y negative walks up on the screen (smaller world y). A released stick
 * (magnitude 0) coasts to a stop instead of freezing mid-step.
 */
export function stepWalkerAnalog(
  walker: Walker,
  dt: number,
  dir: Point & { magnitude?: number },
  obstacle: Obstacle | null,
  bounds: Bounds,
  reduced: boolean,
  speed = MAX_SPEED,
): Walker {
  const safeDt = Math.min(0.05, Math.max(0, dt));
  const mag = dir.magnitude ?? Math.hypot(dir.x, dir.y);
  const held = mag >= 1e-4;
  const len = Math.hypot(dir.x, dir.y) || 1;
  const pace = held ? speed * Math.min(1, mag) : 0;
  const rate = held ? STICK_ACCEL : STICK_BRAKE;
  let vx = approach(walker.vx, (dir.x / len) * pace, safeDt, rate);
  let vy = approach(walker.vy, (dir.y / len) * pace, safeDt, rate);
  if (reduced || (!held && Math.hypot(vx, vy) < speed * 0.1)) {
    return {
      ...walker,
      vx: 0,
      vy: 0,
      goal: null,
      squash: approach(walker.squash, 1, safeDt, 10),
      phase: walker.phase + safeDt * 1.4,
    };
  }
  let nx = walker.x + vx * safeDt;
  let ny = walker.y + vy * safeDt;
  if (obstacle && ellipseContains({ x: nx, y: ny }, obstacle)) {
    const ox = (nx - obstacle.x) / obstacle.rx;
    const oy = (ny - obstacle.y) / obstacle.ry;
    const rim = Math.hypot(ox, oy) || 1;
    nx = obstacle.x + (ox / rim) * obstacle.rx * 1.04;
    ny = obstacle.y + (oy / rim) * obstacle.ry * 1.04;
    vx *= 0.35;
    vy *= 0.35;
  }
  const placed = clampPoint({ x: nx, y: ny }, bounds);
  if (placed.x !== nx) vx = 0;
  if (placed.y !== ny) vy = 0;
  const moving = Math.hypot(vx, vy) > 0.02;
  const phase = walker.phase + (moving ? safeDt * Math.PI * 2 : 0);
  const squash = approach(walker.squash, moving ? 1 + Math.sin(phase) * 0.04 : 1, safeDt, moving ? 16 : 10);
  const wantFace = vx < -0.012 ? -1 : vx > 0.012 ? 1 : walker.face || 1;
  const face = approach(walker.face || wantFace, wantFace, safeDt, 9);
  return {
    x: placed.x,
    y: placed.y,
    vx,
    vy,
    goal: null,
    phase,
    squash,
    face: face === 0 ? wantFace : face,
  };
}

/** True while a released stick still has speed to brake off. */
export function isCoasting(walker: Walker): boolean {
  return !walker.goal && (walker.vx !== 0 || walker.vy !== 0);
}

/** Where someone else is drawn, and how they are walking to the last server point. */
export type RemoteMotion = {
  x: number;
  y: number;
  /** World units per second. Both zero while standing. */
  vx: number;
  vy: number;
  toX: number;
  toY: number;
  /** Layout pixels per second planned for the current stretch. */
  pace: number;
  face: -1 | 1;
  /** Last facing the server reported. */
  said: -1 | 1;
  /** When this motion was last advanced. */
  at: number;
  /** When this figure was last on screen. */
  seen: number;
  /** Hall or room the position belongs to. */
  scope: string | number;
};

export type RemoteBook = Map<string, RemoteMotion>;

export type RemoteTarget = { x: number; y: number; facing?: "left" | "right" };

export type RemoteFrame = {
  now: number;
  worldW: number;
  worldH: number;
  reduced: boolean;
  scope?: string | number;
};

/** Slow enough not to outrun a companion's stroll on the smallest world. */
const REMOTE_MIN_PX_PER_SEC = 12;
/** Catch-up pace is the larger of these: screen pixels, or a share of the world. */
const REMOTE_BRISK_PX_PER_SEC = LOBBY_SCREEN_PX_PER_SEC * 1.6;
const REMOTE_BRISK_WORLD_PER_SEC = 0.085;
/** She eases off over the last quarter second of a walk. */
const REMOTE_BRAKE_S = 0.25;
/** How quickly velocity turns toward the wanted one. At least 4 / brake, so a stop does not overshoot. */
const REMOTE_STEER = 16;
/** A longer gap between frames is a pause, not a distance to make up at once. Slow frames stay under it. */
const REMOTE_PAUSE_S = 0.25;
const REMOTE_RESUME_STEP_S = 0.05;
/** Sideways speed needed to turn round, in pixels per second and as a share of the walk. */
const FACE_PX_PER_SEC = 6;
const FACE_SHARE = 0.35;

export function isRemoteWalking(motion: RemoteMotion): boolean {
  return motion.vx !== 0 || motion.vy !== 0;
}

function advanceRemote(motion: RemoteMotion, now: number, worldW: number, worldH: number): void {
  const gap = Math.max(0, (now - motion.at) / 1000);
  let left = gap > REMOTE_PAUSE_S ? REMOTE_RESUME_STEP_S : gap;
  motion.at = now;
  while (left > 1e-6) {
    const dt = Math.min(left, 1 / 60);
    left -= dt;
    const dx = (motion.toX - motion.x) * worldW;
    const dy = (motion.toY - motion.y) * worldH;
    const remaining = Math.hypot(dx, dy);
    const want = Math.max(REMOTE_MIN_PX_PER_SEC, motion.pace * Math.min(1, remaining / (motion.pace * REMOTE_BRAKE_S || 1)));
    const k = 1 - Math.exp(-REMOTE_STEER * dt);
    let vx = motion.vx * worldW;
    let vy = motion.vy * worldH;
    if (remaining > 0) {
      vx += ((dx / remaining) * want - vx) * k;
      vy += ((dy / remaining) * want - vy) * k;
    }
    if (remaining <= Math.max(0.5, want * dt) || (vx * dx + vy * dy) * dt >= remaining * remaining) {
      motion.x = motion.toX;
      motion.y = motion.toY;
      motion.vx = 0;
      motion.vy = 0;
      return;
    }
    motion.x += (vx * dt) / worldW;
    motion.y += (vy * dt) / worldH;
    motion.vx = vx / worldW;
    motion.vy = vy / worldH;
    if (Math.abs(vx) > Math.max(FACE_PX_PER_SEC, Math.hypot(vx, vy) * FACE_SHARE)) motion.face = vx < 0 ? -1 : 1;
  }
}

/**
 * Advances one remote figure to `now` and returns it. A new server point keeps
 * her position and velocity and only changes where she heads and how fast. She
 * is placed outright when first seen, in a new scope, on a respawn-sized jump,
 * or when motion is reduced.
 */
export function followRemote(book: RemoteBook, id: string, target: RemoteTarget, frame: RemoteFrame): RemoteMotion {
  const { now, reduced, scope = 0 } = frame;
  const worldW = Math.max(1, frame.worldW);
  const worldH = Math.max(1, frame.worldH);
  const said = target.facing === "left" ? -1 : target.facing === "right" ? 1 : null;
  let motion = book.get(id);
  const jump = motion ? Math.hypot(target.x - motion.x, target.y - motion.y) : 0;
  if (!motion || motion.scope !== scope || reduced || jump >= REMOTE_SNAP_NORM) {
    const face = said ?? motion?.face ?? 1;
    motion = { x: target.x, y: target.y, vx: 0, vy: 0, toX: target.x, toY: target.y, pace: 0, face, said: face, at: now, seen: now, scope };
    book.set(id, motion);
    return motion;
  }
  if (Math.hypot(target.x - motion.toX, target.y - motion.toY) > 0.0008) {
    motion.toX = target.x;
    motion.toY = target.y;
    const gap = Math.hypot((target.x - motion.x) * worldW, (target.y - motion.y) * worldH);
    const brisk = Math.max(REMOTE_BRISK_PX_PER_SEC, REMOTE_BRISK_WORLD_PER_SEC * worldW);
    motion.pace = clamp(gap / REMOTE_HORIZON_S, REMOTE_MIN_PX_PER_SEC, brisk);
  }
  advanceRemote(motion, now, worldW, worldH);
  if (said != null && said !== motion.said) {
    motion.said = said;
    if (!isRemoteWalking(motion)) motion.face = said;
  }
  motion.seen = now;
  return motion;
}

/** Drops figures that have been gone longer than a reconnect takes. Call after following everyone present. */
export function forgetRemotes(book: RemoteBook, now: number): void {
  for (const [id, motion] of book) {
    if (now - motion.seen > REMOTE_MEMORY_MS) book.delete(id);
  }
}

/**
 * Local feet win. A server echo is applied before the player has walked,
 * or when it is far enough to be a different place. A stale nearby echo is ignored.
 */
export function adoptServerPoint(local: Point, server: Point, owned: boolean): Point {
  if (!owned) return { x: server.x, y: server.y };
  if (Math.hypot(server.x - local.x, server.y - local.y) >= LOCAL_ADOPT_NORM) return { x: server.x, y: server.y };
  return local;
}

export function zoomAt(camera: Camera, factor: number, focusX: number, focusY: number, min = ZOOM_MIN): Camera {
  const scale = clamp(camera.scale * factor, min, ZOOM_MAX);
  const k = scale / camera.scale;
  return {
    x: focusX - (focusX - camera.x) * k,
    y: focusY - (focusY - camera.y) * k,
    scale,
  };
}

/** Keep the scaled world covering the frame, or center it when it is smaller. */
export function clampCamera(
  camera: Camera,
  viewW: number,
  viewH: number,
  worldW: number,
  worldH: number,
  pad?: CameraPad,
): Camera {
  const p = cameraPad(pad);
  const width = worldW * camera.scale;
  const height = worldH * camera.scale;
  let x = camera.x;
  let y = camera.y;
  if (width + p.left + p.right <= viewW) x = p.left + (viewW - p.left - p.right - width) / 2;
  else x = clamp(x, viewW - p.right - width, p.left);
  if (height + p.top + p.bottom <= viewH) y = p.top + (viewH - p.top - p.bottom - height) / 2;
  else y = clamp(y, viewH - p.bottom - height, p.top);
  return { x, y, scale: camera.scale };
}

export function screenToWorld(screenX: number, screenY: number, camera: Camera): Point {
  return { x: (screenX - camera.x) / camera.scale, y: (screenY - camera.y) / camera.scale };
}

/** Ease the camera toward Bé Da. Panning turns this off until the next walk. */
export function followCamera(
  camera: Camera,
  playerX: number,
  playerY: number,
  viewW: number,
  viewH: number,
  worldW: number,
  worldH: number,
  dt: number,
  follow: boolean,
  pad?: CameraPad,
): Camera {
  if (!follow) return camera;
  const p = cameraPad(pad);
  const anchorX = p.left + (viewW - p.left - p.right) * 0.5;
  const anchorY = p.top + (viewH - p.top - p.bottom) * 0.46;
  const tx = anchorX - playerX * worldW * camera.scale;
  const ty = anchorY - playerY * worldH * camera.scale;
  const k = 1 - Math.exp(-3.2 * Math.min(0.05, Math.max(0, dt)));
  return { ...camera, x: camera.x + (tx - camera.x) * k, y: camera.y + (ty - camera.y) * k };
}

/**
 * Pixi `Ticker.deltaTime` is 1 at the target 60fps (`elapsedMS * Ticker.targetFPMS`).
 * https://pixijs.com/8.x/guides/components/application/ticker-plugin
 * Convert that scalar to seconds and drop a hitch longer than one slow frame.
 */
export function secondsFromDeltaTime(deltaTime: number): number {
  if (!Number.isFinite(deltaTime) || deltaTime <= 0) return 0;
  return Math.min(0.05, deltaTime / 60);
}

/**
 * Feet further down the screen draw later. Equal heights stay in caller order.
 * Pixi sorts these with `sortableChildren` + `zIndex`.
 * https://pixijs.com/8.x/guides/concepts/scene-graph
 */
export function depthRank(y: number): number {
  if (!Number.isFinite(y)) return 0;
  return Math.round(y * 10000);
}

/** Whole pixels so a moving camera does not shimmer the sprite. */
export function pixelSnap(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round(value);
}

export function viewportFrame(
  camera: Camera,
  viewW: number,
  viewH: number,
  worldW: number,
  worldH: number,
): { left: number; top: number; width: number; height: number } {
  const width = clamp(viewW / (camera.scale * worldW), 0.05, 1);
  const height = clamp(viewH / (camera.scale * worldH), 0.05, 1);
  const left = clamp(-camera.x / (camera.scale * worldW), 0, 1 - width);
  const top = clamp(-camera.y / (camera.scale * worldH), 0, 1 - height);
  return { left, top, width, height };
}
