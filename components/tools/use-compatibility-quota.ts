"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { fetchCompatibilityQuota } from "@/lib/api/compatibility";
import type { AiQuota } from "@/lib/tools/compatibility/ai";

export type QuotaState = { status: "loading" } | { status: "failed" } | { status: "ready"; quota: AiQuota };

/** The signed-in viewer's AI checks left. Nothing is requested until `enabled`. */
export function useCompatibilityQuota(enabled: boolean) {
  const [state, setState] = useState<QuotaState>({ status: "loading" });
  const request = useRef(0);

  const load = useCallback(async () => {
    const current = ++request.current;
    try {
      const quota = await fetchCompatibilityQuota();
      if (current === request.current) setState({ status: "ready", quota });
    } catch {
      if (current !== request.current) return;
      setState((previous) => (previous.status === "ready" ? previous : { status: "failed" }));
    }
  }, []);

  const apply = useCallback(
    (quota: AiQuota | null) => {
      if (!quota) {
        void load();
        return;
      }
      request.current += 1;
      setState({ status: "ready", quota });
    },
    [load],
  );

  const retry = useCallback(() => {
    setState({ status: "loading" });
    void load();
  }, [load]);

  useEffect(() => {
    if (!enabled) {
      request.current += 1;
      setState({ status: "loading" });
      return;
    }
    void load();
  }, [enabled, load]);

  const quota = state.status === "ready" ? state.quota : null;
  const exhausted = quota !== null && quota.remaining === 0;
  const nextAvailableAt = quota?.next_available_at ?? null;

  // Unlock the button if the page is still open when the window rolls over.
  useEffect(() => {
    if (!exhausted || !nextAvailableAt) return;
    const wait = Date.parse(nextAvailableAt) - Date.now();
    if (!(wait > 0 && wait < 24 * 60 * 60 * 1000)) return;
    const timer = window.setTimeout(() => void load(), wait + 1000);
    return () => window.clearTimeout(timer);
  }, [exhausted, nextAvailableAt, load]);

  return { state, quota, exhausted, apply, retry };
}
