import { Graphics } from "pixi.js";

import type { SpawnFrame } from "@/lib/mascot/game/beda-spawn-effect";

/** Ground portal + rings + halo + sparkle motes for Pixi lobby arrivals. */
export function paintPixiSpawnBurst(gfx: Graphics, frame: SpawnFrame, footScale: number, reduced: boolean): void {
  gfx.clear();
  if (frame.done) return;
  const u = Math.max(48, footScale);

  if (reduced) {
    const haloA = frame.opacity < 1 ? 0.28 + frame.opacity * 0.22 : 0.22;
    gfx.ellipse(0, 2, u * 0.42, u * 0.14);
    gfx.fill({ color: 0xfff0dc, alpha: haloA });
    gfx.circle(0, -u * 0.22, u * 0.34);
    gfx.fill({ color: 0xf5fff8, alpha: haloA * 0.65 });
    return;
  }

  const portalA = 0.22 + frame.portal * 0.42;
  gfx.ellipse(0, 4, u * (0.34 + frame.portal * 0.22), u * (0.11 + frame.portal * 0.07));
  gfx.fill({ color: 0xdff5e8, alpha: portalA });
  gfx.ellipse(0, 3, u * (0.28 + frame.portal * 0.16), u * (0.08 + frame.portal * 0.05));
  gfx.fill({ color: 0xfff4d4, alpha: portalA * 0.85 });

  const ring1 = 0.38 + frame.ring * 0.72;
  gfx.circle(0, 0, u * ring1);
  gfx.stroke({ color: 0xffe8c8, width: 2.5, alpha: (1 - frame.t) * 0.55 });

  const ring2 = 0.32 + frame.ripple2 * 0.85;
  gfx.circle(0, 0, u * ring2);
  gfx.stroke({ color: 0xf5c4d8, width: 1.8, alpha: (1 - frame.t * 0.92) * 0.48 });

  const haloH = u * (0.35 + frame.halo * 0.95);
  const haloW = u * (0.18 + frame.halo * 0.12);
  gfx.roundRect(-haloW / 2, -haloH, haloW, haloH, haloW * 0.4);
  gfx.fill({ color: 0xfffaf0, alpha: frame.halo * 0.28 });
  gfx.roundRect(-haloW * 0.35, -haloH * 0.92, haloW * 0.7, haloH * 0.88, haloW * 0.25);
  gfx.fill({ color: 0xe8fff0, alpha: frame.halo * 0.22 });

  if (frame.sparkle > 0.04) {
    const spark = frame.sparkle;
    const motes: [number, number, number][] = [
      [-0.42, -0.55, 0xa8f0c8],
      [0.38, -0.62, 0xffe8b0],
      [-0.18, -0.78, 0xffd0e8],
      [0.22, -0.48, 0xfff8e8],
      [0.52, -0.38, 0xf0ffe8],
    ];
    for (const [nx, ny, color] of motes) {
      const r = 2 + spark * 3.5;
      gfx.star(nx * u, ny * u, 4, r, r * 0.45, 0);
      gfx.fill({ color, alpha: spark * 0.9 });
    }
  }
}