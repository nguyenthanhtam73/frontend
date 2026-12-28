/**
 * Lifetime checks for the Pixi shell. A load that finishes after unmount
 * must not touch the stage, and a pending recenter timer must be cleared.
 */

export type ShellLife = {
  destroyed: boolean;
  recenterTimer: number;
};

export function createShellLife(): ShellLife {
  return { destroyed: false, recenterTimer: 0 };
}

/** Run `attach` only while the shell is still mounted. Returns false if it was skipped. */
export function attachIfMounted<T>(life: ShellLife, value: T, attach: (value: T) => void): boolean {
  if (life.destroyed) return false;
  attach(value);
  return true;
}

export function scheduleRecenterResume(
  life: ShellLife,
  delayMs: number,
  resume: () => void,
  setTimer: (fn: () => void, ms: number) => number,
  clearTimer: (id: number) => void,
): void {
  if (life.recenterTimer) clearTimer(life.recenterTimer);
  life.recenterTimer = setTimer(() => {
    life.recenterTimer = 0;
    if (!life.destroyed) resume();
  }, delayMs);
}

export function destroyShellLife(life: ShellLife, clearTimer: (id: number) => void): void {
  life.destroyed = true;
  if (!life.recenterTimer) return;
  clearTimer(life.recenterTimer);
  life.recenterTimer = 0;
}

/**
 * How long a visible canvas may stay blank before the DOM scene takes over.
 * A cold load on iPad Safari (bundle, then textures) can pass 4s under memory pressure.
 */
export const PIXI_READY_MS = 12_000;

/** How long a lost context gets to come back before a fresh canvas is tried anyway. */
export const PIXI_RESTORE_WAIT_MS = 2000;

export type PixiEngine = "webgl2" | "webgl1" | "canvas";

export type PixiFailReason = "ready-timeout" | "init-failed" | "context-lost";

export type PixiAttempt = {
  engine: PixiEngine;
  preference: "webgl" | "canvas";
  preferWebGLVersion: 1 | 2;
  powerPreference: "low-power" | "default";
};

/** Tried in order, each on a fresh canvas, until one starts. */
export const PIXI_ATTEMPTS: readonly PixiAttempt[] = [
  { engine: "webgl2", preference: "webgl", preferWebGLVersion: 2, powerPreference: "low-power" },
  { engine: "webgl1", preference: "webgl", preferWebGLVersion: 1, powerPreference: "default" },
  { engine: "canvas", preference: "canvas", preferWebGLVersion: 1, powerPreference: "default" },
];

export function logBedaEngine(engine: "pixi" | "dom", detail: string): void {
  if (engine === "pixi") console.info(`[beda] engine=pixi renderer=${detail}`);
  else console.warn(`[beda] engine=dom reason=${detail}`);
}

type VisibilityTarget = {
  readonly hidden?: boolean;
  addEventListener: (type: "visibilitychange", listener: () => void) => void;
  removeEventListener: (type: "visibilitychange", listener: () => void) => void;
};

/**
 * Calls `expire` after `ms` with the page visible. A hidden tab draws no frames,
 * so the wait starts over when the page comes back. Returns the cancel function.
 */
export function startVisibleTimer(ms: number, expire: () => void, page: VisibilityTarget = document): () => void {
  let id: ReturnType<typeof setTimeout> | undefined;
  const cancel = () => {
    clearTimeout(id);
    page.removeEventListener("visibilitychange", arm);
  };
  const arm = () => {
    clearTimeout(id);
    if (page.hidden) return;
    id = setTimeout(() => {
      cancel();
      expire();
    }, ms);
  };
  page.addEventListener("visibilitychange", arm);
  arm();
  return cancel;
}

/**
 * The first claim wins: the ready shell, the failure, or the timeout.
 * A resolve that arrives after that is ignored by the caller.
 */
export function createPixiStartGate(): { claim: () => boolean } {
  let settled = false;
  return {
    claim() {
      if (settled) return false;
      settled = true;
      return true;
    },
  };
}

/**
 * The watchdog stays armed after `app.init` resolves.
 * Only a confirmed frame disarms it. Context loss still fails the canvas.
 */
export function createFrameWatch(): {
  readonly armed: boolean;
  readonly inited: boolean;
  readonly failed: boolean;
  noteInit: () => void;
  noteFrame: () => boolean;
  fail: (force?: boolean) => boolean;
} {
  let inited = false;
  let framed = false;
  let failed = false;
  return {
    get armed() {
      return !framed && !failed;
    },
    get inited() {
      return inited;
    },
    get failed() {
      return failed;
    },
    noteInit() {
      inited = true;
    },
    noteFrame() {
      if (framed || failed) return false;
      framed = true;
      return true;
    },
    fail(force = false) {
      if (failed) return false;
      if (framed && !force) return false;
      failed = true;
      return true;
    },
  };
}

/** Drop the loading spinner. Report the failure only if the host is still on the page. */
export function notePixiInitFailed(
  dataset: { loading?: string },
  unmounted: boolean,
  onError?: () => void,
): void {
  delete dataset.loading;
  if (!unmounted) onError?.();
}
