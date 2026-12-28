"use client";

import { useEffect, useRef, useState } from "react";

import { BeDaGameOpening, type BeDaLoadingMessage } from "@/components/mascot/game/be-da-game-opening";
import type { ShellApi, ShellSnapshot } from "@/lib/game/core/types";
import type { BeDaGender } from "@/lib/mascot/model";
import type { JoystickDrive } from "@/lib/mascot/game/virtual-joystick";
import { GAME_GATE_RETRY_MS } from "@/components/mascot/game/be-da-game-gate";
import {
  PIXI_ATTEMPTS,
  PIXI_READY_MS,
  PIXI_RESTORE_WAIT_MS,
  createFrameWatch,
  logBedaEngine,
  notePixiInitFailed,
  startVisibleTimer,
  type PixiAttempt,
  type PixiEngine,
  type PixiFailReason,
} from "@/lib/mascot/game/shell/pixi-guard";

type PixiHandle = { destroy: () => void; pause?: () => void; engine?: PixiEngine };

/** One canvas and the shell drawing on it. A retry always gets a new one. */
type PixiRun = {
  canvas: HTMLCanvasElement;
  index: number;
  handle: PixiHandle | null;
  watch: ReturnType<typeof createFrameWatch>;
  unlisten: () => void;
};

/**
 * Canvas host. Pixi itself is imported only after this mounts, and only on the
 * Bé Da routes that render the lobby or the private room.
 *
 * A failed start moves down `PIXI_ATTEMPTS`. A lost WebGL context gets one
 * rebuild. Only then does `onError` ask the owner to draw the DOM scene.
 */
export function BeDaPixiStage({
  scene,
  art,
  snapshot,
  labels,
  onWalk,
  getStick,
  onEmptyTap,
  getFollow,
  onManualWalk,
  api,
  onReady,
  onError,
  onRecover,
  readyTimeoutMs = PIXI_READY_MS,
  startShell,
}: {
  scene: ShellSnapshot["scene"];
  art: string;
  snapshot: () => ShellSnapshot;
  labels: { current: HTMLElement | null };
  onWalk?: (x: number, y: number, pace?: "walk" | "idle") => void;
  getStick?: () => JoystickDrive;
  onEmptyTap?: () => void;
  getFollow?: () => { x: number; y: number } | null;
  onManualWalk?: () => void;
  api?: { current: ShellApi };
  onReady?: (engine: PixiEngine) => void;
  onError?: (reason: PixiFailReason) => void;
  /** The context was lost and a new canvas is on its way. `onReady` follows. */
  onRecover?: () => void;
  /** Tests can shorten the wait. */
  readyTimeoutMs?: number;
  /** Tests can hold the shell open. The live room loads Pixi. */
  startShell?: (
    canvas: HTMLCanvasElement,
    hooks: { onFirstFrame: () => void },
    attempt: PixiAttempt,
  ) => Promise<PixiHandle>;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const snapshotRef = useRef(snapshot);
  const walkRef = useRef(onWalk);
  const stickRef = useRef(getStick);
  const emptyRef = useRef(onEmptyTap);
  const followRef = useRef(getFollow);
  const manualRef = useRef(onManualWalk);
  followRef.current = getFollow;
  manualRef.current = onManualWalk;
  snapshotRef.current = snapshot;
  walkRef.current = onWalk;
  stickRef.current = getStick;
  emptyRef.current = onEmptyTap;

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    host.dataset.loading = "1";
    let dead = false;
    let recovered = false;
    let run: PixiRun | null = null;
    let stopWatchdog = () => {};
    let stopRestoreWait = () => {};

    const begin =
      startShell ??
      ((node: HTMLCanvasElement, hooks: { onFirstFrame: () => void }, attempt: PixiAttempt) =>
        import("@/lib/mascot/game/shell/pixi-runtime").then((mod) =>
          mod.startPixiShell({
            canvas: node,
            attempt,
            labels,
            getSnapshot: () => snapshotRef.current(),
            onWalk: (x, y, pace) => walkRef.current?.(x, y, pace),
            getStick: () => stickRef.current?.() ?? { x: 0, y: 0, magnitude: 0, active: false },
            onEmptyTap: () => emptyRef.current?.(),
            getFollow: () => followRef.current?.() ?? null,
            onManualWalk: () => manualRef.current?.(),
            api,
            onFirstFrame: hooks.onFirstFrame,
          }),
        ));

    const drop = () => {
      const old = run;
      if (!old) return;
      run = null;
      old.unlisten();
      try {
        old.handle?.destroy();
      } catch {
        /* already destroyed */
      }
      old.canvas.remove();
    };

    const fail = (reason: PixiFailReason) => {
      if (dead) return;
      dead = true;
      stopWatchdog();
      stopRestoreWait();
      drop();
      notePixiInitFailed(host.dataset, false, () => {
        logBedaEngine("dom", reason);
        onError?.(reason);
      });
    };

    const armWatchdog = () => {
      stopWatchdog();
      stopWatchdog = startVisibleTimer(readyTimeoutMs, () => fail("ready-timeout"));
    };

    const rebuild = () => {
      stopRestoreWait();
      const index = run?.index ?? 0;
      drop();
      armWatchdog();
      mount(index);
    };

    const recover = (lost: PixiRun) => {
      if (recovered) {
        fail("context-lost");
        return;
      }
      recovered = true;
      stopWatchdog();
      lost.watch.fail(true);
      lost.handle?.pause?.();
      host.dataset.loading = "1";
      onRecover?.();
      // Safari does not always send `webglcontextrestored`.
      stopRestoreWait = startVisibleTimer(PIXI_RESTORE_WAIT_MS, rebuild);
    };

    function mount(index: number) {
      const attempt = PIXI_ATTEMPTS[index]!;
      const canvas = document.createElement("canvas");
      canvas.setAttribute("aria-hidden", "true");
      const onLost = (event: Event) => {
        // Without this the browser never restores the context.
        event.preventDefault();
        if (run === mine) recover(mine);
      };
      const onRestored = () => {
        if (run !== mine) return;
        stopRestoreWait();
        stopRestoreWait = startVisibleTimer(0, rebuild);
      };
      const mine: PixiRun = {
        canvas,
        index,
        handle: null,
        watch: createFrameWatch(),
        unlisten: () => {
          canvas.removeEventListener("webglcontextlost", onLost);
          canvas.removeEventListener("webglcontextrestored", onRestored);
        },
      };
      run = mine;
      canvas.addEventListener("webglcontextlost", onLost);
      canvas.addEventListener("webglcontextrestored", onRestored);
      host!.appendChild(canvas);
      void begin(
        canvas,
        {
          onFirstFrame: () => {
            if (dead || run !== mine || !mine.watch.noteFrame()) return;
            stopWatchdog();
            delete host!.dataset.loading;
            const engine = mine.handle?.engine ?? attempt.engine;
            host!.dataset.renderer = engine;
            logBedaEngine("pixi", engine);
            onReady?.(engine);
          },
        },
        attempt,
      )
        .then((next) => {
          if (dead || run !== mine) {
            next.destroy();
            canvas.remove();
            return;
          }
          mine.watch.noteInit();
          mine.handle = next;
        })
        .catch((error: unknown) => {
          // A lost context also rejects the start. The rebuild covers that one.
          if (dead || run !== mine || mine.watch.failed) return;
          console.warn(`[beda] pixi ${attempt.engine} failed to start`, error);
          drop();
          if (index + 1 < PIXI_ATTEMPTS.length) mount(index + 1);
          else fail("init-failed");
        });
    }

    armWatchdog();
    mount(0);
    return () => {
      dead = true;
      stopWatchdog();
      stopRestoreWait();
      drop();
    };
    // The snapshot is read from a ref so a position tick does not rebuild the canvas.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene]);

  return (
    <div ref={hostRef} className="beda-pixi-host" data-testid="beda-pixi" data-scene={scene} data-art={art} />
  );
}

/** Loading screen held over a scene while its first frame is still missing. */
export function BeDaDrawWait({
  retry,
  onRetry,
  open = true,
  gender,
  messageKey = "game.opening",
  testId = "beda-draw-wait",
}: {
  retry: boolean;
  onRetry: () => void;
  open?: boolean;
  gender?: BeDaGender | null;
  messageKey?: BeDaLoadingMessage;
  testId?: string;
}) {
  return (
    <BeDaGameOpening
      testId={testId}
      open={open}
      gender={gender}
      portal
      messageKey={messageKey}
      retry={retry}
      onRetry={onRetry}
      retryTestId="beda-draw-retry"
    />
  );
}

export function useDrawRetry(active: boolean): boolean {
  const [retry, setRetry] = useState(false);
  useEffect(() => {
    if (!active) {
      setRetry(false);
      return;
    }
    const timer = window.setTimeout(() => setRetry(true), GAME_GATE_RETRY_MS);
    return () => window.clearTimeout(timer);
  }, [active]);
  return retry;
}
