import { Container, Graphics } from "pixi.js";

import type { WalkPoint } from "@/lib/mascot/game/lobby-walk";
import { depthRank } from "@/lib/mascot/game/walk";

const RIPPLE_MS = 480;
const RING_RX = 18;
const RING_RY = 8;
const MINT = 0xa8e6cf;
const MINT_RING = 0x7fd4b0;
const RING_STROKE = 0xffffff;

export type PixiMoveDest = {
  root: Container;
  ring: Graphics;
  ripple: Graphics;
  anchor: WalkPoint | null;
  rippleKey: number;
  rippleAt: number;
};

export function createPixiMoveDest(): PixiMoveDest {
  const root = new Container();
  root.eventMode = "none";
  root.interactiveChildren = false;
  const ring = new Graphics();
  ring.eventMode = "none";
  const ripple = new Graphics();
  ripple.eventMode = "none";
  root.addChild(ring, ripple);
  return { root, ring, ripple, anchor: null, rippleKey: 0, rippleAt: 0 };
}

function drawRing(gfx: Graphics) {
  gfx.clear();
  gfx.ellipse(0, 0, RING_RX, RING_RY);
  gfx.fill({ color: MINT, alpha: 0.42 });
  gfx.stroke({ color: RING_STROKE, width: 2.5, alpha: 0.92 });
  gfx.ellipse(0, 0, RING_RX + 6, RING_RY + 3);
  gfx.stroke({ color: MINT_RING, width: 1, alpha: 0.35 });
}

function drawRipple(gfx: Graphics, progress: number) {
  gfx.clear();
  if (progress <= 0 || progress >= 1) return;
  const scale = 0.25 + progress * 1.55;
  const alpha = (1 - progress) * 0.75;
  gfx.ellipse(0, 0, RING_RX * scale, RING_RY * scale);
  gfx.stroke({ color: RING_STROKE, width: 2.5, alpha });
  gfx.ellipse(0, 0, RING_RX * scale * 0.65, RING_RY * scale * 0.65);
  gfx.fill({ color: MINT, alpha: alpha * 0.5 });
}

export function aimPixiMoveDest(marker: PixiMoveDest, point: WalkPoint) {
  marker.anchor = point;
  marker.rippleKey += 1;
  marker.rippleAt = performance.now();
}

export function clearPixiMoveDest(marker: PixiMoveDest) {
  marker.anchor = null;
  marker.ring.clear();
  marker.ripple.clear();
  marker.root.visible = false;
}

export function paintPixiMoveDest(
  marker: PixiMoveDest,
  worldW: number,
  worldH: number,
  now: number,
  reduced: boolean,
) {
  if (!marker.anchor) {
    clearPixiMoveDest(marker);
    return;
  }
  marker.root.visible = true;
  marker.root.position.set(marker.anchor.x * worldW, marker.anchor.y * worldH);
  marker.root.zIndex = Math.max(1, depthRank(marker.anchor.y) - 2);
  drawRing(marker.ring);
  if (reduced) {
    marker.ripple.clear();
    marker.ring.alpha = 1;
    return;
  }
  const elapsed = now - marker.rippleAt;
  const rippleT = elapsed < RIPPLE_MS ? elapsed / RIPPLE_MS : 1;
  drawRipple(marker.ripple, rippleT);
  const breathe = 0.88 + 0.12 * Math.sin(now / 520);
  marker.ring.scale.set(breathe);
  marker.ring.alpha = 0.82 + 0.18 * Math.sin(now / 640 + 1);
}