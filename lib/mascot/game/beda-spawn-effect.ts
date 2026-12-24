/**
 * Brief entrance pop when Bé Da (or a guest) appears in the lobby or spa floor.
 */

export const BEDA_SPAWN_MS = 650;
export const BEDA_SPAWN_REDUCED_MS = 120;

export type SpawnFrame = {
  /** 0 at start, 1 when finished. */
  t: number;
  /** Multiplier on the figure body (not the ground shadow). */
  scale: number;
  /** Figure opacity during the pop. */
  opacity: number;
  /** Sparkle ring radius in figure-relative units (0…1). */
  ring: number;
  /** Sparkle sparkle strength 0…1. */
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
    const opacity = raw < 0.5 ? 0.6 + raw * 0.8 : 1;
    return { t: raw, scale: 1, opacity: done ? 1 : opacity, ring: 0, sparkle: 0, done };
  }
  const pop = 1 - Math.pow(1 - raw, 2.4);
  const overshoot = raw < 0.42 ? Math.sin(raw * Math.PI * 2.2) * 0.06 * (1 - raw) : 0;
  const scale = done ? 1 : 0.82 + pop * 0.22 + overshoot;
  const opacity = done ? 1 : 0.35 + pop * 0.65;
  const ring = done ? 0 : (1 - raw) * 1.15;
  const sparkle = done ? 0 : Math.sin(raw * Math.PI) * (1 - raw * 0.35);
  return {
    t: raw,
    scale: done ? 1 : scale,
    opacity: done ? 1 : opacity,
    ring,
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
    el.style.removeProperty("--spawn-sparkle");
    el.classList.remove("beda-spawn-active");
    return;
  }
  el.dataset.spawn = "1";
  el.classList.add("beda-spawn-active");
  el.style.setProperty("--spawn-scale", String(frame.scale));
  el.style.setProperty("--spawn-opacity", String(frame.opacity));
  el.style.setProperty("--spawn-ring", String(frame.ring));
  el.style.setProperty("--spawn-sparkle", String(frame.sparkle));
}