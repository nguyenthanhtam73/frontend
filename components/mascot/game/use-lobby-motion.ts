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
  spaPlateFramedY,
  spaBunCrownScreen,
  placeSpaPhoneTreeStatusPill,
  restoreTreeStatusPill,
  spaTreePotPaintRect,
  SPA_NAME_HAIR_GAP_PX,
  SPA_DEFAULT_SPAWN,
  spaDefaultScale,
  spaTreeFootY,
  spaStagePlate,
  spaWidthAlignedX,
  type SpaPlateFit,
  nameTagDrop,
  spaSheetHairTopScreen,
  spaSpriteDrawnH,
  soloNameHug,
  SPA_LANDSCAPE_BOUNDS,
  SPA_TAG_MAX_PX,
  placeSpaNameLabels,
  shownNameLabelIds,
  spaStackZ,
} from "@/lib/mascot/game/spa-room";
import {
  LOBBY_BOUNDS,
  LOBBY_FOUNTAIN,
  SPA_BED,
  SPA_SOFA,
  SPA_BOUNDS,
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
  steerSpaGoal,
  stepWalker,
  stepWalkerAnalog,
  walkPose,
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

const HOLD_MS = 280;
const PAN_PX = 10;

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

function placeLobby(
  el: HTMLElement,
  x: number,
  y: number,
  worldW: number,
  worldH: number,
  size: number,
  squash: number,
) {
  el.dataset.homeMx = String(x * worldW);
  el.dataset.homeMy = String(y * worldH);
  el.style.setProperty("--mx", `${x * worldW}px`);
  el.style.setProperty("--my", `${y * worldH}px`);
  el.style.setProperty("--ms", String(size));
  el.style.setProperty("--sy", String(squash));
  el.style.zIndex = String(lobbyStackZ(y));
}

function setFacing(
  root: HTMLElement,
  face: number,
  phase = 0,
  moving = false,
  lite = false,
  bounce = 0,
  ground?: { world: HTMLElement; x: number; y: number },
) {
  const art = root.querySelector<HTMLElement>(".beda-friend-art, .beda-spa-art");
  if (!art) return;
  const pose = walkPose(phase, moving, lite);
  const sign = face < 0 ? -1 : 1;
  root.dataset.moving = moving ? "1" : "0";
  root.dataset.face = sign < 0 ? "left" : "right";
  const planted = pose.plant >= 0 ? "r" : "l";
  const figure = art.querySelector<HTMLElement>(".bd-figure");
  const lobby = Boolean(root.closest(".beda-lobby"));
  const spa = Boolean(root.closest(".beda-spa"));
  const target = figure && (lobby || spa) ? figure : art;
  const pixiOwns = !lobby && root.closest("[data-actors='pixi']") && !root.dataset.actorFallback;
  if (pixiOwns) {
    if (art.style.transform) art.style.transform = "";
    const figure = art.querySelector<HTMLElement>(".bd-figure");
    if (figure) {
      if (figure.style.transform) figure.style.transform = "";
      delete figure.dataset.pose;
    }
    return;
  }
  // Soles end at y=208 of the 250-tall viewBox. The shift is on the figure,
  // not .bd-breathe, because the breath animation owns that element's transform.
  const soleDrop = lobby || spa ? "16.8%" : "0px";
  const squash = spa ? 1 : pose.squash;
  const next = `scaleX(${sign}) translate(${pose.sway * sign}px, calc(${soleDrop} + ${pose.bob + bounce}px)) rotate(${pose.tilt}deg) scaleY(${squash})`;
  if (target.dataset.pose !== next) {
    target.dataset.pose = next;
    target.dataset.plant = planted;
    target.style.transform = next;
    target.style.transformOrigin = lobby || spa ? "50% 83.2%" : "50% 100%";
  }
  if (lobby && figure && art.style.transform) art.style.transform = "";
  const shadow = root.querySelector<HTMLElement>(".beda-ground-shadow");
  if (shadow) {
    const squash = `scale(${pose.shadowX}, ${pose.shadowY})`;
    if (shadow.dataset.squash !== squash) {
      shadow.dataset.squash = squash;
      shadow.style.transform = squash;
    }
  }
  if (!moving || lite || pose.plant === 0 || !ground) return;
  const prev = art.dataset.step ?? "";
  if (prev === planted) return;
  art.dataset.step = planted;
  const foot = document.createElement("i");
  foot.className = "beda-foot";
  const side = planted === "r" ? 7 : -7;
  foot.style.left = `calc(${ground.x * 100}% + ${side}px)`;
  foot.style.top = `${ground.y * 100}%`;
  ground.world.appendChild(foot);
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
    const seen = new Map<string, { x: number; y: number; t: number }>();
    let wasMoving = false;
    let bounceUntil = 0;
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
    const aim = (clientX: number, clientY: number) => {
      const point = toLobby(clientX, clientY);
      if (!point) return;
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
      const youMoving = Math.hypot(walker.vx, walker.vy) > 0.02;
      if (wasMoving && !youMoving && !lite) bounceUntil = now + 320;
      wasMoving = youMoving;
      const bounceT = bounceUntil > now ? (bounceUntil - now) / 320 : 0;
      const bounce = bounceT > 0 ? Math.sin((1 - bounceT) * Math.PI) * -7 : 0;
      if (youEl && spawnProp.current) {
        youEl.style.opacity = "";
        placeLobby(youEl, walker.x, walker.y, size.worldW, size.worldH, 1.2, 1);
        setFacing(youEl, walker.face, walker.phase, youMoving, lite, bounce, {
          world,
          x: walker.x,
          y: walker.y,
        });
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
        placeLobby(pose, x, y, size.worldW, size.worldH, 0.78 + y * 0.4, 1);
        lives.push({ x, y, nickname: actor.nickname ?? actor.id });
        const prev = seen.get(actor.id);
        seen.set(actor.id, { x, y, t: now });
        const elapsed = prev ? (now - prev.t) / 1000 : 0;
        const actorMoving = !!prev && elapsed > 0 && Math.hypot(x - prev.x, y - prev.y) / elapsed > 0.02;
        setFacing(pose, face, actorMoving ? now / 159 : 0, actorMoving, lite, 0, { world, x, y });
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
        placeLobby(sample.el, drawn.x, drawn.y, size.worldW, size.worldH, 0.78 + Math.max(0, drawn.y) * 0.4, 1);
        const actor = actorsProp.current.find((item) => item.id === sample.seat.id);
        const moving = !!glide && !reduced && Math.hypot(glide.toX - glide.fromX, glide.toY - glide.fromY) > 0.0008 && now < glide.t0 + glide.dur;
        const face = moving ? glide!.face : actor?.facing === "left" ? -1 : 1;
        setFacing(sample.el, face, moving ? now / 159 : now / 700, moving, lite, 0, { world, x: drawn.x, y: drawn.y });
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

/** Spa floor uses the same camera and walk, with the mat instead of the fountain. */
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
  /** Notified when the plate fit or landscape mode changes (stage aspect, not window). */
  onPlateFit?: (fit: SpaPlateFit) => void;
}) {
  const guestsProp = useRef(input.guests ?? []);
  const youProp = useRef(input.you ?? null);
  const onWalk = useRef(input.onWalk);
  const onPlateFit = useRef(input.onPlateFit);
  const stickProp = useRef(input.stickRef);
  guestsProp.current = input.guests ?? [];
  youProp.current = input.you ?? null;
  onWalk.current = input.onWalk;
  onPlateFit.current = input.onPlateFit;
  stickProp.current = input.stickRef;

  const api = useRef({
    zoomBy(factor: number) {
      void factor;
    },
    recenter() {},
  });

  useLayoutEffect(() => {
    if (input.enabled === false) return;
    const frame = input.frameRef.current;
    const view = input.viewRef.current;
    const stage = input.stageRef.current;
    if (!frame || !view || !stage) return;
    let cam: Camera = { x: 0, y: 0, scale: 0 };
    let follow = false;
    let pull = false;
    let reduced = reducedMotion();
    let landscape = false;
    const walkBounds = () => (landscape ? SPA_LANDSCAPE_BOUNDS : SPA_BOUNDS);
    const start = youProp.current ?? SPA_DEFAULT_SPAWN;
    const walker = createWalker(start);
    let last = performance.now();
    let frameId = 0;
    let lastSend = -1;
    let sentMoving = false;
    let stickHeld = false;
    let releaseTimer = 0;
    let owned = false;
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

    const moveDest = ensureDomMoveDest(stage);
    let destAnchor: { x: number; y: number } | null = null;
    let rippleKey = 0;
    const syncMoveDest = (replay?: boolean) => {
      if (replay) rippleKey += 1;
      const point = destAnchor && walker.goal ? destAnchor : null;
      paintDomMoveDest(moveDest, point, { reduced, rippleKey: replay ? rippleKey : undefined });
    };

    const chrome = () => {
      const head = frame.querySelector<HTMLElement>(".beda-spa-head");
      const nav = Number.parseFloat(getComputedStyle(frame).getPropertyValue("--beda-nav-reserve")) || 0;
      const barStrip =
        Number.parseFloat(getComputedStyle(frame).getPropertyValue("--beda-spa-bar-strip")) || 58;
      const top = Math.ceil((head?.getBoundingClientRect().height ?? 64) + 4);
      const bottom = Math.ceil(nav + barStrip);
      return { top, right: 0, bottom, left: 0 };
    };

    const viewInset = () => {
      const pad = chrome();
      const viewW = frame.clientWidth;
      const viewH = Math.max(0, frame.clientHeight - pad.top);
      return { viewW, viewH, availW: viewW, availH: viewH };
    };

    const fitPlate = () => {
      const { availW, availH } = viewInset();
      const plate = spaStagePlate(availW, availH);
      landscape = plate.landscape;
      if (plate.width > 0 && plate.height > 0) {
        const dockFill = chrome().bottom;
        view.style.width = `${plate.width}px`;
        view.style.height = `${plate.height + dockFill}px`;
        view.style.backgroundSize = "100% 100%";
        view.style.backgroundPosition = "center bottom";
        onPlateFit.current?.(plate);
      }
    };

    const viewPad = () => {
      const frameBox = frame.getBoundingClientRect();
      const bar = frame.querySelector<HTMLElement>(".beda-room-bar");
      const barBox = bar?.getBoundingClientRect();
      const bottom =
        barBox != null
          ? Math.max(12, Math.ceil(frameBox.bottom - barBox.top + 10))
          : Math.ceil((bar?.offsetHeight ?? 44) + 16);
      return { top: 0, right: 0, bottom, left: 0 };
    };

    const spaFeetScreenBottom = () => {
      const you = stage.querySelector<HTMLElement>("[data-spa-you]");
      const art = you?.querySelector<HTMLElement>(".beda-spa-art");
      if (!art) return 0;
      const box = art.getBoundingClientRect();
      const shadowUnder = box.height * (42 / 250);
      return box.bottom + shadowUnder;
    };

    const liftCamAboveRoomBar = () => {
      if (follow || pull) return;
      const bar = frame.querySelector<HTMLElement>(".beda-room-bar");
      if (!bar) return;
      const { viewW } = viewInset();
      const feet = spaFeetScreenBottom();
      const barTop = bar.getBoundingClientRect().top;
      const gap = viewW < 420 ? 16 : 10;
      let overflow = feet - (barTop - gap);
      if (viewW < 420 && overflow > -8) overflow = Math.max(overflow, 4);
      if (overflow > 0.5) cam = { ...cam, y: cam.y - overflow };
    };

    const apply = () => {
      fitPlate();
      const { viewW, viewH } = viewInset();
      const worldW = view.offsetWidth || 1;
      const worldH = view.offsetHeight || 1;
      const dockFill = chrome().bottom;
      const plateArtH = Math.max(1, worldH - dockFill);
      const padClamp = viewPad();
      const navReserve = Math.ceil(
        Number.parseFloat(getComputedStyle(frame).getPropertyValue("--beda-nav-reserve")) || 120,
      );
      const floorDockClear = viewW < 420 ? 18 : 12;
      const padAlign = {
        top: padClamp.top,
        right: 0,
        bottom: Math.max(padClamp.bottom, navReserve) + floorDockClear,
        left: 0,
      };
      const minScale = spaDefaultScale(viewW, viewH, worldW, plateArtH, padAlign);
      if (cam.scale < minScale) cam = { ...cam, scale: minScale };
      if (!follow && !pull && cam.scale <= minScale + 1e-4) {
        cam = {
          ...cam,
          x: spaWidthAlignedX({ left: 0, right: 0 }, viewW, worldW, cam.scale),
          y: spaPlateFramedY(padAlign, viewH, plateArtH, cam.scale),
        };
      }
      cam = clampCamera(cam, viewW, viewH, worldW, worldH, padClamp);
      liftCamAboveRoomBar();
      cam = clampCamera(cam, viewW, viewH, worldW, worldH, padClamp);
      view.style.transform = `translate3d(${cam.x}px, ${cam.y}px, 0) scale(${cam.scale})`;
      frame.style.setProperty("--beda-zoom", String(cam.scale));
      frame.style.setProperty("--beda-dock-floor-fill", `${chrome().bottom + 32}px`);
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

    const spaPlateMetrics = () => {
      const dockFill = chrome().bottom;
      const worldH = view.offsetHeight || 1;
      return { worldW: view.offsetWidth || 1, plateArtH: Math.max(1, worldH - dockFill) };
    };

    const minSpaZoom = () => {
      const { viewW, viewH } = viewInset();
      const padClamp = viewPad();
      const navReserve = Math.ceil(
        Number.parseFloat(getComputedStyle(frame).getPropertyValue("--beda-nav-reserve")) || 120,
      );
      const floorDockClear = viewW < 420 ? 18 : 12;
      const padAlign = {
        top: padClamp.top,
        right: 0,
        bottom: Math.max(padClamp.bottom, navReserve) + floorDockClear,
        left: 0,
      };
      const { worldW, plateArtH } = spaPlateMetrics();
      return spaDefaultScale(viewW, viewH, worldW, plateArtH, padAlign);
    };

    api.current.zoomBy = (factor) => {
      const { viewW, viewH } = viewInset();
      const minScale = minSpaZoom();
      cam = zoomAt(cam, factor, viewW / 2, viewH / 2, minScale);
      if (cam.scale > 1.05) follow = true;
      apply();
    };
    api.current.recenter = () => {
      follow = true;
      pull = true;
    };
    apply();

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const speed = lobbyWorldSpeed(stage.offsetWidth || 1, 1);
      const mat = obstacle(now);
      const floorBounds = walkBounds();
      const stick = stickProp.current?.current ?? ZERO_JOYSTICK_DRIVE;
      const stickMove = stick.active && stick.magnitude > 0;
      if (stickMove) {
        walker.goal = null;
        destAnchor = null;
        owned = true;
        syncMoveDest();
        Object.assign(
          walker,
          stepWalkerAnalog(
            walker,
            dt,
            { x: stick.x, y: stick.y, magnitude: stick.magnitude },
            mat,
            floorBounds,
            reduced,
            speed,
          ),
        );
      } else {
        const headed =
          walker.goal != null
            ? { ...walker, goal: steerSpaGoal(walker, walker.goal, mat, floorBounds) }
            : walker;
        Object.assign(walker, stepWalker(headed, dt, mat, floorBounds, reduced, speed, true));
        if (!walker.goal) destAnchor = null;
        syncMoveDest();
      }
      const planted = snapOutsideSpaFurniture({ x: walker.x, y: walker.y });
      walker.x = planted.x;
      walker.y = planted.y;
      const server = youProp.current;
      if (server && (!seenServer || Math.hypot(server.x - seenServer.x, server.y - seenServer.y) > 0.0008)) {
        seenServer = { x: server.x, y: server.y };
        if (!walker.goal && !stickMove) {
          const next = adoptServerPoint(walker, server, owned);
          if (next.x !== walker.x || next.y !== walker.y) {
            walker.x = next.x;
            walker.y = next.y;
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
      if (!reduced && follow && cam.scale > 1.05) {
        const { viewW, viewH } = viewInset();
        const px = (stage.offsetLeft + walker.x * stage.offsetWidth) / (view.offsetWidth || 1);
        const py = (stage.offsetTop + walker.y * stage.offsetHeight) / (view.offsetHeight || 1);
        cam = followCamera(
          cam,
          px,
          py,
          viewW,
          viewH,
          view.offsetWidth || 1,
          view.offsetHeight || 1,
          dt,
          true,
        );
        pull = false;
      } else if (pull && !reduced) {
        const { viewW, viewH } = viewInset();
        const px = (stage.offsetLeft + walker.x * stage.offsetWidth) / (view.offsetWidth || 1);
        const py = (stage.offsetTop + walker.y * stage.offsetHeight) / (view.offsetHeight || 1);
        const anchorX = viewW * 0.5;
        const anchorY = viewH * 0.46;
        const tx = anchorX - px * (view.offsetWidth || 1) * cam.scale;
        const ty = anchorY - py * (view.offsetHeight || 1) * cam.scale;
        const k = 1 - Math.exp(-3.2 * dt);
        cam = { ...cam, x: cam.x + (tx - cam.x) * k, y: cam.y + (ty - cam.y) * k };
        if (Math.hypot(tx - cam.x, ty - cam.y) < 2) pull = false;
      }
      apply();
      const pose = stage.querySelector<HTMLElement>("[data-spa-you].beda-pose");
      const youMoving = Math.hypot(walker.vx, walker.vy) > 0.02;
      if (pose) {
        pose.style.setProperty("--mx", `${walker.x * stage.offsetWidth}px`);
        pose.style.setProperty("--my", `${walker.y * stage.offsetHeight}px`);
        pose.style.setProperty("--sy", "1");
        pose.style.zIndex = String(spaStackZ(walker.y));
        setFacing(pose, walker.face, walker.phase, youMoving, true);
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
        guestPose.style.setProperty("--mx", `${drawn.x * stageW}px`);
        guestPose.style.setProperty("--my", `${drawn.y * stageH}px`);
        guestPose.style.setProperty("--sy", "1");
        guestPose.style.zIndex = String(spaStackZ(drawn.y));
        setFacing(guestPose, moving ? glide!.face : guest.facing === "left" ? -1 : 1, moving ? now / 159 : 0, moving, true);
      }
      const actorHost = frame.querySelector<HTMLElement>(".beda-actor-host");
      if (actorHost) {
        const treeFoot = spaTreeFootY(landscape);
        actorHost.style.zIndex = walker.y >= treeFoot - 0.02 ? "5" : "3";
      }
      const zoom = cam.scale || 1;
      const frameBox = frame.getBoundingClientRect();
      const stageBox = stage.getBoundingClientRect();
      const { viewW } = viewInset();
      const narrowPhone = Math.min(viewW, frameBox.width) < 440;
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
        const gap = 4;
        const margin = 8;
        const anchorY = potPaint.bottom - potPaint.height * 0.1;
        const spaceRight = frameBox.right - margin - (potPaint.right + gap);
        const spaceLeft = potPaint.left - gap - (frameBox.left + margin);
        water.style.position = "absolute";
        water.style.right = "auto";
        water.style.zIndex = "15";
        water.style.marginLeft = "0";
        water.style.marginRight = "0";
        spot.style.removeProperty("--beda-pill-top");
        spot.style.removeProperty("--beda-pill-left");
        spot.style.removeProperty("--beda-pill-translate");
        const placeRight = () => {
          water.dataset.side = "right";
          water.style.top = `${anchorY - frameBox.top}px`;
          water.style.left = `${potPaint.right - frameBox.left + gap}px`;
          water.style.translate = "0 -50%";
        };
        const placeLeft = () => {
          water.dataset.side = "left";
          water.style.top = `${anchorY - frameBox.top}px`;
          water.style.left = `${potPaint.left - frameBox.left - gap}px`;
          water.style.translate = "-100% -50%";
        };
        if (narrowPhone) {
          const youArt = stage.querySelector<HTMLElement>("[data-spa-you] .beda-spa-art");
          let youRect: { left: number; top: number; right: number; bottom: number } | undefined;
          if (youArt) {
            const b = youArt.getBoundingClientRect();
            youRect = { left: b.left, top: b.top, right: b.right, bottom: b.bottom };
          }
          const tag = frame.querySelector<HTMLElement>(".beda-tag");
          const tagRight = tag ? tag.getBoundingClientRect().right : undefined;
          const floorBox = stage.getBoundingClientRect();
          const furnitureBlock = (piece: Obstacle) => {
            const cx = floorBox.left + piece.x * floorBox.width;
            const cy = floorBox.top + piece.y * floorBox.height;
            const rx = piece.rx * floorBox.width;
            const ry = piece.ry * floorBox.height;
            return { left: cx - rx, top: cy - ry, right: cx + rx, bottom: cy + ry };
          };
          const sofaFloor = furnitureBlock(SPA_SOFA);
          placeSpaPhoneTreeStatusPill(water, frame, potPaint, youRect, tagRight, sofaFloor);
          let bandTopScreen = Math.max(
            potPaint.bottom + 5,
            sofaFloor.bottom + 18,
            youRect ? youRect.top + (youRect.bottom - youRect.top) * 0.62 : 0,
          );
          for (let i = 0; i < 14; i++) {
            water.style.setProperty("top", `${bandTopScreen - frameBox.top}px`);
            void water.offsetHeight;
            const pillBox = water.getBoundingClientRect();
            const clearRight = pillBox.right <= frameBox.right - margin - 1;
            const onOpenFloor = pillBox.top >= sofaFloor.bottom + 5;
            if (clearRight && onOpenFloor) break;
            if (!clearRight) {
              const shift = pillBox.right - (frameBox.right - margin) + 2;
              const leftPx = pillBox.left - frameBox.left - shift;
              water.style.setProperty("left", `${leftPx}px`);
              const room = frameBox.right - margin - (pillBox.left - shift);
              water.style.setProperty("max-width", `${Math.max(88, room)}px`);
            }
            if (!onOpenFloor) bandTopScreen += 5;
          }
        } else {
          delete water.dataset.spaPhone;
          water.style.maxWidth = `${Math.max(92, Math.min(190, spaceRight))}px`;
          placeRight();
          void water.offsetHeight;
          let pill = water.getBoundingClientRect();
          if (pill.right > frameBox.right - margin) {
            water.style.maxWidth = `${Math.max(92, Math.min(190, spaceLeft))}px`;
            placeLeft();
            pill = water.getBoundingClientRect();
          }
          if (pill.left < frameBox.left + margin) {
            water.style.maxWidth = `${Math.max(92, Math.min(190, spaceRight))}px`;
            placeRight();
          }
        }
      } else if (water) {
        water.style.removeProperty("position");
        water.style.removeProperty("top");
        water.style.removeProperty("left");
        water.style.removeProperty("right");
        water.style.removeProperty("translate");
      }
      const waterBox = water?.getBoundingClientRect() ?? null;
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
        const height = Math.max(label.offsetHeight, 22);
        const artBox = art.getBoundingClientRect();
        const feetY = artBox.bottom;
        const painted = person.dataset.spaHairTop;
        const domHairTop = spaSheetHairTopScreen(feetY, artBox.width);
        const pixiHairTop =
          painted != null && painted !== "" && Number.isFinite(Number(painted)) ? Number(painted) : null;
        const phoneTag = narrowPhone;
        let headTop = domHairTop;
        if (phoneTag) {
          const walkBob =
            person.dataset.moving === "1" && id === "you"
              ? walkPose(walker.phase, true, true).bob
              : 0;
          headTop =
            pixiHairTop != null
              ? pixiHairTop - spaSpriteDrawnH(artBox.width) * (10 / 250)
              : spaBunCrownScreen(feetY, artBox.width);
          if (walkBob) headTop -= walkBob;
        } else if (pixiHairTop != null) {
          const hairTrim = person.dataset.moving === "1" ? 6 : 4;
          headTop = pixiHairTop - hairTrim;
          if (person.dataset.moving === "1" && id === "you") {
            headTop -= walkPose(walker.phase, true, true).bob;
          }
        } else if (person.dataset.moving === "1" && id === "you") {
          headTop -= walkPose(walker.phase, true, true).bob;
        }
        const center = artBox.left + artBox.width / 2 - frameBox.left;
        let top = headTop - frameBox.top - SPA_NAME_HAIR_GAP_PX - height;
        label.style.left = `${center}px`;
        label.style.top = `${top}px`;
        const tagEl = label.querySelector<HTMLElement>(".beda-tag");
        const tagRect = tagEl?.getBoundingClientRect();
        if (tagRect) {
          const drift = headTop - SPA_NAME_HAIR_GAP_PX - tagRect.bottom;
          if (Math.abs(drift) > 0.75) {
            top += drift;
            label.style.top = `${top}px`;
          }
        }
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
      const placed: { id: string; label: HTMLElement; x: number; y: number; w: number; h: number; water: number }[] = [];
      for (const head of heads) {
        const tag = head.label.querySelector<HTMLElement>(".beda-tag");
        const box = tag?.getBoundingClientRect() ?? head.label.getBoundingClientRect();
        const w = box.width >= 8 ? box.width : 72;
        const h = box.height >= 8 ? box.height : 22;
        const left = box.width >= 8 ? box.left : frameBox.left + head.x - w / 2;
        const topBox = box.height >= 8 ? box.top : frameBox.top + head.y;
        const waterDrop = nameTagDrop(
          { top: topBox, bottom: topBox + h, left, right: left + w },
          waterBox
            ? { top: waterBox.top, bottom: waterBox.bottom, left: waterBox.left, right: waterBox.right }
            : null,
          0,
        );
        placed.push({
          id: head.id,
          label: head.label,
          x: left + w / 2,
          y: topBox + waterDrop,
          w,
          h,
          water: waterDrop,
        });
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
      const placedById = new Map(placed.map((item) => [item.id, item]));
      for (const head of heads) {
        const item = placedById.get(head.id);
        const shift = byId.get(head.id);
        const drop = Math.round((item?.water ?? 0) + (shift?.drop ?? 0));
        const nudge = Math.round(shift?.nudge ?? 0);
        head.label.style.setProperty("--beda-tag-drop", `${drop}px`);
        head.label.style.setProperty("--nudge", `${nudge}px`);
        const visible = show.has(head.id);
        head.label.classList.toggle("is-crowd-hidden", !visible);
        head.label.classList.toggle("is-revealed", visible && head.id === revealed);
        head.label.classList.toggle("is-fading", visible && head.id === revealed && fading);
      }
      const youLabel = heads.find((head) => head.id === "you")?.label;
      const youPerson = stage.querySelector<HTMLElement>("[data-spa-you]");
      const youArt = youPerson?.querySelector<HTMLElement>(".beda-spa-art");
      const pixiHair = youPerson?.dataset.spaHairTop;
      if (
        youLabel &&
        youArt &&
        pixiHair != null &&
        pixiHair !== "" &&
        Number.isFinite(Number(pixiHair))
      ) {
        void youLabel.offsetHeight;
        const tagEl = youLabel.querySelector<HTMLElement>(".beda-tag");
        const tagBox = tagEl?.getBoundingClientRect();
        if (tagBox) {
          const drawn = spaSpriteDrawnH(youArt.getBoundingClientRect().width);
          const crown = narrowPhone
            ? Number(pixiHair) - drawn * (10 / 250)
            : Number(pixiHair);
          const fix = crown - SPA_NAME_HAIR_GAP_PX - tagBox.bottom;
          if (Math.abs(fix) > 0.5) {
            const cur = parseFloat(youLabel.style.top || "0");
            youLabel.style.top = `${cur + fix}px`;
          }
        }
      }
      frameId = window.requestAnimationFrame(tick);
    };
    tick(last);

    const onWheel = (event: WheelEvent) => {
      if (!(event.target as HTMLElement).closest(".beda-spa-view, .beda-spa-stage")) return;
      event.preventDefault();
      const box = frame.getBoundingClientRect();
      const minScale = minSpaZoom();
      cam = zoomAt(cam, Math.exp(-event.deltaY * 0.0016), event.clientX - box.left, event.clientY - box.top, minScale);
      if (cam.scale > 1.05) follow = true;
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
      if (target.closest("button, a, .beda-actions, .beda-zoom, .beda-joystick, .beda-invite-card, .beda-spa-head, .beda-room-lock, .beda-room-bar, .beda-tree-spot, .beda-tree-sheet, .beda-spa-labels")) return;
      if (!target.closest(".beda-spa-view")) return;
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      downPoint = { x: event.clientX, y: event.clientY };
      if (pointers.size >= 2) {
        window.clearTimeout(holdTimer);
        gesture = "pan";
        const [a, b] = [...pointers.values()];
        pinch = { dist: Math.hypot(a!.x - b!.x, a!.y - b!.y) || 1, x: (a!.x + b!.x) / 2, y: (a!.y + b!.y) / 2 };
        return;
      }
      gesture = "pending";
      window.clearTimeout(holdTimer);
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
        const minScale = minSpaZoom();
        cam = zoomAt(cam, dist / pinch.dist, midX - box.left, midY - box.top, minScale);
        cam = { ...cam, x: cam.x + midX - pinch.x, y: cam.y + midY - pinch.y };
        pinch = { dist, x: midX, y: midY };
        follow = false;
        pull = false;
        apply();
        return;
      }
      const dx = event.clientX - prev.x;
      const dy = event.clientY - prev.y;
      if (gesture === "pending" && Math.hypot(event.clientX - downPoint.x, event.clientY - downPoint.y) > PAN_PX) {
        gesture = "pan";
        follow = false;
        pull = false;
        window.clearTimeout(holdTimer);
      }
      if (gesture === "pan") {
        cam = { ...cam, x: cam.x + dx, y: cam.y + dy };
        apply();
      } else if (gesture === "follow") aim(event.clientX, event.clientY);
    };
    const up = (event: PointerEvent) => {
      if (!pointers.has(event.pointerId)) return;
      pointers.delete(event.pointerId);
      window.clearTimeout(holdTimer);
      pinch = null;
      if (gesture === "pending" && Math.hypot(event.clientX - downPoint.x, event.clientY - downPoint.y) <= PAN_PX) {
        aim(event.clientX, event.clientY);
      }
      gesture = "pending";
    };
    frame.addEventListener("pointerdown", down);
    frame.addEventListener("pointermove", move);
    frame.addEventListener("pointerup", up);
    frame.addEventListener("pointercancel", up);

    return () => {
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(holdTimer);
      window.clearTimeout(releaseTimer);
      frame.removeEventListener("wheel", onWheel);
      frame.removeEventListener("pointerdown", down);
      frame.removeEventListener("pointermove", move);
      frame.removeEventListener("pointerup", up);
      frame.removeEventListener("pointercancel", up);
      media.removeEventListener("change", onReduce);
      paintDomMoveDest(moveDest, null, { reduced });
    };
  }, [input.frameRef, input.viewRef, input.stageRef, input.enabled]);

  return api;
}
