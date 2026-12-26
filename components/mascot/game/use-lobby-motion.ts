"use client";

import { useLayoutEffect, useRef } from "react";

import { ensureDomMoveDest, paintDomMoveDest } from "@/lib/mascot/game/dom-move-destination";
import { hasWalkGoal } from "@/lib/mascot/game/move-destination";
import {
  LOBBY_SOLVE_INTERVAL_MS,
  LOBBY_WORLD,
  lobbyMinScale,
  lobbyChromePad,
  lobbyExclusionZones,
  lobbyFigureBox,
  lobbyStackZ,
  screenBoxesOverlap,
  nudgeLobbyLabels,
  solveLobbyCells,
  type LobbySeatInput,
  type ScreenBox,
} from "@/lib/mascot/game/lobby";
import {
  clampSpaCamera,
  coverSpaRoom,
  framePhoneSpaRoom,
  isSpaPhoneFrame,
  SPA_PHONE_ZOOM_MIN,
  spaCameraTarget,
  spaWalkBounds,
  restoreTreeStatusPill,
  spaTreePotPaintRect,
  SPA_NAME_FEET_GAP_PX,
  spaFeetLine,
  spaNameRoom,
  waterPillShift,
  SPA_DEFAULT_SPAWN,
  type SpaFrame,
  soloNameHug,
  SPA_TAG_MAX_PX,
  placeSpaNameLabels,
  shownNameLabelIds,
  spaStackZ,
} from "@/lib/mascot/game/spa-room";
import { readSpaPosition, walkableSpaPoint, writeSpaPosition, type SpaMemory } from "@/lib/mascot/game/spa-position";
import {
  LOBBY_BOUNDS,
  LOBBY_FOUNTAIN,
  adoptServerPoint,
  clampCamera,
  clampPoint,
  createWalker,
  ellipseContains,
  followCamera,
  planRemoteGlide,
  lobbyWorldSpeed,
  sampleGlide,
  screenToWorld,
  snapOutsideSpaFurniture,
  stepSpaStick,
  stepSpaWalker,
  stepWalker,
  stepWalkerAnalog,
  isCoasting,
  zoomAt,
  type Camera,
  type Glide,
  type Obstacle,
} from "@/lib/mascot/game/walk";
import type { JoystickDrive } from "@/lib/mascot/game/virtual-joystick";
import {
  joystickMoveDue,
  joystickReleaseDelay,
} from "@/lib/mascot/game/joystick-presence";
import { ZERO_JOYSTICK_DRIVE } from "@/lib/mascot/game/virtual-joystick";
import { lobbyFollowOnJoystick, lobbyFollowOnWalkTap } from "@/lib/mascot/game/lobby-camera";
import { createFollowDriver, type FollowPoint } from "@/lib/mascot/game/lobby-follow";
import { GAIT_FIGURE_PX, createGait, stepGait, type Gait } from "@/lib/mascot/game/gait";
import { setGaitVars } from "@/lib/mascot/game/stride";

const HOLD_MS = 280;
const PAN_PX = 10;
/** Drag inertia, matching the lobby viewport's decelerate. */
const SPA_FLING_FRICTION = 0.95;
/** px per second below which a fling stops. */
const SPA_FLING_MIN = 15;
const SPA_TREE_STATUS_MAX_PX = 160;
const SPA_PHONE_TREE_STATUS_MAX_PX = 210;

type ActorSpot = {
  id: string;
  x: number;
  y: number;
  sample: boolean;
  facing: "left" | "right";
  nickname?: string;
};

function reducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Footprints stay off when motion is reduced or the device is small. Bob still plays. */
function liteMotion(): boolean {
  if (reducedMotion()) return true;
  const cores = navigator.hardwareConcurrency;
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  return (typeof cores === "number" && cores > 0 && cores <= 4) || (typeof memory === "number" && memory > 0 && memory <= 2);
}

function screenFigure(
  x: number,
  y: number,
  nickname: string,
  ms: number | undefined,
  cam: { x: number; y: number; scale: number },
  worldW: number,
  worldH: number,
): ScreenBox {
  const world = lobbyFigureBox(x, y, nickname, worldW, worldH, ms);
  const scale = cam.scale;
  return {
    left: cam.x + world.left * scale,
    top: cam.y + world.top * scale,
    right: cam.x + world.right * scale,
    bottom: cam.y + world.bottom * scale,
  };
}

/** Live people keep their synced spot. Sample visitors move, so they do not fade the controls. */
function fadeCoveredControls(frame: HTMLElement, bodies: readonly ScreenBox[], viewW: number, viewH: number) {
  const root = frame.closest(".beda-game") ?? frame;
  const zones = lobbyExclusionZones(viewW, viewH);
  const zoom = zones[1];
  const hud: ScreenBox = { left: 0, top: 0, right: viewW, bottom: 64 };
  const hit = (zone: ScreenBox | undefined) => !!zone && bodies.some((body) => screenBoxesOverlap(body, zone, 0));
  root.querySelector(".beda-zoom")?.classList.toggle("is-clear", hit(zoom));
  root.querySelector(".beda-hud")?.classList.toggle("is-clear", hit(hud));
}

function lobbySheetOpen(frame: HTMLElement): boolean {
  return !!frame.closest(".beda-game")?.querySelector(
    ".beda-care-sheet, .beda-routine-overlay, .beda-sheet, .beda-chest",
  );
}

function placeLobby(el: HTMLElement, x: number, y: number, worldW: number, worldH: number, size: number) {
  el.dataset.homeMx = String(x * worldW);
  el.dataset.homeMy = String(y * worldH);
  el.style.setProperty("--mx", `${x * worldW}px`);
  el.style.setProperty("--my", `${y * worldH}px`);
  el.style.setProperty("--ms", String(size));
  el.style.zIndex = String(lobbyStackZ(y));
}

const gaits = new WeakMap<HTMLElement, Gait>();

/** Writes one stride frame for the Bé Da whose feet are now at `x`/`y` layout pixels. */
function drawStride(
  root: HTMLElement,
  input: { x: number; y: number; dt: number; face: number; reduced: boolean },
): { moving: boolean; planted: "l" | "r" } | null {
  const stride = root.querySelector<HTMLElement>(".beda-stride");
  if (!stride) return null;
  let gait = gaits.get(root);
  if (!gait) {
    gait = createGait();
    gaits.set(root, gait);
  }
  const face = input.face < 0 ? -1 : 1;
  const frame = stepGait(gait, { ...input, face, figureWidth: stride.clientWidth || GAIT_FIGURE_PX });
  // On the figure, not the person: the person's own transform also reads `--sy`.
  setGaitVars(stride.style, frame);
  stride.style.setProperty("--face-x", String(face));
  root.style.setProperty("--shadow", frame.shadow.toFixed(3));
  root.dataset.face = face < 0 ? "left" : "right";
  root.dataset.stepping = frame.stepping ? "1" : "0";
  const moving = frame.stepping && gait.settle === 0;
  root.dataset.moving = moving ? "1" : "0";
  return { moving, planted: frame.planted };
}

function stampFootprint(world: HTMLElement, root: HTMLElement, x: number, y: number, planted: "l" | "r") {
  if (root.dataset.plant === planted) return;
  root.dataset.plant = planted;
  const foot = document.createElement("i");
  foot.className = "beda-foot";
  foot.style.left = `calc(${x * 100}% + ${planted === "r" ? 7 : -7}px)`;
  foot.style.top = `${y * 100}%`;
  world.appendChild(foot);
  foot.addEventListener("animationend", () => foot.remove(), { once: true });
}

/**
 * Draws the lobby with transforms: eased local walking, gliding guests,
 * and a camera that zooms around the fingers or the cursor.
 */
export function useLobbyMotion(input: {
  frameRef: React.RefObject<HTMLDivElement | null>;
  worldRef: React.RefObject<HTMLDivElement | null>;
  you: { x: number; y: number; nickname?: string };
  actors: readonly ActorSpot[];
  onWalk: (x: number, y: number, pace?: "walk" | "idle") => void;
  onEmptyTap?: () => void;
  stickRef?: React.RefObject<JoystickDrive>;
  /** Where «Đi dạo cùng» wants the player now. Null when not following. */
  getFollow?: () => FollowPoint | null;
  /** A tap, drag, or joystick walk. It ends follow mode. */
  onManualWalk?: () => void;
  /** The Pixi shell owns the lobby loop when this is false. */
  enabled?: boolean;
  /** Live lobby: wait for hello before booting the camera on the provisional spawn. */
  spawnSettled?: boolean;
}) {
  const youProp = useRef(input.you);
  const actorsProp = useRef(input.actors);
  const onWalk = useRef(input.onWalk);
  const onEmptyTap = useRef(input.onEmptyTap);
  const stickProp = useRef(input.stickRef);
  const followProp = useRef(input.getFollow);
  const manualProp = useRef(input.onManualWalk);
  followProp.current = input.getFollow;
  manualProp.current = input.onManualWalk;
  const spawnProp = useRef(input.spawnSettled !== false);
  youProp.current = input.you;
  actorsProp.current = input.actors;
  onWalk.current = input.onWalk;
  onEmptyTap.current = input.onEmptyTap;
  stickProp.current = input.stickRef;
  spawnProp.current = input.spawnSettled !== false;

  const api = useRef({
    panBy(dx: number, dy: number, user?: boolean) {
      void dx;
      void dy;
      void user;
    },
    zoomBy(factor: number) {
      void factor;
    },
    recenter() {},
    focus(x: number, y: number) {
      void x;
      void y;
    },
  });

  useLayoutEffect(() => {
    if (input.enabled === false) return;
    const frame = input.frameRef.current;
    const world = input.worldRef.current;
    if (!frame || !world) return;

    let cam: Camera = { x: 0, y: 0, scale: 1 };
    let follow = true;
    let pull = false;
    let reduced = reducedMotion();
    let lite = liteMotion();
    const walker = createWalker(youProp.current);
    const glides = new Map<string, Glide>();
    const glideTargets = new Map<string, { x: number; y: number }>();
    const sampleGlides = new Map<string, Glide>();
    const moveDest = ensureDomMoveDest(world);
    let destAnchor: { x: number; y: number } | null = null;
    let rippleKey = 0;
    const syncMoveDest = (replay?: boolean) => {
      if (replay) rippleKey += 1;
      const point = destAnchor && (hasWalkGoal(walker.goal) || queuedAim) ? destAnchor : null;
      paintDomMoveDest(moveDest, point, { reduced, rippleKey: replay ? rippleKey : undefined });
    };
    let lastSend = -1;
    let sentMoving = false;
    let stickHeld = false;
    let releaseTimer = 0;
    let last = performance.now();
    let frameId = 0;
    let lastSolve = -LOBBY_SOLVE_INTERVAL_MS;
    let lastSolveKey = "";
    let bootedCamera = false;

    const pointers = new Map<number, { x: number; y: number }>();
    let downPoint = { x: 0, y: 0 };
    let gesture: "pending" | "pan" | "follow" = "pending";
    let pinch: { dist: number; x: number; y: number } | null = null;

    const viewSize = () => ({
      w: frame.clientWidth,
      h: frame.clientHeight,
      worldW: world.offsetWidth || 1,
      worldH: world.offsetHeight || 1,
    });

    const chromePad = () => lobbyChromePad(viewSize().w);

    const applyCamera = () => {
      const { w, h, worldW, worldH } = viewSize();
      cam = clampCamera(cam, w, h, worldW, worldH, chromePad());
      world.style.transform = `translate3d(${cam.x}px, ${cam.y}px, 0) scale(${cam.scale})`;
      frame.style.setProperty("--beda-zoom", String(cam.scale));
    };

    const tapBlocked = (clientX: number, clientY: number) => {
      const box = frame.getBoundingClientRect();
      const sx = clientX - box.left;
      const sy = clientY - box.top;
      return lobbyExclusionZones(box.width, box.height).some(
        (zone) => sx >= zone.left && sx <= zone.right && sy >= zone.top && sy <= zone.bottom,
      );
    };

    const goalClearsChrome = (point: { x: number; y: number }) => {
      const size = viewSize();
      const pad = chromePad();
      const settled = clampCamera(
        {
          x: pad.left + (size.w - pad.left - pad.right) * 0.5 - point.x * size.worldW * cam.scale,
          y: pad.top + (size.h - pad.top - pad.bottom) * 0.46 - point.y * size.worldH * cam.scale,
          scale: cam.scale,
        },
        size.w,
        size.h,
        size.worldW,
        size.worldH,
        pad,
      );
      const width = Math.max(84 * 1.2, 120);
      const height = width * 1.45 + 22;
      const cx = settled.x + point.x * size.worldW * cam.scale;
      const feet = settled.y + point.y * size.worldH * cam.scale;
      const body = { left: cx - width / 2, top: feet - height, right: cx + width / 2, bottom: feet + 8 };
      return !lobbyExclusionZones(size.w, size.h).some((zone) => screenBoxesOverlap(body, zone, 4));
    };

    const toLobby = (clientX: number, clientY: number) => {
      if (tapBlocked(clientX, clientY)) return null;
      const box = frame.getBoundingClientRect();
      const worldPt = screenToWorld(clientX - box.left, clientY - box.top, cam);
      const { worldW, worldH } = viewSize();
      const depth = worldPt.y / worldH;
      if (depth < LOBBY_WORLD.walk.minY) return null;
      let point = clampPoint({ x: worldPt.x / worldW, y: depth }, LOBBY_BOUNDS);
      if (ellipseContains(point, LOBBY_FOUNTAIN)) {
        point = clampPoint(
          {
            x: LOBBY_FOUNTAIN.x + Math.sign(point.x - LOBBY_FOUNTAIN.x || 1) * LOBBY_FOUNTAIN.rx * 1.15,
            y: LOBBY_FOUNTAIN.y + Math.sign(point.y - LOBBY_FOUNTAIN.y || 1) * LOBBY_FOUNTAIN.ry * 1.15,
          },
          LOBBY_BOUNDS,
        );
      }
      if (goalClearsChrome(point)) return point;
      for (let step = 1; step <= 10; step += 1) {
        for (const dy of [step * 0.025, -step * 0.025]) {
          const alt = clampPoint({ x: point.x, y: point.y + dy }, LOBBY_BOUNDS);
          if (goalClearsChrome(alt)) return alt;
        }
      }
      return null;
    };

    let lastAim = 0;
    let queuedAim: { x: number; y: number } | null = null;
    const follower = createFollowDriver();
    const takeOver = () => {
      follower.release();
      manualProp.current?.();
    };
    const aim = (clientX: number, clientY: number) => {
      const point = toLobby(clientX, clientY);
      if (!point) return;
      takeOver();
      destAnchor = point;
      syncMoveDest(true);
      const now = performance.now();
      queuedAim = point;
      if (now - lastAim < 150) return;
      lastAim = now;
      if (lobbyFollowOnWalkTap()) follow = true;
      walker.goal = queuedAim;
      queuedAim = null;
    };

    api.current.panBy = (dx, dy, user = true) => {
      if (dx === 0 && dy === 0) return;
      if (user) {
        follow = false;
        pull = false;
      }
      cam = { ...cam, x: cam.x + dx, y: cam.y + dy };
      applyCamera();
    };
    api.current.zoomBy = (factor) => {
      const { w, h, worldW, worldH } = viewSize();
      cam = zoomAt(cam, factor, w / 2, h / 2, lobbyMinScale(w, h, worldW, worldH));
      if (cam.scale > 1.05) follow = true;
      applyCamera();
    };
    api.current.recenter = () => {
      follow = true;
      pull = true;
    };
    api.current.focus = (x, y) => {
      follow = false;
      pull = false;
      const { w, h, worldW, worldH } = viewSize();
      const pad = chromePad();
      cam = {
        ...cam,
        x: pad.left + (w - pad.left - pad.right) * 0.5 - x * worldW * cam.scale,
        y: pad.top + (h - pad.top - pad.bottom) * 0.46 - y * worldH * cam.scale,
      };
      applyCamera();
    };

    const tick = (now: number) => {
      if (document.hidden) {
        frameId = 0;
        return;
      }
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (queuedAim && now - lastAim >= 150) {
        lastAim = now;
        if (lobbyFollowOnWalkTap()) follow = true;
        walker.goal = queuedAim;
        queuedAim = null;
        syncMoveDest();
      }
      if (lobbySheetOpen(frame)) {
        frameId = window.requestAnimationFrame(tick);
        return;
      }
      const size = viewSize();
      if (spawnProp.current && !bootedCamera) {
        const bootPad = chromePad();
        cam = clampCamera(
          {
            x:
              bootPad.left +
              (size.w - bootPad.left - bootPad.right) * 0.5 -
              youProp.current.x * size.worldW,
            y:
              bootPad.top +
              (size.h - bootPad.top - bootPad.bottom) * 0.46 -
              youProp.current.y * size.worldH,
            scale: 1,
          },
          size.w,
          size.h,
          size.worldW,
          size.worldH,
          bootPad,
        );
        applyCamera();
        follow = true;
        bootedCamera = true;
      }
      const speed = lobbyWorldSpeed(size.worldW || 1, cam.scale);
      const stick = stickProp.current?.current ?? ZERO_JOYSTICK_DRIVE;
      const stickMove = stick.active && stick.magnitude > 0;
      if (stickMove) takeOver();
      else if (spawnProp.current) {
        const order = follower.step(followProp.current?.() ?? null);
        if (order.kind === "go") {
          walker.goal = order.spot;
          queuedAim = null;
          destAnchor = null;
          follow = true;
        } else if (order.kind === "stop") {
          walker.goal = null;
        }
      }
      if (stickMove) {
        if (lobbyFollowOnJoystick(true)) follow = true;
        walker.goal = null;
        queuedAim = null;
        destAnchor = null;
        syncMoveDest();
        Object.assign(
          walker,
          stepWalkerAnalog(
            walker,
            dt,
            { x: stick.x, y: stick.y, magnitude: stick.magnitude },
            LOBBY_FOUNTAIN,
            LOBBY_BOUNDS,
            reduced,
            speed,
          ),
        );
      } else if (isCoasting(walker)) {
        Object.assign(walker, stepWalkerAnalog(walker, dt, { x: 0, y: 0, magnitude: 0 }, LOBBY_FOUNTAIN, LOBBY_BOUNDS, reduced, speed));
      } else {
        const stepped = stepWalker(walker, dt, LOBBY_FOUNTAIN, LOBBY_BOUNDS, false, speed, true);
        Object.assign(walker, stepped);
        if (!hasWalkGoal(walker.goal) && !queuedAim) destAnchor = null;
        syncMoveDest();
      }
      const wasStick = stickHeld;
      if (stickMove) {
        window.clearTimeout(releaseTimer);
        releaseTimer = 0;
        if (joystickMoveDue(now, lastSend)) {
          onWalk.current(walker.x, walker.y, "walk");
          lastSend = now;
          sentMoving = true;
        }
      } else if (walker.goal) {
        if (now - lastSend > 480) {
          onWalk.current(walker.x, walker.y, "walk");
          lastSend = now;
          sentMoving = true;
        }
      } else if (sentMoving) {
        if (wasStick && !stickMove) {
          const delay = joystickReleaseDelay(now, lastSend);
          if (delay <= 0) {
            onWalk.current(walker.x, walker.y, "idle");
            sentMoving = false;
            lastSend = now;
          } else {
            window.clearTimeout(releaseTimer);
            releaseTimer = window.setTimeout(() => {
              onWalk.current(walker.x, walker.y, "idle");
              sentMoving = false;
              lastSend = performance.now();
              releaseTimer = 0;
            }, delay);
          }
        } else if (!wasStick) {
          onWalk.current(walker.x, walker.y, "idle");
          sentMoving = false;
          lastSend = now;
        }
      }
      stickHeld = stickMove;
      if (follow) {
        cam = followCamera(
          cam,
          walker.x,
          walker.y,
          size.w,
          size.h,
          size.worldW,
          size.worldH,
          reduced ? 1 : dt,
          true,
          chromePad(),
        );
        pull = false;
      } else if (pull && !reduced) {
        const pad = chromePad();
        const tx = pad.left + (size.w - pad.left - pad.right) * 0.5 - walker.x * size.worldW * cam.scale;
        const ty = pad.top + (size.h - pad.top - pad.bottom) * 0.46 - walker.y * size.worldH * cam.scale;
        const k = 1 - Math.exp(-3.2 * dt);
        cam = { ...cam, x: cam.x + (tx - cam.x) * k, y: cam.y + (ty - cam.y) * k };
        if (Math.hypot(tx - cam.x, ty - cam.y) < 2) pull = false;
      }
      applyCamera();

      const youEl = world.querySelector<HTMLElement>("[data-lobby-you].beda-pose");
      if (youEl && spawnProp.current) {
        youEl.style.opacity = "";
        placeLobby(youEl, walker.x, walker.y, size.worldW, size.worldH, 1.2);
        const drawn = drawStride(youEl, {
          x: walker.x * size.worldW,
          y: walker.y * size.worldH,
          dt,
          face: walker.face,
          reduced,
        });
        if (drawn?.moving && !lite) stampFootprint(world, youEl, walker.x, walker.y, drawn.planted);
      } else if (youEl) {
        youEl.style.opacity = "0";
      }

      const samples: { el: HTMLElement; seat: LobbySeatInput }[] = [];
      const lives: { x: number; y: number; nickname: string }[] = [];
      for (const actor of actorsProp.current) {
        const pose = world.querySelector<HTMLElement>(`[data-friend-id="${actor.id}"].beda-pose`);
        if (!pose) continue;
        if (actor.sample) {
          const cell = Number(pose.dataset.cell ?? "-1");
          samples.push({
            el: pose,
            seat: {
              id: actor.id,
              nickname: actor.nickname ?? actor.id,
              homeX: actor.x,
              homeY: actor.y,
              cell: Number.isFinite(cell) ? cell : -1,
            },
          });
          continue;
        }
        let x = actor.x;
        let y = actor.y;
        let face = actor.facing === "left" ? -1 : 1;
        const known = glideTargets.get(actor.id);
        if (!known || Math.hypot(known.x - actor.x, known.y - actor.y) > 0.0008) {
          glides.set(actor.id, planRemoteGlide(glides.get(actor.id) ?? null, actor.x, actor.y, now, size.worldW, size.worldH));
          glideTargets.set(actor.id, { x: actor.x, y: actor.y });
        }
        const glide = glides.get(actor.id);
        const drawn = glide ? sampleGlide(glide, now) : { x: actor.x, y: actor.y };
        x = drawn.x;
        y = drawn.y;
        const moving = !!glide && Math.hypot(glide.toX - glide.fromX, glide.toY - glide.fromY) > 0.0008 && now < glide.t0 + glide.dur;
        face = moving ? glide!.face : face;
        placeLobby(pose, x, y, size.worldW, size.worldH, 0.78 + y * 0.4);
        lives.push({ x, y, nickname: actor.nickname ?? actor.id });
        drawStride(pose, { x: x * size.worldW, y: y * size.worldH, dt, face, reduced });
      }
      const solveKey = `${Math.round(cam.x / 8)}|${Math.round(cam.y / 8)}|${cam.scale.toFixed(2)}|${size.w}|${size.h}|${samples.map((sample) => sample.seat.id).join(",")}`;
      if (solveKey !== lastSolveKey && now - lastSolve >= LOBBY_SOLVE_INTERVAL_MS) {
        const solved = solveLobbyCells({
          samples: samples.map((sample) => sample.seat),
          player: { x: walker.x, y: walker.y, nickname: youProp.current.nickname || "Bé Da" },
          lives,
          cam,
          viewW: size.w,
          viewH: size.h,
          worldW: size.worldW,
          worldH: size.worldH,
        });
        const labelTags: {
          id: string;
          left: number;
          right: number;
          top: number;
          bottom: number;
          el: HTMLElement | null;
        }[] = [];
        const youTag = youEl?.querySelector<HTMLElement>(".beda-tag") ?? null;
        const youName = youProp.current.nickname || "Bé Da";
        const youTagW = Math.max(48, youName.length * 7 + 16);
        const youCenter = cam.x + walker.x * size.worldW * cam.scale;
        const youFeet = cam.y + walker.y * size.worldH * cam.scale;
        labelTags.push({
          id: "you",
          left: youCenter - youTagW / 2,
          right: youCenter + youTagW / 2,
          top: youFeet,
          bottom: youFeet + 18,
          el: youTag,
        });
        for (const seat of solved.seats) {
          const sample = samples.find((item) => item.seat.id === seat.id);
          if (!sample) continue;
          if (seat.hidden) {
            sample.el.style.display = "none";
            delete sample.el.dataset.cell;
            sampleGlides.delete(seat.id);
            continue;
          }
          sample.el.style.display = "";
          sample.el.dataset.cell = String(seat.cell);
          const knownSeat = sampleGlides.get(seat.id);
          if (!knownSeat || Math.hypot(knownSeat.toX - seat.x, knownSeat.toY - seat.y) > 0.0008) {
            sampleGlides.set(
              seat.id,
              planRemoteGlide(knownSeat ?? null, seat.x, seat.y, now, size.worldW, size.worldH),
            );
          }
          const tag = sample.el.querySelector<HTMLElement>(".beda-tag");
          tag?.style.setProperty("--edge", `${seat.edge}px`);
          const tagW = Math.max(48, (tag?.textContent?.trim().length ?? 6) * 7 + 16);
          const center = cam.x + seat.x * size.worldW * cam.scale;
          labelTags.push({
            id: seat.id,
            left: center - tagW / 2,
            right: center + tagW / 2,
            top: cam.y + seat.y * size.worldH * cam.scale,
            bottom: cam.y + seat.y * size.worldH * cam.scale + 18,
            el: tag,
          });
        }
        for (const label of nudgeLobbyLabels(labelTags)) {
          const el = labelTags.find((tag) => tag.id === label.id)?.el;
          if (!el) continue;
          el.style.setProperty("--nudge", `${label.nudge}px`);
          el.classList.toggle("is-label-fade", label.fade);
        }
        lastSolve = now;
        lastSolveKey = solveKey;
      }
      for (const sample of samples) {
        if (sample.el.style.display === "none") continue;
        const glide = sampleGlides.get(sample.seat.id);
        const drawn = glide && !reduced ? sampleGlide(glide, now) : glide ? { x: glide.toX, y: glide.toY } : { x: sample.seat.homeX, y: sample.seat.homeY };
        placeLobby(sample.el, drawn.x, drawn.y, size.worldW, size.worldH, 0.78 + Math.max(0, drawn.y) * 0.4);
        const actor = actorsProp.current.find((item) => item.id === sample.seat.id);
        const moving = !!glide && !reduced && Math.hypot(glide.toX - glide.fromX, glide.toY - glide.fromY) > 0.0008 && now < glide.t0 + glide.dur;
        const face = moving ? glide!.face : actor?.facing === "left" ? -1 : 1;
        drawStride(sample.el, { x: drawn.x * size.worldW, y: drawn.y * size.worldH, dt, face, reduced });
      }
      const bodies = [
        screenFigure(walker.x, walker.y, youProp.current.nickname || "Bé Da", 1.2, cam, size.worldW, size.worldH),
        ...lives.map((live) => screenFigure(live.x, live.y, live.nickname, undefined, cam, size.worldW, size.worldH)),
      ];
      fadeCoveredControls(frame, bodies, size.w, size.h);
      frameId = window.requestAnimationFrame(tick);
    };
    tick(last);

    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const box = frame.getBoundingClientRect();
      const view = viewSize();
      cam = zoomAt(
        cam,
        Math.exp(-event.deltaY * 0.0016),
        event.clientX - box.left,
        event.clientY - box.top,
        lobbyMinScale(view.w, view.h, view.worldW, view.worldH),
      );
      if (cam.scale > 1.05) follow = true;
      applyCamera();
    };
    frame.addEventListener("wheel", onWheel, { passive: false });
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onReduce = () => {
      reduced = media.matches;
      lite = liteMotion();
      syncMoveDest();
    };
    media.addEventListener("change", onReduce);

    const down = (event: PointerEvent) => {
      if (event.button !== 0) return;
      const target = event.target as HTMLElement;
      if (target.closest("button, a, .beda-actions, .beda-nick, .beda-switch, .beda-zoom, .beda-joystick")) return;
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      downPoint = { x: event.clientX, y: event.clientY };
      frame.setPointerCapture(event.pointerId);
      if (pointers.size === 2) {
        gesture = "pan";
        follow = false;
        const [a, b] = [...pointers.values()];
        pinch = {
          dist: Math.hypot(a!.x - b!.x, a!.y - b!.y) || 1,
          x: (a!.x + b!.x) / 2,
          y: (a!.y + b!.y) / 2,
        };
        return;
      }
      gesture = "pending";
    };
    const move = (event: PointerEvent) => {
      const prev = pointers.get(event.pointerId);
      if (!prev) return;
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (pointers.size >= 2 && pinch) {
        const [a, b] = [...pointers.values()];
        const dist = Math.hypot(a!.x - b!.x, a!.y - b!.y) || 1;
        const midX = (a!.x + b!.x) / 2;
        const midY = (a!.y + b!.y) / 2;
        const box = frame.getBoundingClientRect();
        const view = viewSize();
        cam = zoomAt(cam, dist / pinch.dist, midX - box.left, midY - box.top, lobbyMinScale(view.w, view.h, view.worldW, view.worldH));
        cam = { ...cam, x: cam.x + (midX - pinch.x), y: cam.y + (midY - pinch.y) };
        pinch = { dist, x: midX, y: midY };
        follow = cam.scale > 1.05;
        pull = false;
        applyCamera();
        return;
      }
      if (gesture === "pending" && Math.hypot(event.clientX - downPoint.x, event.clientY - downPoint.y) > PAN_PX) {
        gesture = "follow";
      }
      if (gesture === "follow") aim(event.clientX, event.clientY);
    };
    const up = (event: PointerEvent) => {
      const start = pointers.get(event.pointerId);
      pointers.delete(event.pointerId);
      pinch = null;
      if ((gesture === "pending" || gesture === "follow") && start && pointers.size === 0) {
        aim(event.clientX, event.clientY);
        if (gesture === "pending") onEmptyTap.current?.();
      }
      gesture = "pending";
    };
    frame.addEventListener("pointerdown", down);
    frame.addEventListener("pointermove", move);
    frame.addEventListener("pointerup", up);
    frame.addEventListener("pointercancel", up);
    const onVisible = () => {
      if (document.hidden || frameId !== 0) return;
      last = performance.now();
      frameId = window.requestAnimationFrame(tick);
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      window.clearTimeout(releaseTimer);
      window.cancelAnimationFrame(frameId);
      frameId = 0;
      paintDomMoveDest(moveDest, null, { reduced });
      document.removeEventListener("visibilitychange", onVisible);
      frame.removeEventListener("wheel", onWheel);
      frame.removeEventListener("pointerdown", down);
      frame.removeEventListener("pointermove", move);
      frame.removeEventListener("pointerup", up);
      frame.removeEventListener("pointercancel", up);
      media.removeEventListener("change", onReduce);
    };
  }, [input.enabled, input.frameRef, input.worldRef, input.spawnSettled]);

  return api;
}

type SpaSpot = { id: string; x: number; y: number; facing: "left" | "right" };

/** Spa floor walk, plus a camera over the wide room plate that covers the whole frame. */
export function useSpaMotion(input: {
  frameRef: React.RefObject<HTMLDivElement | null>;
  viewRef: React.RefObject<HTMLDivElement | null>;
  stageRef: React.RefObject<HTMLDivElement | null>;
  guests?: readonly SpaSpot[];
  you?: { x: number; y: number } | null;
  onWalk?: (x: number, y: number, pace?: "walk" | "idle") => void;
  stickRef?: React.RefObject<JoystickDrive>;
  /** False while the entry card is up, so the floor loop starts once the stage exists. */
  enabled?: boolean;
  /** Room and account whose last standing spot is restored and saved. */
  memory?: SpaMemory;
}) {
  const guestsProp = useRef(input.guests ?? []);
  const youProp = useRef(input.you ?? null);
  const onWalk = useRef(input.onWalk);
  const stickProp = useRef(input.stickRef);
  guestsProp.current = input.guests ?? [];
  youProp.current = input.you ?? null;
  onWalk.current = input.onWalk;
  stickProp.current = input.stickRef;

  const api = useRef({
    zoomBy(factor: number) {
      void factor;
    },
    recenter() {},
  });
  const code = input.memory?.code ?? "";
  const userId = input.memory?.userId ?? null;

  useLayoutEffect(() => {
    if (input.enabled === false) return;
    const frame = input.frameRef.current;
    const view = input.viewRef.current;
    const stage = input.stageRef.current;
    if (!frame || !view || !stage) return;
    let cam: Camera = { x: 0, y: 0, scale: 1 };
    let screen: SpaFrame = { viewW: 0, viewH: 0, worldW: 0, worldH: 0, floorBottom: 0 };
    let follow = true;
    let fling = { x: 0, y: 0 };
    let reduced = reducedMotion();
    const memory: SpaMemory = { code, userId };
    const remembered = readSpaPosition(memory);
    const walker = createWalker(remembered ?? youProp.current ?? SPA_DEFAULT_SPAWN);
    // Until the server is told about a restored spot, its own idea of where you are is stale.
    let restoring = remembered != null;
    let announceTimer = 0;
    let savedAt = 0;
    let last = performance.now();
    let frameId = 0;
    let lastSend = -1;
    let sentMoving = false;
    let stickHeld = false;
    let releaseTimer = 0;
    let owned = restoring;
    let seenServer = youProp.current ? { x: youProp.current.x, y: youProp.current.y } : null;
    const clearMat: Obstacle = { x: -2, y: -2, rx: 0, ry: 0 };
    let mat: Obstacle = clearMat;
    let matAt = -1_000;
    const glides = new Map<string, Glide>();
    const glideTargets = new Map<string, { x: number; y: number }>();
    const pointers = new Map<number, { x: number; y: number }>();
    let gesture: "pending" | "pan" | "follow" = "pending";
    let pinch: { dist: number; x: number; y: number } | null = null;
    let holdTimer = 0;
    let downPoint = { x: 0, y: 0 };
    let pressedPerson = false;
    let dragged = false;
    let dragSpeed = { x: 0, y: 0 };
    let dragAt = 0;

    const moveDest = ensureDomMoveDest(stage);
    let destAnchor: { x: number; y: number } | null = null;
    let rippleKey = 0;
    const syncMoveDest = (replay?: boolean) => {
      if (replay) rippleKey += 1;
      const point = destAnchor && walker.goal ? destAnchor : null;
      paintDomMoveDest(moveDest, point, { reduced, rippleKey: replay ? rippleKey : undefined });
    };

    const measure = (): SpaFrame => {
      const viewW = frame.clientWidth;
      const viewH = frame.clientHeight;
      const style = getComputedStyle(frame);
      const nav = Number.parseFloat(style.getPropertyValue("--beda-nav-reserve")) || 0;
      const barStrip = Number.parseFloat(style.getPropertyValue("--beda-spa-bar-strip")) || 58;
      // A phone has no pill row. Its floor line marks the top of the dock instead.
      const bar = frame.querySelector<HTMLElement>(":scope > .beda-room-bar, :scope > .beda-spa-floorline");
      const floorBottom = bar
        ? bar.getBoundingClientRect().top - frame.getBoundingClientRect().top
        : viewH - nav - barStrip;
      const labelH = frame.querySelector<HTMLElement>('.beda-spa-label[data-label-for="you"] .beda-name')?.offsetHeight || 22;
      const size: { width: number; height: number; top?: number } = isSpaPhoneFrame(viewW, viewH)
        ? framePhoneSpaRoom(viewW, viewH)
        : coverSpaRoom(viewW, viewH, viewH - floorBottom, labelH);
      return {
        viewW,
        viewH,
        worldW: size.width,
        worldH: size.height,
        floorBottom,
        nameRoom: spaNameRoom(size.width, labelH),
        top: size.top,
      };
    };

    const walkBounds = () => spaWalkBounds(screen);

    const clampCam = () => {
      cam = clampSpaCamera(cam, screen);
    };

    const layout = () => {
      const next = measure();
      if (next.worldW <= 0) return;
      const sized = next.worldW !== screen.worldW || next.worldH !== screen.worldH;
      if (
        !sized &&
        next.viewW === screen.viewW &&
        next.viewH === screen.viewH &&
        Math.abs(next.floorBottom - screen.floorBottom) < 0.5 &&
        next.nameRoom === screen.nameRoom &&
        next.top === screen.top
      ) {
        return;
      }
      const center = screen.worldW
        ? {
            x: (screen.viewW / 2 - cam.x) / (screen.worldW * cam.scale),
            y: (screen.viewH / 2 - cam.y) / (screen.worldH * cam.scale),
          }
        : null;
      screen = next;
      // Paints the wall and floor past the plate edges.
      frame.dataset.framing = screen.top == null ? "cover" : "phone";
      if (sized) {
        view.style.width = `${screen.worldW}px`;
        view.style.height = `${screen.worldH}px`;
      }
      if (follow || !center) {
        cam = { ...cam, ...spaCameraTarget(screen, walker, cam.scale) };
      } else {
        cam = {
          ...cam,
          x: screen.viewW / 2 - center.x * screen.worldW * cam.scale,
          y: screen.viewH / 2 - center.y * screen.worldH * cam.scale,
        };
      }
    };

    const apply = () => {
      layout();
      clampCam();
      view.style.transform = `translate3d(${cam.x}px, ${cam.y}px, 0) scale(${cam.scale})`;
      frame.style.setProperty("--beda-zoom", String(cam.scale));
    };

    const measureMat = (): Obstacle => {
      const matEl = view.querySelector<HTMLElement>(".beda-spa-mat");
      if (!matEl) return clearMat;
      const scale = cam.scale || 1;
      const viewBox = view.getBoundingClientRect();
      const matBox = matEl.getBoundingClientRect();
      const localX = (matBox.left - viewBox.left) / scale;
      const localY = (matBox.top - viewBox.top) / scale;
      const localW = matBox.width / scale;
      const localH = matBox.height / scale;
      const stageX = stage.offsetLeft;
      const stageY = stage.offsetTop;
      return {
        x: (localX + localW / 2 - stageX) / (stage.offsetWidth || 1),
        y: (localY + localH / 2 - stageY) / (stage.offsetHeight || 1),
        rx: localW / 2 / (stage.offsetWidth || 1),
        ry: localH / 2 / (stage.offsetHeight || 1),
      };
    };
    const obstacle = (now = performance.now()): Obstacle => {
      if (now - matAt < 400) return mat;
      matAt = now;
      mat = measureMat();
      return mat;
    };

    const toStage = (clientX: number, clientY: number) => {
      const box = frame.getBoundingClientRect();
      const local = screenToWorld(clientX - box.left, clientY - box.top, cam);
      return clampPoint(
        {
          x: (local.x - stage.offsetLeft) / (stage.offsetWidth || 1),
          y: (local.y - stage.offsetTop) / (stage.offsetHeight || 1),
        },
        walkBounds(),
      );
    };

    const aim = (clientX: number, clientY: number) => {
      let point = snapOutsideSpaFurniture(toStage(clientX, clientY));
      const mat = obstacle();
      if (ellipseContains(point, mat)) {
        const sx = Math.sign(point.x - mat.x) || 1;
        const sy = Math.sign(point.y - mat.y) || 1;
        point = clampPoint(
          { x: mat.x + sx * mat.rx * 1.08, y: mat.y + sy * mat.ry * 1.08 },
          walkBounds(),
        );
      }
      point = snapOutsideSpaFurniture(clampPoint(point, walkBounds()));
      destAnchor = point;
      syncMoveDest(true);
      walker.goal = point;
      owned = true;
    };

    const zoomRoom = (factor: number, focusX: number, focusY: number) => {
      fling = { x: 0, y: 0 };
      cam = zoomAt(cam, factor, focusX, focusY, screen.top == null ? 1 : SPA_PHONE_ZOOM_MIN);
    };

    api.current.zoomBy = (factor) => {
      zoomRoom(factor, screen.viewW / 2, screen.viewH / 2);
      apply();
    };
    api.current.recenter = () => {
      follow = true;
      fling = { x: 0, y: 0 };
    };

    if (remembered) {
      Object.assign(walker, walkableSpaPoint(remembered, spaWalkBounds(measure())));
      // The hub drops a frame sent right after `join`.
      announceTimer = window.setTimeout(() => {
        restoring = false;
        if (!walker.goal && !stickHeld) onWalk.current?.(walker.x, walker.y, "idle");
      }, 1100);
    }
    let saved = { x: walker.x, y: walker.y };
    const savePosition = () => {
      if (Math.hypot(walker.x - saved.x, walker.y - saved.y) < 0.0008) return;
      saved = { x: walker.x, y: walker.y };
      savedAt = performance.now();
      writeSpaPosition(memory, saved);
    };

    const tick = (now: number) => {
      const dt = Math.max(0, Math.min(0.05, (now - last) / 1000));
      last = now;
      layout();
      const speed = lobbyWorldSpeed(stage.offsetWidth || 1, 1);
      const mat = obstacle(now);
      const floorBounds = walkBounds();
      const stick = stickProp.current?.current ?? ZERO_JOYSTICK_DRIVE;
      const stickMove = stick.active && stick.magnitude > 0;
      if (stickMove) {
        follow = true;
        fling = { x: 0, y: 0 };
        walker.goal = null;
        destAnchor = null;
        owned = true;
        syncMoveDest();
        Object.assign(
          walker,
          stepSpaStick(
            walker,
            dt,
            { x: stick.x, y: stick.y, magnitude: stick.magnitude },
            mat,
            floorBounds,
            reduced,
            speed,
          ),
        );
      } else if (isCoasting(walker)) {
        Object.assign(walker, stepSpaStick(walker, dt, { x: 0, y: 0, magnitude: 0 }, mat, floorBounds, reduced, speed));
      } else {
        Object.assign(walker, stepSpaWalker(walker, dt, mat, floorBounds, reduced, speed));
        if (!walker.goal) destAnchor = null;
        syncMoveDest();
      }
      const planted = snapOutsideSpaFurniture(clampPoint(walker, floorBounds));
      walker.x = planted.x;
      walker.y = planted.y;
      const server = youProp.current;
      if (server && (!seenServer || Math.hypot(server.x - seenServer.x, server.y - seenServer.y) > 0.0008)) {
        seenServer = { x: server.x, y: server.y };
        if (!walker.goal && !stickMove && !restoring) {
          const next = adoptServerPoint(walker, server, owned);
          if (next.x !== walker.x || next.y !== walker.y) {
            const kept = clampPoint(next, floorBounds);
            walker.x = kept.x;
            walker.y = kept.y;
            walker.vx = 0;
            walker.vy = 0;
          }
        }
      }
      if (onWalk.current) {
        const wasStick = stickHeld;
        if (stickMove) {
          window.clearTimeout(releaseTimer);
          releaseTimer = 0;
          if (joystickMoveDue(now, lastSend)) {
            onWalk.current(walker.x, walker.y, "walk");
            lastSend = now;
            sentMoving = true;
          }
        } else if (walker.goal) {
          if (now - lastSend > 480) {
            onWalk.current(walker.x, walker.y, "walk");
            lastSend = now;
            sentMoving = true;
          }
        } else if (sentMoving) {
          if (wasStick && !stickMove) {
            const delay = joystickReleaseDelay(now, lastSend);
            if (delay <= 0) {
              onWalk.current(walker.x, walker.y, "idle");
              sentMoving = false;
              lastSend = now;
            } else {
              window.clearTimeout(releaseTimer);
              releaseTimer = window.setTimeout(() => {
                onWalk.current?.(walker.x, walker.y, "idle");
                sentMoving = false;
                lastSend = performance.now();
                releaseTimer = 0;
              }, delay);
            }
          } else if (!wasStick) {
            onWalk.current(walker.x, walker.y, "idle");
            sentMoving = false;
            lastSend = now;
          }
        }
      }
      stickHeld = stickMove;
      // Throttled while walking, at once when the walk settles.
      if ((!walker.goal && !stickMove) || now - savedAt > 500) savePosition();
      if (fling.x || fling.y) {
        const x = cam.x + fling.x * dt;
        const y = cam.y + fling.y * dt;
        cam = { ...cam, x, y };
        clampCam();
        const decay = Math.pow(SPA_FLING_FRICTION, dt * 60);
        fling = { x: cam.x === x ? fling.x * decay : 0, y: cam.y === y ? fling.y * decay : 0 };
        if (Math.hypot(fling.x, fling.y) < SPA_FLING_MIN) fling = { x: 0, y: 0 };
      } else if (follow) {
        const target = spaCameraTarget(screen, walker, cam.scale);
        const k = reduced ? 1 : 1 - Math.exp(-4 * dt);
        cam = { ...cam, x: cam.x + (target.x - cam.x) * k, y: cam.y + (target.y - cam.y) * k };
      }
      apply();
      const pose = stage.querySelector<HTMLElement>("[data-spa-you].beda-pose");
      if (pose) {
        pose.style.setProperty("--mx", `${walker.x * stage.offsetWidth}px`);
        pose.style.setProperty("--my", `${walker.y * stage.offsetHeight}px`);
        pose.style.zIndex = String(spaStackZ(walker.y));
        drawStride(pose, {
          x: walker.x * stage.offsetWidth,
          y: walker.y * stage.offsetHeight,
          dt,
          face: walker.face,
          reduced,
        });
      }
      const stageW = stage.offsetWidth || 1;
      const stageH = stage.offsetHeight || 1;
      for (const guest of guestsProp.current) {
        const guestPose = stage.querySelector<HTMLElement>(`[data-friend-id="${guest.id}"].beda-pose`);
        if (!guestPose) continue;
        const known = glideTargets.get(guest.id);
        if (!known || Math.hypot(known.x - guest.x, known.y - guest.y) > 0.0008) {
          glides.set(guest.id, planRemoteGlide(glides.get(guest.id) ?? null, guest.x, guest.y, now, stageW, stageH));
          glideTargets.set(guest.id, { x: guest.x, y: guest.y });
        }
        const glide = glides.get(guest.id);
        const drawn = glide && !reduced ? sampleGlide(glide, now) : { x: guest.x, y: guest.y };
        const moving = !!glide && !reduced && Math.hypot(glide.toX - glide.fromX, glide.toY - glide.fromY) > 0.0008 && now < glide.t0 + Math.max(glide.dur, 1);
        const drawnY = Math.min(drawn.y, floorBounds.maxY);
        guestPose.style.setProperty("--mx", `${drawn.x * stageW}px`);
        guestPose.style.setProperty("--my", `${drawnY * stageH}px`);
        guestPose.style.zIndex = String(spaStackZ(drawnY));
        const face = moving ? glide!.face : guest.facing === "left" ? -1 : 1;
        drawStride(guestPose, { x: drawn.x * stageW, y: drawnY * stageH, dt, face, reduced });
      }
      const frameBox = frame.getBoundingClientRect();
      const spot = frame.querySelector<HTMLElement>(".beda-spa-floor .beda-tree-spot");
      const potImg = spot?.querySelector<HTMLImageElement>(".beda-tree-pot");
      const water =
        frame.querySelector<HTMLElement>('[data-testid="beda-tree-status"]') ??
        spot?.querySelector<HTMLElement>('[data-testid="beda-tree-status"]');
      const treeSheetOpen =
        spot?.dataset.open === "1" || Boolean(frame.querySelector('[data-testid="beda-tree-sheet"]'));
      if (water && spot && treeSheetOpen) {
        restoreTreeStatusPill(spot, water);
      } else if (water && spot && potImg) {
        const artEl = spot.querySelector<HTMLElement>(".beda-tree-art");
        let potPaint = spaTreePotPaintRect(potImg);
        if ((!potImg.naturalWidth || potImg.naturalWidth < 2) && artEl) {
          const artBox = artEl.getBoundingClientRect();
          const potW = artBox.width * 0.58;
          const left = artBox.left + (artBox.width - potW) / 2;
          potPaint = {
            left,
            top: artBox.top + artBox.height * 0.52,
            right: left + potW,
            bottom: artBox.bottom - artBox.height * 0.06,
            width: potW,
            height: artBox.height * 0.42,
          };
        }
        if (water.parentElement !== frame) frame.appendChild(water);
        const potCenter = (potPaint.left + potPaint.right) / 2 - frameBox.left;
        water.dataset.side = "under";
        water.style.visibility = potCenter > 0 && potCenter < frameBox.width ? "" : "hidden";
        water.style.position = "absolute";
        water.style.right = "auto";
        water.style.zIndex = "15";
        water.style.margin = "0";
        // A phone sets the pill in smaller type and keeps it on one line.
        water.style.maxWidth = `${screen.top == null ? SPA_TREE_STATUS_MAX_PX : SPA_PHONE_TREE_STATUS_MAX_PX}px`;
        const half = water.offsetWidth / 2 + 8;
        water.style.left = `${Math.min(Math.max(potCenter, half), frameBox.width - half)}px`;
        water.style.top = `${potPaint.bottom - frameBox.top + 2}px`;
        water.style.translate = "-50% 0";
      }
      const waterBox = water && water.style.visibility !== "hidden" ? water.getBoundingClientRect() : null;
      const heads: { id: string; label: HTMLElement; x: number; y: number }[] = [];
      for (const label of frame.querySelectorAll<HTMLElement>(".beda-spa-label")) {
        const id = label.dataset.labelFor;
        if (!id) continue;
        const person =
          id === "you"
            ? stage.querySelector<HTMLElement>("[data-spa-you]")
            : stage.querySelector<HTMLElement>(`[data-friend-id="${id}"]`);
        const art = person?.querySelector<HTMLElement>(".beda-spa-art");
        if (!art || !person) continue;
        label.style.setProperty("--beda-tag-max", `${SPA_TAG_MAX_PX}px`);
        label.style.setProperty("--beda-tag-drop", "0px");
        label.style.setProperty("--nudge", "0px");
        const artBox = art.getBoundingClientRect();
        const center = artBox.left + artBox.width / 2 - frameBox.left;
        // Someone panned out of view must not leave a name pinned to the screen edge.
        if (center < 0 || center > frameBox.width) {
          label.classList.remove("is-placed", "is-crowd-hidden", "is-revealed", "is-fading");
          continue;
        }
        // The ground line, not the bobbing sprite, so a walking name does not bounce.
        const feetY = spaFeetLine(artBox);
        const top = feetY - frameBox.top + SPA_NAME_FEET_GAP_PX;
        label.style.left = `${center}px`;
        label.style.top = `${top}px`;
        label.classList.add("is-placed");
        heads.push({ id, label, x: center, y: top });
      }
      const hug = soloNameHug(heads.length);
      if (hug > 0) {
        for (const head of heads) {
          head.y += hug;
          head.label.style.top = `${head.y}px`;
        }
      }
      const placed: { id: string; label: HTMLElement; x: number; y: number; w: number; h: number }[] = [];
      for (const head of heads) {
        const tag = head.label.querySelector<HTMLElement>(".beda-tag");
        const box = tag?.getBoundingClientRect() ?? head.label.getBoundingClientRect();
        const w = box.width >= 8 ? box.width : 72;
        const h = box.height >= 8 ? box.height : 22;
        const left = box.width >= 8 ? box.left : frameBox.left + head.x - w / 2;
        const topBox = box.height >= 8 ? box.top : frameBox.top + head.y;
        placed.push({ id: head.id, label: head.label, x: left + w / 2, y: topBox, w, h });
      }
      const labelRoot = frame.querySelector<HTMLElement>(".beda-spa-labels");
      const revealed = labelRoot?.dataset.revealed || null;
      const fading = labelRoot?.dataset.fading === "1";
      const bounds = { left: frameBox.left + 2, right: frameBox.right - 2 };
      const boxes = placed.map((item) => ({ id: item.id, x: item.x, y: item.y, w: item.w, h: item.h }));
      let shifts = placeSpaNameLabels(boxes, { bounds });
      const show = new Set(
        placed.length ? shownNameLabelIds(shifts, "you", revealed) : heads.map((head) => head.id),
      );
      if (shifts.some((shift) => shift.crowded)) {
        const again = placeSpaNameLabels(
          boxes.filter((box) => show.has(box.id)),
          { bounds },
        );
        const againById = new Map(again.map((shift) => [shift.id, shift]));
        shifts = shifts.map((shift) => againById.get(shift.id) ?? shift);
      }
      const byId = new Map(shifts.map((shift) => [shift.id, shift]));
      for (const head of heads) {
        const shift = byId.get(head.id);
        const drop = Math.round(shift?.drop ?? 0);
        const nudge = Math.round(shift?.nudge ?? 0);
        head.label.style.setProperty("--beda-tag-drop", `${drop}px`);
        head.label.style.setProperty("--nudge", `${nudge}px`);
        const visible = show.has(head.id);
        head.label.classList.toggle("is-crowd-hidden", !visible);
        head.label.classList.toggle("is-revealed", visible && head.id === revealed);
        head.label.classList.toggle("is-fading", visible && head.id === revealed && fading);
      }
      if (water && waterBox && !treeSheetOpen) {
        const tags = heads.filter((head) => show.has(head.id)).map((head) => head.label.getBoundingClientRect());
        const move = waterPillShift(waterBox, tags, {
          left: bounds.left,
          right: bounds.right,
          top: frameBox.top,
          bottom: frameBox.top + screen.floorBottom - 2,
        });
        if (move.x || move.y) water.style.translate = `calc(-50% + ${move.x}px) ${move.y}px`;
      }
      frameId = window.requestAnimationFrame(tick);
    };
    tick(last);

    const onWheel = (event: WheelEvent) => {
      if (!(event.target as HTMLElement).closest(".beda-spa-view, .beda-spa-labels")) return;
      event.preventDefault();
      const box = frame.getBoundingClientRect();
      zoomRoom(Math.exp(-event.deltaY * 0.0016), event.clientX - box.left, event.clientY - box.top);
      apply();
    };
    frame.addEventListener("wheel", onWheel, { passive: false });

    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onReduce = () => {
      reduced = media.matches;
    };
    media.addEventListener("change", onReduce);

    const down = (event: PointerEvent) => {
      const target = event.target as HTMLElement;
      dragged = false;
      fling = { x: 0, y: 0 };
      if (target.closest(".beda-actions, .beda-zoom, .beda-joystick, .beda-invite-card, .beda-spa-head, .beda-room-lock, .beda-room-bar, .beda-tree-spot, .beda-tree-sheet, .beda-spa-buddy, .beda-buddy-picker, .beda-exit")) return;
      // A drag may start on a friend or a name. A tap there still selects them.
      const onPerson = target.closest(".beda-spa-hit, .beda-spa-label") != null;
      if (!onPerson && (target.closest("button, a") || !target.closest(".beda-spa-view"))) return;
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      downPoint = { x: event.clientX, y: event.clientY };
      pressedPerson = onPerson;
      dragSpeed = { x: 0, y: 0 };
      dragAt = event.timeStamp;
      if (pointers.size >= 2) {
        window.clearTimeout(holdTimer);
        gesture = "pan";
        follow = false;
        dragged = true;
        const [a, b] = [...pointers.values()];
        pinch = { dist: Math.hypot(a!.x - b!.x, a!.y - b!.y) || 1, x: (a!.x + b!.x) / 2, y: (a!.y + b!.y) / 2 };
        return;
      }
      gesture = "pending";
      window.clearTimeout(holdTimer);
      if (onPerson) return;
      holdTimer = window.setTimeout(() => {
        if (gesture !== "pending") return;
        gesture = "follow";
        aim(downPoint.x, downPoint.y);
      }, HOLD_MS);
    };
    const move = (event: PointerEvent) => {
      const prev = pointers.get(event.pointerId);
      if (!prev) return;
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (pointers.size >= 2 && pinch) {
        const [a, b] = [...pointers.values()];
        const dist = Math.hypot(a!.x - b!.x, a!.y - b!.y) || 1;
        const midX = (a!.x + b!.x) / 2;
        const midY = (a!.y + b!.y) / 2;
        const box = frame.getBoundingClientRect();
        zoomRoom(dist / pinch.dist, midX - box.left, midY - box.top);
        cam = { ...cam, x: cam.x + midX - pinch.x, y: cam.y + midY - pinch.y };
        pinch = { dist, x: midX, y: midY };
        apply();
        return;
      }
      let dx = event.clientX - prev.x;
      let dy = event.clientY - prev.y;
      if (gesture === "pending" && Math.hypot(event.clientX - downPoint.x, event.clientY - downPoint.y) > PAN_PX) {
        gesture = "pan";
        follow = false;
        dragged = true;
        dx = event.clientX - downPoint.x;
        dy = event.clientY - downPoint.y;
        window.clearTimeout(holdTimer);
        try {
          frame.setPointerCapture(event.pointerId);
        } catch {
          /* The pointer already lifted. */
        }
      }
      if (gesture === "pan") {
        const ms = Math.max(8, event.timeStamp - dragAt);
        dragSpeed = {
          x: dragSpeed.x * 0.2 + (dx / ms) * 1000 * 0.8,
          y: dragSpeed.y * 0.2 + (dy / ms) * 1000 * 0.8,
        };
        dragAt = event.timeStamp;
        cam = { ...cam, x: cam.x + dx, y: cam.y + dy };
        apply();
      } else if (gesture === "follow") aim(event.clientX, event.clientY);
    };
    const up = (event: PointerEvent) => {
      if (!pointers.has(event.pointerId)) return;
      pointers.delete(event.pointerId);
      window.clearTimeout(holdTimer);
      pinch = null;
      const lifted = event.type === "pointerup";
      if (gesture === "pan" && lifted && !reduced && pointers.size === 0 && event.timeStamp - dragAt < 80) {
        fling = dragSpeed;
      }
      if (lifted && gesture === "pending" && !pressedPerson) aim(event.clientX, event.clientY);
      gesture = "pending";
    };
    // A drag that ends on a friend must not also select them.
    const swallowDragClick = (event: MouseEvent) => {
      if (!dragged) return;
      dragged = false;
      event.preventDefault();
      event.stopPropagation();
    };
    frame.addEventListener("click", swallowDragClick, true);
    frame.addEventListener("pointerdown", down);
    frame.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    const saveWhenHidden = () => {
      if (document.visibilityState === "hidden") savePosition();
    };
    window.addEventListener("pagehide", savePosition);
    document.addEventListener("visibilitychange", saveWhenHidden);

    return () => {
      savePosition();
      window.removeEventListener("pagehide", savePosition);
      document.removeEventListener("visibilitychange", saveWhenHidden);
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(holdTimer);
      window.clearTimeout(releaseTimer);
      window.clearTimeout(announceTimer);
      frame.removeEventListener("wheel", onWheel);
      frame.removeEventListener("click", swallowDragClick, true);
      frame.removeEventListener("pointerdown", down);
      frame.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      media.removeEventListener("change", onReduce);
      paintDomMoveDest(moveDest, null, { reduced });
    };
  }, [input.frameRef, input.viewRef, input.stageRef, input.enabled, code, userId]);

  return api;
}
