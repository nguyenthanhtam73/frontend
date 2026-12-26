"use client";

import { useEffect, useRef, useState } from "react";

import { BeDaGameOpening, type BeDaLoadingMessage } from "@/components/mascot/game/be-da-game-opening";
import type { ShellApi, ShellSnapshot } from "@/lib/game/core/types";
import type { BeDaGender } from "@/lib/mascot/model";
import type { JoystickDrive } from "@/lib/mascot/game/virtual-joystick";
import { GAME_GATE_RETRY_MS } from "@/components/mascot/game/be-da-game-gate";
import { PIXI_READY_MS, createFrameWatch, notePixiInitFailed } from "@/lib/mascot/game/shell/pixi-guard";

type PixiHandle = { destroy: () => void };

/**
 * Canvas host. Pixi itself is imported only after this mounts, and only on the
 * Bé Da routes that render the lobby or the private room.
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
  onReady?: () => void;
  onError?: () => void;
  /** Tests can shorten the wait. The live room uses four seconds. */
  readyTimeoutMs?: number;
  /** Tests can hold the shell open. The live room loads Pixi. */
  startShell?: (canvas: HTMLCanvasElement, hooks: { onFirstFrame: () => void }) => Promise<PixiHandle>;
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
    const canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    host.dataset.loading = "1";
    host.appendChild(canvas);
    let dead = false;
    let torn = false;
    let handle: PixiHandle | null = null;
    const watch = createFrameWatch();
    const teardown = () => {
      if (torn) return;
      torn = true;
      window.clearTimeout(timer);
      canvas.removeEventListener("webglcontextlost", onLost);
      try {
        handle?.destroy();
      } catch {
        /* already destroyed */
      }
      handle = null;
      canvas.remove();
    };
    const fail = (force = false) => {
      if (dead) return;
      if (!watch.fail(force)) return;
      dead = true;
      teardown();
      notePixiInitFailed(host.dataset, false, onError);
    };
    const timer = window.setTimeout(() => fail(false), readyTimeoutMs);
    const onLost = (event: Event) => {
      event.preventDefault();
      fail(true);
    };
    canvas.addEventListener("webglcontextlost", onLost);
    const begin =
      startShell ??
      ((node: HTMLCanvasElement, hooks: { onFirstFrame: () => void }) =>
        import("@/lib/mascot/game/shell/pixi-runtime").then((mod) =>
          mod.startPixiShell({
            canvas: node,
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
    void begin(canvas, {
      onFirstFrame: () => {
        if (dead || !watch.noteFrame()) return;
        window.clearTimeout(timer);
        delete host.dataset.loading;
        onReady?.();
      },
    })
      .then((next) => {
        watch.noteInit();
        handle = next;
        if (dead || watch.failed) {
          next.destroy();
          handle = null;
          canvas.remove();
        }
      })
      .catch(() => {
        fail(false);
      });
    return () => {
      dead = true;
      teardown();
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
