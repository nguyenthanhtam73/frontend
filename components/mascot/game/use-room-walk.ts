"use client";

import { useEffect, useRef } from "react";

import { gestureKind } from "@/lib/game/core/input";
import { mascotAssetUrl } from "@/lib/mascot/asset-url";
import {
  gridFromMask,
  gridSize,
  isWalkable,
  nearestWalkable,
  type WalkGrid,
} from "@/lib/mascot/game/lobby-walk";
import {
  ROOM_SPAWN,
  ROOM_WALK_MASK,
  ROOM_WORLD,
  blockRoomRect,
  roomPropCovers,
  roomSortIndex,
  roomWalkGrid,
  sealRoomSides,
  roomWanderGoal,
  sealRoomNav,
} from "@/lib/mascot/game/room-walk";
import { ensureDomMoveDest, paintDomMoveDest } from "@/lib/mascot/game/dom-move-destination";
import { isWalkingTo, travelEndpoint } from "@/lib/mascot/game/move-destination";
import {
  blendFeet,
  createTravel,
  directionFromKeys,
  footPose,
  gaitFrame,
  GAIT_SETTLE_S,
  queueTap,
  roomCruise,
  setGaitVars,
  stepTravel,
  type FootPose,
  type KeyDirs,
  type Travel,
} from "@/lib/mascot/game/stride";

const WANDER_AFTER_S = 5.5;

function cloneGrid(grid: WalkGrid): WalkGrid {
  return { cols: grid.cols, rows: grid.rows, walk: grid.walk.slice() };
}

/**
 * Tap the personal-room floor. The mask is read once. She eases along the
 * route, and arrow keys (no on-screen pad) do the same walk while held.
 * While `asleep` she stays put instead of wandering off. `reach` keeps wide
 * stage art (door, sign, mirror) inside the room; see `roomStageReach`.
 * A `guest` standing on the floor closes off the left side up to their art.
 */
export function useRoomWalk(
  enabled: boolean,
  hold: boolean,
  asleep = false,
  reach: { left: number; right: number } | null = null,
  guest = false,
) {
  const frameRef = useRef<HTMLDivElement>(null);
  const heroRef = useRef<HTMLDivElement>(null);
  const holdRef = useRef(hold);
  holdRef.current = hold;
  const asleepRef = useRef(asleep);
  asleepRef.current = asleep;
  const reachRef = useRef(reach);
  reachRef.current = reach;
  const resealRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (!enabled) return;
    const frame = frameRef.current;
    if (!frame) return;

    let base: WalkGrid | null = null;
    let grid: WalkGrid | null = null;
    let travel: Travel = createTravel(ROOM_SPAWN);
    const held: KeyDirs = { up: false, down: false, left: false, right: false };
    let idleFor = 0;
    let wandering = false;
    let last = performance.now();
    let raf = 0;
    let timer = 0;
    let dead = false;
    let pointers = 0;
    let start: { x: number; y: number; t: number; id: number } | null = null;
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    let reduced = media.matches;

    const overlaps = (
      a: { left: number; right: number; top: number; bottom: number },
      b: { left: number; right: number; top: number; bottom: number },
    ) => a.left < b.right - 4 && a.right > b.left + 4 && a.top < b.bottom - 4 && a.bottom > b.top + 4;

    let kept: { side: "above" | "below"; dx: number; dy: number } | null = null;
    const placeBubble = (el: HTMLElement, moving: boolean) => {
      const bubble = el.querySelector<HTMLElement>(".beda-bubble");
      if (!bubble) return;
      const pad = 8;
      const place = (side: "above" | "below", dx: number) => {
        el.dataset.bubbleSide = side;
        el.style.setProperty("--bubble-x", `${dx}px`);
      };
      const frameBox = frame.getBoundingClientRect();
      place("above", 0);
      el.style.setProperty("--bubble-y", "0px");
      const box = bubble.getBoundingClientRect();
      let bubbleSide: "above" | "below" = box.top < frameBox.top + pad ? "below" : "above";
      place(bubbleSide, 0);
      el.style.setProperty("--bubble-y", "0px");
      const baseBox = bubble.getBoundingClientRect();
      const journalBox =
        frame.querySelector<HTMLElement>(".beda-journal-prop")?.getBoundingClientRect() ?? null;
      const props = [
        ...frame.querySelectorAll<HTMLElement>(
          ".beda-bed, .beda-cabinet, .beda-plant, .beda-journal-prop, .beda-progress-frame, .beda-mirror-sink, .beda-shelf, .beda-sink",
        ),
        ...(frame.closest(".beda-game") ?? frame).querySelectorAll<HTMLElement>(
          ".beda-quest, .beda-hud > *, .beda-door, .beda-intro-reset, .beda-ai-pill, .beda-visitor",
        ),
      ].map((item) => item.getBoundingClientRect());
      const figure = el.querySelector(".bd-figure")?.getBoundingClientRect() ?? null;
      const label = el.querySelector(".beda-pretty")?.getBoundingClientRect() ?? null;
      const shifted = (dx: number, dy: number) => ({
        left: baseBox.left + dx,
        right: baseBox.right + dx,
        top: baseBox.top + dy,
        bottom: baseBox.bottom + dy,
      });
      const onScreen = (rect: { left: number; right: number; top: number; bottom: number }) =>
        rect.left >= frameBox.left + pad &&
        rect.right <= frameBox.right - pad &&
        rect.top >= frameBox.top + pad &&
        rect.bottom <= frameBox.bottom - pad;
      const hitsFurniture = (rect: { left: number; right: number; top: number; bottom: number }) =>
        props.some((item) => overlaps(rect, item)) ||
        (figure != null && overlaps(rect, figure)) ||
        (label != null && overlaps(rect, label));
      const hitsJournal = (rect: { left: number; right: number; top: number; bottom: number }) =>
        journalBox != null && overlaps(rect, journalBox);
      // While she walks, stay where the bubble already is if that is still clear.
      if (moving && kept && kept.side === bubbleSide) {
        const rect = shifted(kept.dx, kept.dy);
        if (onScreen(rect) && !hitsFurniture(rect) && !hitsJournal(rect)) {
          place(bubbleSide, kept.dx);
          el.style.setProperty("--bubble-y", `${kept.dy}px`);
          return;
        }
      }
      const wide = frameBox.width >= 700;
      const dySteps = wide ? [0, -48, -96, -140, 72, 120, -168, 200] : [0, -36, -72, 64, 108, -108, 148];
      const dxSteps = wide
        ? [0, 64, -64, 128, -128, 192, -192, 256, -256]
        : [0, 48, -48, 96, -96, 144, -144, 192, -192];
      let best: { dx: number; dy: number; score: number } | null = null;
      for (const dy of dySteps) {
        for (const dx of dxSteps) {
          const rect = shifted(dx, dy);
          if (!onScreen(rect) || hitsFurniture(rect) || hitsJournal(rect)) continue;
          const score = Math.abs(dx) + Math.abs(dy) + (wide && bubbleSide === "below" ? 80 : 0);
          if (!best || score < best.score) best = { dx, dy, score };
        }
      }
      // With no clear spot, overlapping furniture beats being cut off by the wall.
      const inside = Math.max(
        frameBox.left + pad - baseBox.left,
        Math.min(0, frameBox.right - pad - baseBox.right),
      );
      let dx = best?.dx ?? inside;
      let dy = best?.dy ?? 0;
      if (journalBox) {
        let rect = shifted(dx, dy);
        if (hitsJournal(rect)) {
          const padJournal = 10;
          const pushRight = journalBox.right - baseBox.left + padJournal;
          const pushLeft = journalBox.left - baseBox.right - padJournal;
          const candidates = [
            { dx: pushRight, dy },
            { dx: pushLeft, dy },
            { dx: pushRight, dy: -80 },
            { dx: pushLeft, dy: -80 },
          ];
          for (const pick of candidates) {
            rect = shifted(pick.dx, pick.dy);
            if (onScreen(rect) && !hitsJournal(rect) && !hitsFurniture(rect)) {
              dx = pick.dx;
              dy = pick.dy;
              break;
            }
          }
        }
      }
      if (wide && journalBox && hitsJournal(shifted(dx, dy))) {
        bubbleSide = "above";
        place(bubbleSide, dx);
        el.style.setProperty("--bubble-y", `${dy - 24}px`);
        return;
      }
      kept = { side: bubbleSide, dx, dy };
      place(bubbleSide, dx);
      el.style.setProperty("--bubble-y", `${dy}px`);
    };

    let stillFor = 0;
    const placeCaption = (el: HTMLElement, moving: boolean, rawDt: number) => {
      if (moving) stillFor = 0;
      else stillFor += rawDt;
      // The one-time floor hint sits where the caption lands on short screens.
      const hint = (frame.closest(".beda-game") ?? frame)
        .querySelector(".beda-floor-hint")
        ?.getBoundingClientRect();
      const label = el.querySelector(".beda-pretty")?.getBoundingClientRect();
      const covered = hint != null && label != null && overlaps(label, hint);
      el.dataset.caption = !moving && stillFor > 1 && !covered ? "in" : "out";
    };

    const placeDepth = (el: HTMLElement) => {
      const feet = el.getBoundingClientRect().bottom;
      for (const item of frame.querySelectorAll<HTMLElement>(
        ".beda-bed, .beda-cabinet, .beda-plant, .beda-journal-prop, .beda-progress-frame, .beda-mirror-sink, .beda-shelf, .beda-sink",
      )) {
        const base = item.getBoundingClientRect().bottom;
        const layer = roomPropCovers(feet, base) ? 48 : 36;
        /* Cosmetic shelf shares the mirror corner; stay above mirror for a 44px tap target. */
        const z = item.classList.contains("beda-shelf") ? layer + 1 : layer;
        item.style.zIndex = String(z);
      }
    };

    const applySeal = () => {
      if (!base) return;
      grid = cloneGrid(base);
      const root = frame.closest(".beda-game") ?? frame.parentElement;
      const nav = root?.querySelector<HTMLElement>(".beda-nav");
      const scene = frame.getBoundingClientRect();
      if (nav && scene.height >= 1) {
        sealRoomNav(grid, (nav.getBoundingClientRect().top - scene.top) / scene.height);
      }
      const span = reachRef.current;
      const figure = heroRef.current?.offsetWidth ?? 0;
      if (span && figure > 0 && scene.width >= 1) sealRoomSides(grid, scene.width, figure, span);
      const visitor = frame.querySelector<HTMLElement>(".beda-visitor");
      if (visitor && figure > 0 && scene.width >= 1) {
        const edge = visitor.getBoundingClientRect().right - scene.left + figure * 0.32;
        blockRoomRect(grid, { x0: 0, y0: 0, x1: Math.min(0.6, edge / scene.width), y1: 1.01 });
      }
      if (!isWalkable(grid, travel.x, travel.y)) {
        const stand = nearestWalkable(grid, travel.x, travel.y);
        travel = { ...createTravel(stand), face: travel.face, faceTo: travel.faceTo };
      }
    };
    resealRef.current = () => {
      applySeal();
      kick();
    };

    const moveDest = ensureDomMoveDest(frame);
    let rippleKey = 0;
    let shownPose: FootPose = footPose(0, false, false, null, 1);
    let settle = 1;
    const syncMoveDest = (nextTravel: Travel, replay?: boolean) => {
      // The floor marker answers a tap. An idle stroll has no target ring.
      const target = !wandering && isWalkingTo(nextTravel) ? travelEndpoint(nextTravel) : null;
      if (replay) rippleKey += 1;
      paintDomMoveDest(moveDest, target, {
        reduced,
        rippleKey: replay ? rippleKey : undefined,
      });
    };
    const paint = (moving: boolean, rawDt: number) => {
      const el = heroRef.current;
      if (!el) return;
      const width = frame.clientWidth || 390;
      const height = frame.clientHeight || 844;
      const screenDir = travel.heading
        ? { x: travel.heading.x * width, y: travel.heading.y * height }
        : null;
      const live = footPose(travel.phase, moving, reduced, screenDir, travel.face < 0 ? -1 : 1);
      let pose = live;
      if (moving) {
        shownPose = live;
        settle = 0;
      } else if (settle < 1) {
        settle = Math.min(1, settle + Math.min(0.05, rawDt) / GAIT_SETTLE_S);
        const k = settle * settle * (3 - 2 * settle);
        pose = blendFeet(shownPose, k);
      }
      const stride = el.querySelector<HTMLElement>(".beda-stride");
      el.style.setProperty("--rx", travel.x.toFixed(4));
      el.style.setProperty("--ry", travel.y.toFixed(4));
      const gait = reduced ? 0 : moving ? 1 : 1 - settle;
      setGaitVars(el.style, gaitFrame(pose, gait, stride?.clientWidth || el.clientWidth || 180));
      el.style.setProperty("--face-x", travel.face.toFixed(3));
      el.style.zIndex = String(roomSortIndex(travel.y));
      el.dataset.nx = travel.x.toFixed(4);
      el.dataset.ny = travel.y.toFixed(4);
      el.dataset.stepping = moving || settle < 1 ? "1" : "0";
      el.dataset.face = travel.faceTo < 0 ? "left" : "right";
      placeBubble(el, moving);
      placeCaption(el, moving, rawDt);
      placeDepth(el);
      syncMoveDest(travel);
    };

    const aim = (x: number, y: number) => {
      if (!grid || holdRef.current) return;
      applySeal();
      travel = queueTap(travel, grid, { x, y });
      wandering = false;
      syncMoveDest(travel, true);
      idleFor = 0;
      kick();
    };

    const tick = (now: number) => {
      raf = 0;
      const rawDt = Math.max(0, (now - last) / 1000);
      const dt = Math.min(0.05, rawDt);
      last = now;
      if (grid && !holdRef.current) {
        const width = frame.clientWidth || 390;
        const height = frame.clientHeight || 844;
        const dir = directionFromKeys(held);
        const before = { x: travel.x, y: travel.y };
        travel = stepTravel(travel, dt, grid, { dir, cruise: roomCruise(width), width, height });
        if (!Number.isFinite(travel.x) || !Number.isFinite(travel.y)) {
          const stand = nearestWalkable(grid, before.x, before.y);
          travel = { ...createTravel(stand), face: travel.face, faceTo: travel.faceTo };
        }
        const going = Boolean(dir) || Boolean(travel.goal) || travel.speed > 0;
        if (!going) {
          idleFor += dt;
          if (!reduced && !asleepRef.current && idleFor > WANDER_AFTER_S) {
            idleFor = 0;
            const goal = roomWanderGoal(grid, travel);
            if (goal) {
              travel = queueTap(travel, grid, goal);
              wandering = true;
            }
          }
        } else {
          idleFor = 0;
        }
      }
      const moving = Boolean(directionFromKeys(held)) || Boolean(travel.goal) || travel.speed > 0.01;
      paint(moving, rawDt);
      if (dead) return;
      if ((moving || settle < 1) && !holdRef.current) raf = requestAnimationFrame(tick);
      else
        timer = window.setTimeout(() => {
          raf = requestAnimationFrame(tick);
        }, 250);
    };

    const kick = () => {
      window.clearTimeout(timer);
      timer = 0;
      if (raf) return;
      last = performance.now();
      raf = requestAnimationFrame(tick);
    };

    const onReduce = () => {
      reduced = media.matches;
      syncMoveDest(travel);
    };
    media.addEventListener("change", onReduce);

    const onDown = (event: PointerEvent) => {
      pointers += 1;
      if (event.button !== 0 || holdRef.current) return;
      const target = event.target;
      if (target instanceof Element && target.closest("button, a, input, textarea, select")) return;
      start = { x: event.clientX, y: event.clientY, t: performance.now(), id: event.pointerId };
    };
    const onUp = (event: PointerEvent) => {
      pointers = Math.max(0, pointers - 1);
      const began = start;
      if (began?.id === event.pointerId) start = null;
      if (!began || began.id !== event.pointerId || pointers > 0 || holdRef.current) return;
      const dist = Math.hypot(event.clientX - began.x, event.clientY - began.y);
      if (gestureKind(performance.now() - began.t, dist, 1) !== "tap") return;
      const rect = frame.getBoundingClientRect();
      if (rect.width < 1 || rect.height < 1) return;
      aim((event.clientX - rect.left) / rect.width, (event.clientY - rect.top) / rect.height);
    };
    frame.addEventListener("pointerdown", onDown);
    frame.addEventListener("pointerup", onUp);
    frame.addEventListener("pointercancel", onUp);

    const keyDir = (key: string): keyof KeyDirs | null =>
      key === "ArrowUp" ? "up" : key === "ArrowDown" ? "down" : key === "ArrowLeft" ? "left" : key === "ArrowRight" ? "right" : null;
    const onKeyDown = (event: KeyboardEvent) => {
      if (holdRef.current) return;
      const target = event.target;
      if (target instanceof Element && target.closest("input, textarea, select")) return;
      const dir = keyDir(event.key);
      if (!dir) return;
      held[dir] = true;
      wandering = false;
      event.preventDefault();
      idleFor = 0;
      kick();
    };
    const onKeyUp = (event: KeyboardEvent) => {
      const dir = keyDir(event.key);
      if (!dir) return;
      held[dir] = false;
      kick();
    };
    const onBlur = () => {
      held.up = false;
      held.down = false;
      held.left = false;
      held.right = false;
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    window.addEventListener("resize", applySeal);

    const image = new Image();
    image.src = mascotAssetUrl(ROOM_WALK_MASK);
    void image
      .decode()
      .then(() => {
        if (dead) return;
        const canvas = document.createElement("canvas");
        canvas.width = image.naturalWidth;
        canvas.height = image.naturalHeight;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (!ctx) return;
        ctx.drawImage(image, 0, 0);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const size = gridSize(ROOM_WORLD, ROOM_WORLD);
        base = gridFromMask(imageData.data, canvas.width, canvas.height, size.cols, size.rows);
        applySeal();
        if (grid) {
          const stand = nearestWalkable(grid, travel.x, travel.y);
          travel = { ...travel, x: stand.x, y: stand.y };
        }
        paint(false, 0);
      })
      .catch(() => {
        if (dead) return;
        base = roomWalkGrid();
        applySeal();
      });

    paint(false, 0);
    kick();

    return () => {
      dead = true;
      resealRef.current = null;
      paintDomMoveDest(moveDest, null, { reduced });
      cancelAnimationFrame(raf);
      window.clearTimeout(timer);
      media.removeEventListener("change", onReduce);
      frame.removeEventListener("pointerdown", onDown);
      frame.removeEventListener("pointerup", onUp);
      frame.removeEventListener("pointercancel", onUp);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("resize", applySeal);
    };
  }, [enabled]);

  useEffect(() => {
    resealRef.current?.();
  }, [reach?.left, reach?.right, guest]);

  return { frameRef, heroRef };
}
