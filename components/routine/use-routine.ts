"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { useQueryClient } from "@tanstack/react-query";

import { ApiError, apiGet, apiPost } from "@/lib/api-client";
import { getAccessToken, getRefreshToken } from "@/lib/auth-token";
import { redirectToLoginWithNext } from "@/lib/auth/redirect-to-login";
import { usageQueryKey } from "@/lib/api/usage";
import { routineTodayQueryKey } from "@/lib/routine/today-query";
import { routineDayKey } from "@/lib/routine/session-window";
import type {
  RoutineDTO,
  RoutineHistoryDTO,
  RoutineStepDTO,
} from "@/lib/types/routine";

import {
  cloneStepsForToday,
  emptyRoutine,
  isFreshlyEmpty,
  localId,
  overlayStepCompletions,
  stripStep,
  toLocal,
  type LocalRoutine,
  type StepSection,
} from "./routine-helpers";
import { createPendingTicks, createWriteQueue } from "./tick-sync";

const TICK_DEBOUNCE_MS = 750;

/**
 * Data + mutation hook for the Routine editor.
 *
 * Structural edits (add/remove/rename/reorder/notes) set `dirty` and only
 * persist on explicit Save (Free edit quota). Completion ticks autosave with
 * `save_kind=tick_only` against the last persisted snapshot so dirty titles
 * cannot ride along. Every write goes through one queue, and a failed tick
 * save puts the tick back.
 *
 * Nothing can be saved until a load succeeds, so a failed load never
 * overwrites the stored routine with an empty one.
 */
export type RoutineMessages = {
  needAuth: string;
  saveError: string;
  saveSuccess: string;
  autoSaved: string;
  /** Shown after tick autosave while structural edits are still dirty. */
  autoSavedDirty: string;
  tickSaveError: string;
};

export type TickError = { sections: StepSection[]; text: string };

type PersistResult =
  | { ok: true; routine: LocalRoutine }
  | { ok: false; code?: string; text: string };

export type FetchStatus = "idle" | "loading" | "success" | "error";

function mapRoutineApiError(json: { error?: { code?: string; message?: string } }, fallback: string) {
  const code = json.error?.code;
  if (code === "quota_exceeded") return "quota_exceeded";
  if (code === "premium_required") return "premium_required";
  return typeof json.error?.message === "string" ? json.error.message : fallback;
}

export type RoutineSaveKind = "tick_only" | "manual_edit" | "preference_only";

export function useRoutine(msg: RoutineMessages, locale = "vi") {
  const queryClient = useQueryClient();
  const [routine, setRoutineState] = useState<LocalRoutine>(emptyRoutine);
  const [history, setHistory] = useState<RoutineHistoryDTO | null>(null);
  const [status, setStatus] = useState<FetchStatus>("idle");
  const [loaded, setLoadedState] = useState(false);
  const [saving, setSaving] = useState(false);
  const [autoSaving, setAutoSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [tickError, setTickError] = useState<TickError | null>(null);
  const [saveSuccessTick, setSaveSuccessTick] = useState(0);
  const [dirty, setDirtyState] = useState(false);

  // Refs are written with the state, not on render: a queued save can start
  // before React has re-rendered.
  const latestRef = useRef<LocalRoutine>(routine);
  const setRoutine = useCallback((next: LocalRoutine | ((cur: LocalRoutine) => LocalRoutine)) => {
    latestRef.current = typeof next === "function" ? next(latestRef.current) : next;
    setRoutineState(latestRef.current);
  }, []);

  const dirtyRef = useRef(false);
  const setDirty = useCallback((next: boolean) => {
    dirtyRef.current = next;
    setDirtyState(next);
  }, []);

  const loadedRef = useRef(false);
  const setLoaded = useCallback((next: boolean) => {
    loadedRef.current = next;
    setLoadedState(next);
  }, []);

  const lastPersistedRef = useRef<LocalRoutine | null>(null);

  const [enqueue] = useState(createWriteQueue);
  const [pendingTicks] = useState(createPendingTicks);
  const skillModeRef = useRef<string | null>(null);
  const autoSaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** Bumped by structural edits, so a save response does not overwrite them. */
  const editRevRef = useRef(0);
  const savingRef = useRef(false);
  const skillSaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const redirectingRef = useRef(false);

  const clearPersistBaseline = useCallback(() => {
    lastPersistedRef.current = null;
  }, []);

  const clearTickTimer = useCallback(() => {
    if (autoSaveTimer.current) clearTimeout(autoSaveTimer.current);
    autoSaveTimer.current = null;
  }, []);

  const markEdited = useCallback(() => {
    editRevRef.current += 1;
    setDirty(true);
  }, [setDirty]);

  const handleUnauthorized = useCallback(() => {
    if (redirectingRef.current) return;
    redirectingRef.current = true;
    redirectToLoginWithNext(locale, "/routine");
  }, [locale]);

  const refreshHistorySilent = useCallback(async () => {
    if (!getAccessToken() && !getRefreshToken()) return;
    try {
      const history = await apiGet<RoutineHistoryDTO>("/api/v1/routines/history?range=30", {
        toastOnError: false,
      });
      if (history) setHistory(history);
    } catch (err) {
      if (err instanceof ApiError && err.kind === "unauthorized") {
        handleUnauthorized();
      }
    }
  }, [handleUnauthorized]);

  const rememberPersisted = useCallback((next: LocalRoutine) => {
    if (!next.saved) {
      clearPersistBaseline();
      return;
    }
    lastPersistedRef.current = next;
  }, [clearPersistBaseline]);

  const reload = useCallback(
    () =>
      enqueue(async () => {
        setStatus("loading");
        try {
          const [routine, history] = await Promise.all([
            apiGet<RoutineDTO>("/api/v1/routines", { toastOnError: false }),
            apiGet<RoutineHistoryDTO>("/api/v1/routines/history?range=30", {
              toastOnError: false,
            }).catch(() => null),
          ]);
          if (!routine) throw new Error("empty_response");
          queryClient.setQueryData(routineTodayQueryKey, routine);
          const next = toLocal(routine);
          rememberPersisted(next);
          setRoutine(pendingTicks.overlay(next));
          setDirty(false);
          setTickError(null);
          if (history) setHistory(history);
          setLoaded(true);
          setStatus("success");
        } catch (err) {
          clearTickTimer();
          pendingTicks.clear();
          clearPersistBaseline();
          if (err instanceof ApiError && err.kind === "unauthorized") {
            handleUnauthorized();
            return;
          }
          setLoaded(false);
          setDirty(false);
          setSaveMsg(null);
          setStatus("error");
        }
      }),
    [
      enqueue,
      pendingTicks,
      queryClient,
      rememberPersisted,
      handleUnauthorized,
      clearPersistBaseline,
      clearTickTimer,
      setRoutine,
      setDirty,
      setLoaded,
    ],
  );

  useEffect(() => {
    void reload();
  }, [reload]);

  const patchSteps = useCallback(
    (section: StepSection, fn: (cur: RoutineStepDTO[]) => RoutineStepDTO[], structural: boolean) => {
      setRoutine((cur) => ({ ...cur, [section]: fn(cur[section]) }));
      if (structural) markEdited();
    },
    [setRoutine, markEdited],
  );

  const addStep = useCallback(
    (section: StepSection, fromAI?: RoutineStepDTO) => {
      const next: RoutineStepDTO = fromAI
        ? { ...fromAI, id: localId(), completed: false }
        : { id: localId(), title: "", category: "other", completed: false };
      patchSteps(section, (cur) => [...cur, next], true);
    },
    [patchSteps],
  );

  const removeStep = useCallback(
    (section: StepSection, id: string) => {
      patchSteps(section, (cur) => cur.filter((s) => s.id !== id), true);
    },
    [patchSteps],
  );

  const moveStep = useCallback(
    (section: StepSection, id: string, delta: -1 | 1) => {
      patchSteps(
        section,
        (cur) => {
          const idx = cur.findIndex((s) => s.id === id);
          if (idx < 0) return cur;
          const target = idx + delta;
          if (target < 0 || target >= cur.length) return cur;
          const copy = [...cur];
          const [removed] = copy.splice(idx, 1);
          copy.splice(target, 0, removed);
          return copy;
        },
        true,
      );
    },
    [patchSteps],
  );

  const reorder = useCallback(
    (section: StepSection, fromIdx: number, toIdx: number) => {
      if (fromIdx === toIdx) return;
      patchSteps(
        section,
        (cur) => {
          if (fromIdx < 0 || fromIdx >= cur.length) return cur;
          const copy = [...cur];
          const [moved] = copy.splice(fromIdx, 1);
          const insertAt = Math.max(0, Math.min(copy.length, toIdx));
          copy.splice(insertAt, 0, moved);
          return copy;
        },
        true,
      );
    },
    [patchSteps],
  );

  const updateStep = useCallback(
    (section: StepSection, id: string, patch: Partial<RoutineStepDTO>) => {
      patchSteps(
        section,
        (cur) => cur.map((s) => (s.id === id ? { ...s, ...patch } : s)),
        true,
      );
    },
    [patchSteps],
  );

  const setNotes = useCallback((notes: string) => {
    setRoutine((cur) => ({ ...cur, notes }));
    markEdited();
  }, [setRoutine, markEdited]);

  /** One POST. Only call it from inside `enqueue`. */
  const persist = useCallback(
    async (opts: {
      skillMode?: string | null;
      saveKind: RoutineSaveKind;
    }): Promise<PersistResult> => {
      const cur = latestRef.current;
      const { saveKind } = opts;
      const tickOnly = saveKind === "tick_only";
      const preferenceOnly = saveKind === "preference_only";
      const failed: PersistResult = { ok: false, text: msg.saveError };

      let payload = cur;
      if (tickOnly) {
        const snap = lastPersistedRef.current;
        if (!snap?.saved) return failed;
        payload = dirtyRef.current ? overlayStepCompletions(snap, cur) : cur;
      }

      const hasSteps = payload.morning.length > 0 || payload.evening.length > 0;
      if (!preferenceOnly && !hasSteps) return failed;
      if (!getAccessToken() && !getRefreshToken()) {
        return { ok: false, code: "need_auth", text: msg.needAuth };
      }
      const body = {
        morning: payload.morning.map(stripStep),
        evening: payload.evening.map(stripStep),
        notes: payload.notes,
        source: payload.source === "ai_suggested" ? "ai_suggested" : "manual",
        skill_mode: opts.skillMode ?? skillModeRef.current ?? payload.skillMode ?? "",
        save_kind: saveKind,
        ...(payload.routineDate ? { routine_date: payload.routineDate } : {}),
      };
      const tickMark = pendingTicks.mark();
      const editRev = editRevRef.current;
      try {
        const saved = await apiPost<RoutineDTO>("/api/v1/routines", body, {
          toastOnError: false,
        });
        if (!saved) return failed;
        queryClient.setQueryData(routineTodayQueryKey, saved);
        const next = toLocal(saved);
        rememberPersisted(next);
        void queryClient.invalidateQueries({ queryKey: usageQueryKey });
        void queryClient.invalidateQueries({ queryKey: routineTodayQueryKey });
        if (preferenceOnly) {
          setRoutine((prev) => ({
            ...prev,
            skillMode: next.skillMode ?? prev.skillMode,
          }));
          return { ok: true, routine: next };
        }
        pendingTicks.confirm(tickMark, next);
        // Keep titles/order the server does not have yet; ticks already match local.
        const keepLocal = tickOnly ? dirtyRef.current : editRev !== editRevRef.current;
        if (!keepLocal) {
          setRoutine(pendingTicks.overlay(next));
          setDirty(false);
        }
        return { ok: true, routine: next };
      } catch (err) {
        if (err instanceof ApiError && err.kind === "unauthorized") {
          handleUnauthorized();
          return failed;
        }
        if (!(err instanceof ApiError)) return failed;
        return {
          ok: false,
          code: err.code,
          text: mapRoutineApiError(
            { error: { code: err.code, message: err.serverMessage } },
            msg.saveError,
          ),
        };
      }
    },
    [
      msg.needAuth,
      msg.saveError,
      queryClient,
      pendingTicks,
      rememberPersisted,
      handleUnauthorized,
      setRoutine,
      setDirty,
    ],
  );

  const flushTicks = useCallback(
    () =>
      enqueue(async () => {
        // An earlier save may already have carried these ticks.
        if (pendingTicks.size === 0 || !loadedRef.current) return;
        const tickMark = pendingTicks.mark();
        setAutoSaving(true);
        const result = await persist({
          saveKind: lastPersistedRef.current?.saved ? "tick_only" : "manual_edit",
        });
        setAutoSaving(false);
        if (!result.ok) {
          const rolledBack = pendingTicks.rollback(tickMark, latestRef.current);
          setRoutine(rolledBack.routine);
          const text =
            result.code === "need_auth"
              ? msg.needAuth
              : result.code === "quota_exceeded" || result.code === "premium_required"
                ? result.code
                : msg.tickSaveError;
          setTickError({ sections: rolledBack.sections, text });
          setSaveMsg((m) => (m?.kind === "ok" ? null : m));
          return;
        }
        void refreshHistorySilent();
        const tickMsg = dirtyRef.current ? msg.autoSavedDirty : msg.autoSaved;
        setSaveMsg((m) => (m?.kind === "err" ? m : { kind: "ok", text: tickMsg }));
        setTimeout(() => setSaveMsg((m) => (m?.text === tickMsg ? null : m)), 2800);
      }),
    [
      enqueue,
      pendingTicks,
      persist,
      refreshHistorySilent,
      setRoutine,
      msg.needAuth,
      msg.tickSaveError,
      msg.autoSaved,
      msg.autoSavedDirty,
    ],
  );

  const save = useCallback(
    async (skillMode?: string | null) => {
      if (!loadedRef.current || savingRef.current) return;
      savingRef.current = true;
      setSaving(true);
      setSaveMsg(null);
      try {
        // A pending tick timer stays armed: if this save fails, it still sends the tick.
        const result = await enqueue(() => persist({ skillMode, saveKind: "manual_edit" }));
        if (result.ok) {
          setTickError(null);
          setSaveSuccessTick((n) => n + 1);
          await refreshHistorySilent();
        } else {
          setSaveMsg({ kind: "err", text: result.text });
        }
      } finally {
        savingRef.current = false;
        setSaving(false);
      }
    },
    [enqueue, persist, refreshHistorySilent],
  );

  const toggleComplete = useCallback(
    (section: StepSection, id: string) => {
      if (!loadedRef.current) return;
      const step = latestRef.current[section].find((s) => s.id === id);
      if (!step) return;
      pendingTicks.add(section, id, !step.completed);
      setTickError(null);
      patchSteps(
        section,
        (cur) =>
          cur.map((s) => (s.id === id ? { ...s, completed: !s.completed } : s)),
        false,
      );
      clearTickTimer();
      // The first tick of the day saves at once, to create today's entry.
      if (!lastPersistedRef.current?.saved) {
        void flushTicks();
        return;
      }
      autoSaveTimer.current = setTimeout(() => {
        autoSaveTimer.current = null;
        void flushTicks();
      }, TICK_DEBOUNCE_MS);
    },
    [pendingTicks, patchSteps, clearTickTimer, flushTicks],
  );

  const persistSkillMode = useCallback(
    (mode: string | null) => {
      if (!mode) return;
      if (!lastPersistedRef.current?.saved) return;
      if (!getAccessToken() && !getRefreshToken()) return;
      if (skillSaveTimer.current) clearTimeout(skillSaveTimer.current);
      skillSaveTimer.current = setTimeout(() => {
        void enqueue(() => persist({ saveKind: "preference_only", skillMode: mode }));
      }, 400);
    },
    [enqueue, persist],
  );

  useEffect(() => {
    return () => {
      if (autoSaveTimer.current) clearTimeout(autoSaveTimer.current);
      if (skillSaveTimer.current) clearTimeout(skillSaveTimer.current);
    };
  }, []);

  const dismissSaveMsg = useCallback(() => setSaveMsg(null), []);

  const applySuggestedSteps = useCallback(
    (morning: RoutineStepDTO[], evening: RoutineStepDTO[]) => {
      setRoutine((cur) => ({
        ...cur,
        morning: morning.map((s) => ({ ...s, id: localId(), completed: false })),
        evening: evening.map((s) => ({ ...s, id: localId(), completed: false })),
        source: "ai_suggested",
        saved: false,
      }));
      pendingTicks.clear();
      clearPersistBaseline();
      markEdited();
    },
    [setRoutine, pendingTicks, clearPersistBaseline, markEdited],
  );

  /** Copy a past day's steps into *today's* draft. Never writes that past row. */
  const applyHistoryAsTodayDraft = useCallback((entry: RoutineDTO) => {
    const today = routineDayKey();
    setRoutine((cur) => ({
      ...cur,
      morning: cloneStepsForToday(entry.morning ?? []),
      evening: cloneStepsForToday(entry.evening ?? []),
      notes: entry.notes ?? "",
      source: "manual",
      saved: false,
      routineDate: today,
      carriedFromDate: entry.routine_date ?? "",
    }));
    pendingTicks.clear();
    clearPersistBaseline();
    markEdited();
  }, [setRoutine, pendingTicks, clearPersistBaseline, markEdited]);

  const setSkillModeRef = useCallback((mode: string | null) => {
    skillModeRef.current = mode;
  }, []);

  const fresh = useMemo(() => isFreshlyEmpty(routine), [routine]);

  return {
    routine,
    history,
    status,
    loaded,
    saving,
    autoSaving,
    saveMsg,
    tickError,
    saveSuccessTick,
    dirty,
    fresh,
    setRoutine,
    setNotes,
    addStep,
    removeStep,
    moveStep,
    reorder,
    updateStep,
    toggleComplete,
    save,
    reload,
    persistSkillMode,
    applyHistoryAsTodayDraft,
    dismissSaveMsg,
    setSkillModeRef,
    applySuggestedSteps,
  };
}
