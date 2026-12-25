/**
 * The Bé Da loading bar is one CSS animation. A single wait can pass through several
 * screens (server HTML, gate, chunk, first frame), so they share one clock that only
 * moves forward until the bar has finished.
 */

/** A screen that replaces another within this gap carries on from the same spot. */
export const BEDA_LOADING_HANDOFF_MS = 600;
const ELAPSED_VAR = "--beda-loading-elapsed";

export type BeDaLoadingSession = ReturnType<typeof createBeDaLoadingSession>;

export function createBeDaLoadingSession() {
  let startedAt = 0;
  let leftAt = Number.NEGATIVE_INFINITY;
  let screens = 0;
  let waiting = 0;
  let finished = false;
  const finishers = new Set<() => void>();

  return {
    /**
     * A screen is on the page and its bar has already run for `shownMs`.
     * Returns where on the clock it has to be, which is never less than that.
     */
    join(now: number, shownMs = 0): number {
      if (screens === 0 && (finished || now - leftAt > BEDA_LOADING_HANDOFF_MS)) startedAt = now;
      finished = false;
      startedAt = Math.min(startedAt, now - shownMs);
      screens += 1;
      return now - startedAt;
    },
    leave(now: number): void {
      screens -= 1;
      leftAt = now;
    },
    /** Marks a screen as still loading until the returned function runs. */
    hold(): () => void {
      waiting += 1;
      finished = false;
      return () => {
        waiting -= 1;
      };
    },
    /**
     * Runs `fill` once no screen is still loading. A closing screen must not show
     * a full bar while another one, further back, is still on its way.
     */
    whenFinished(fill: () => void): () => void {
      finishers.add(fill);
      if (waiting === 0) {
        finished = true;
        finishers.forEach((run) => run());
        finishers.clear();
      }
      return () => {
        finishers.delete(fill);
      };
    },
  };
}

type BarRoot = {
  style: { getPropertyValue(name: string): string; setProperty(name: string, value: string): void };
  setAttribute(name: string, value: string): void;
  querySelector(selector: string): {
    offsetWidth?: number;
    getAnimations?: () => readonly { startTime: unknown }[];
  } | null;
};

/**
 * Joins a screen to the session. Server HTML starts animating at first paint, long
 * before React mounts, so the time it has already run is read from the animation.
 */
export function joinLoadingBar(session: BeDaLoadingSession, root: BarRoot, now: number): void {
  const startTime = root.querySelector(".beda-loading-fill")?.getAnimations?.()[0]?.startTime;
  const running = typeof startTime === "number" ? Math.max(0, now - startTime) : 0;
  const offset = parseFloat(root.style.getPropertyValue(ELAPSED_VAR)) || 0;
  const elapsed = session.join(now, running + offset);
  root.style.setProperty(ELAPSED_VAR, `${Math.round(elapsed - running)}ms`);
}

/** Glides the bar from where it is to the end. React never touches these, so they stick. */
export function fillLoadingBar(root: BarRoot): void {
  const width = root.querySelector(".beda-loading-fill")?.offsetWidth ?? 0;
  root.style.setProperty("--beda-loading-from", `${width}px`);
  root.setAttribute("data-full", "1");
}
