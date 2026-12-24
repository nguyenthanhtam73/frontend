"use client";

import { useEffect, useRef, useState } from "react";

import {
  BEDA_SPAWN_MS,
  BEDA_SPAWN_REDUCED_MS,
  spawnFrame,
  applySpawnDataset,
} from "@/lib/mascot/game/beda-spawn-effect";

/** Track first appearance of actor ids and pulse spawn styling on their pose nodes. */
export function useBedaSpawnPulse(actorIds: readonly string[], reduced = false) {
  const seen = useRef(new Set<string>());
  const [active, setActive] = useState<ReadonlySet<string>>(() => new Set());
  const timers = useRef<number[]>([]);

  useEffect(() => {
    const added: string[] = [];
    for (const id of actorIds) {
      if (seen.current.has(id)) continue;
      seen.current.add(id);
      added.push(id);
    }
    if (added.length === 0) return;
    setActive((prev) => new Set([...prev, ...added]));
    const dur = reduced ? BEDA_SPAWN_REDUCED_MS + 40 : BEDA_SPAWN_MS + 40;
    for (const id of added) {
      const timer = window.setTimeout(() => {
        setActive((prev) => {
          if (!prev.has(id)) return prev;
          const next = new Set(prev);
          next.delete(id);
          return next;
        });
      }, dur);
      timers.current.push(timer);
    }
  }, [actorIds, reduced]);

  useEffect(
    () => () => {
      for (const t of timers.current) window.clearTimeout(t);
      timers.current = [];
    },
    [],
  );

  return active;
}

/** Drive spawn CSS variables on a single pose element for `active` ticks. */
export function useSpawnPaint(
  elRef: React.RefObject<HTMLElement | null>,
  active: boolean,
  reduced = false,
) {
  const start = useRef(0);
  const frameId = useRef(0);

  useEffect(() => {
    if (!active) return;
    start.current = performance.now();
    const tick = (now: number) => {
      const el = elRef.current;
      if (!el) {
        frameId.current = window.requestAnimationFrame(tick);
        return;
      }
      const frame = spawnFrame(now - start.current, reduced);
      applySpawnDataset(el, frame);
      if (!frame.done) frameId.current = window.requestAnimationFrame(tick);
    };
    frameId.current = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(frameId.current);
      const el = elRef.current;
      if (el) applySpawnDataset(el, spawnFrame(9999, reduced));
    };
  }, [active, elRef, reduced]);
}