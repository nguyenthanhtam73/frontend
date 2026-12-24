/**
 * Brief entrance pop when Bé Da (or a guest) appears in the lobby or spa floor.
 */

export const BEDA_SPAWN_MS = 1200;
export const BEDA_SPAWN_REDUCED_MS = 360;

export type SpawnFrame = {
  /** 0 at start, 1 when finished. */
  t: number;
  /** Multiplier on the figure body (not the ground shadow). */
  scale: number;
  /** Figure opacity during the pop. */
  opacity: number;
  /** Expanding ground ring radius (0…1). */
  ring: number;
  /** Second ripple ring (0…1). */
  ripple2: number;
  /** Soft portal fill on the ground (0…1). */
  portal: number;
  /** Rising light column / halo strength (0…1). */
  halo: number;
  /** Sparkle mote strength 0…1. */
  sparkle: number;
  done: boolean;
};

export function spawnDurationMs(reduced: boolean): number {
  return reduced ? BEDA_SPAWN_REDUCED_MS : BEDA_SPAWN_MS;
}

/** Ease-out pop curve; returns identity at t=1 with no residual offset. */
export function spawnFrame(elapsedMs: number, reduced = false): SpawnFrame {
  const dur = spawnDurationMs(reduced);
  const raw = dur <= 0 ? 1 : Math.min(1, Math.max(0, elapsedMs / dur));
  const done = raw >= 1;
  if (reduced) {
    const opacity = raw < 0.55 ? 0.72 + raw * 0.5 : 1;
    const halo = done ? 0 : 0.35 + (1 - raw) * 0.25;
    return {
      t: raw,
      scale: 1,
      opacity: done ? 1 : opacity,
      ring: 0,
      ripple2: 0,
      portal: halo * 0.6,
      halo,
      sparkle: 0,
      done,
    };
  }
  const ease = 1 - Math.pow(1 - raw, 2.1);
  const pop = 1 - Math.pow(1 - raw, 2.6);
  const overshoot = raw < 0.38 ? Math.sin(raw * Math.PI * 2.1) * 0.055 * (1 - raw) : 0;
  const scale = done ? 1 : 0.78 + pop * 0.24 + overshoot;
  const opacity = done ? 1 : Math.min(1, 0.28 + ease * 0.72);
  const ring = done ? 0 : ease * 1.05;
  const ripple2 = done ? 0 : Math.max(0, ease - 0.12) * 1.08;
  const portal = done ? 0 : Math.sin(raw * Math.PI) * (1 - raw * 0.2);
  const halo = done ? 0 : Math.sin(raw * Math.PI * 0.92) * (1 - raw * 0.15);
  const sparkle = done ? 0 : Math.sin(raw * Math.PI) * (1 - raw * 0.4);
  return {
    t: raw,
    scale: done ? 1 : scale,
    opacity: done ? 1 : opacity,
    ring,
    ripple2,
    portal,
    halo,
    sparkle,
    done,
  };
}

export function applySpawnDataset(el: HTMLElement, frame: SpawnFrame): void {
  if (frame.done) {
    delete el.dataset.spawn;
    el.style.removeProperty("--spawn-scale");
    el.style.removeProperty("--spawn-opacity");
    el.style.removeProperty("--spawn-ring");
    el.style.removeProperty("--spawn-ripple2");
    el.style.removeProperty("--spawn-portal");
    el.style.removeProperty("--spawn-halo");
    el.style.removeProperty("--spawn-sparkle");
    el.classList.remove("beda-spawn-active");
    return;
  }
  el.dataset.spawn = "1";
  el.classList.add("beda-spawn-active");
  el.style.setProperty("--spawn-scale", String(frame.scale));
  el.style.setProperty("--spawn-opacity", String(frame.opacity));
  el.style.setProperty("--spawn-ring", String(frame.ring));
  el.style.setProperty("--spawn-ripple2", String(frame.ripple2));
  el.style.setProperty("--spawn-portal", String(frame.portal));
  el.style.setProperty("--spawn-halo", String(frame.halo));
  el.style.setProperty("--spawn-sparkle", String(frame.sparkle));
}