import { Graphics } from "pixi.js";

import type { SpawnFrame } from "@/lib/mascot/game/beda-spawn-effect";

const ISOMETRIC_RY = 0.34;
/** Second tighten pass after PR #224 (~35–40% smaller rings at peak). */
const SPAWN_RING_TIGHT = 0.62;

export function pixiLocalFigureReady(figure: {
  nodes: unknown | null;
  sheet: unknown | null;
  root: { children: readonly { height?: number; visible?: boolean }[] };
}): boolean {
  if (figure.nodes && figure.sheet) return true;
  for (const child of figure.root.children) {
    if (child.visible === false) continue;
    if ((child.height ?? 0) > 12) return true;
  }
  return false;
}

function groundEllipse(
  gfx: Graphics,
  rx: number,
  ry: number,
  stroke: { color: number; width: number; alpha: number },
) {
  gfx.ellipse(0, 0, rx, ry);
  gfx.stroke(stroke);
}

/** Ground portal + perspective rings + halo + sparkles for Pixi lobby arrivals. */
export function paintPixiSpawnBurst(gfx: Graphics, frame: SpawnFrame, footScale: number, reduced: boolean): void {
  gfx.clear();
  if (frame.done) return;
  const u = Math.max(52, footScale);
  const ryScale = ISOMETRIC_RY;
  const tight = SPAWN_RING_TIGHT;

  if (reduced) {
    const padA = 0.38 + frame.portal * 0.28;
    const rx = u * 0.29 * tight;
    const ry = rx * ryScale;
    gfx.ellipse(0, 2, rx, ry);
    gfx.fill({ color: 0x7cf4d8, alpha: padA * 0.45 });
    gfx.ellipse(0, 1, rx * 0.72, ry * 0.72);
    gfx.fill({ color: 0xfff6d6, alpha: padA * 0.35 });
    groundEllipse(gfx, rx * 1.02, ry * 1.02, { color: 0x34d399, width: 3, alpha: padA * 0.55 });
    const haloH = u * 0.38 * tight;
    const haloW = u * 0.12 * tight;
    gfx.roundRect(-haloW / 2, -haloH, haloW, haloH, haloW * 0.35);
    gfx.fill({ color: 0xe0fff8, alpha: frame.halo * 0.32 });
    return;
  }

  const portalPulse = frame.portal;
  const padRx = u * (0.24 + portalPulse * 0.13) * tight;
  const padRy = padRx * ryScale;
  gfx.ellipse(0, 3, padRx * 1.08, padRy * 1.08);
  gfx.fill({ color: 0x5eead4, alpha: 0.22 + portalPulse * 0.48 });
  gfx.ellipse(0, 2, padRx * 0.92, padRy * 0.92);
  gfx.fill({ color: 0x7cf4d8, alpha: 0.28 + portalPulse * 0.42 });
  gfx.ellipse(0, 1, padRx * 0.58, padRy * 0.58);
  gfx.fill({ color: 0xfff6d6, alpha: 0.35 + portalPulse * 0.35 });

  const ring1Rx = u * (0.23 + frame.ring * 0.59) * tight;
  const ring1Ry = ring1Rx * ryScale;
  const ring1A = (1 - frame.t * 0.85) * 0.92;
  gfx.ellipse(0, 0, ring1Rx, ring1Ry);
  gfx.fill({ color: 0x5eead4, alpha: ring1A * 0.22 });
  gfx.stroke({ color: 0x34d399, width: 4, alpha: ring1A * 0.92 });
  gfx.ellipse(0, 0, ring1Rx * 0.9, ring1Ry * 0.9);
  gfx.stroke({ color: 0xffffff, width: 3, alpha: ring1A * 0.88 });
  gfx.ellipse(0, 0, ring1Rx * 0.78, ring1Ry * 0.78);
  gfx.stroke({ color: 0xfff4c2, width: 2, alpha: ring1A * 0.95 });

  const ring2Rx = u * (0.2 + frame.ripple2 * 0.64) * tight;
  const ring2Ry = ring2Rx * ryScale;
  const ring2A = (1 - frame.t * 0.92) * 0.85;
  gfx.ellipse(0, 0, ring2Rx, ring2Ry);
  gfx.stroke({ color: 0xfbbf24, width: 3, alpha: ring2A * 0.85 });
  gfx.ellipse(0, 0, ring2Rx * 0.88, ring2Ry * 0.88);
  gfx.stroke({ color: 0xfde68a, width: 3, alpha: ring2A * 0.72 });

  const haloH = u * (0.42 + frame.halo * 1.05) * tight;
  const haloW = u * (0.17 + frame.halo * 0.12) * tight;
  const haloA = frame.halo * 0.42;
  gfx.roundRect(-haloW / 2, -haloH, haloW, haloH, haloW * 0.42);
  gfx.fill({ color: 0xcffafe, alpha: haloA * 0.55 });
  gfx.roundRect(-haloW * 0.42, -haloH * 0.95, haloW * 0.84, haloH * 0.9, haloW * 0.3);
  gfx.fill({ color: 0xfff8e1, alpha: haloA * 0.48 });

  if (frame.sparkle > 0.03) {
    const spark = frame.sparkle;
    const peak = spark * 0.95;
    const motes: [number, number, number, number][] = [
      [-0.26, -0.35, 0x34d399, 5.5],
      [0.24, -0.39, 0xfbbf24, 5],
      [-0.09, -0.51, 0xffffff, 6],
      [0.16, -0.31, 0xf472b6, 4.5],
      [0.32, -0.23, 0x34d399, 4],
      [-0.35, -0.26, 0xfde68a, 3.5],
    ];
    for (const [nx, ny, color, size] of motes) {
      const r = size * (0.55 + spark * 0.45);
      gfx.star(nx * u * tight, ny * u * tight, 4, r * tight, r * 0.42 * tight, frame.t * 0.8);
      gfx.fill({ color, alpha: peak });
    }
  }
}