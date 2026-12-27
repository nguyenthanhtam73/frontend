"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { caroProblem, newerCaroMatch, type CaroPoint, type CaroProblem } from "@/lib/mascot/game/caro";
import {
  fallbackCaroInviteBot,
  forfeitCaroInvite,
  getCaroInvite,
  getCaroInviteMatch,
  joinCaroInvite,
  moveCaroInvite,
} from "@/lib/mascot/game/caro-api";
import {
  CARO_GUEST_POLL_MS,
  CARO_GUEST_WAIT_MS,
  caroGuestTokenKey,
  type CaroGuestMatch,
  type CaroInvite,
  type CaroInvitePreview,
} from "@/lib/mascot/game/caro-invite";

/** Why a link cannot be played. */
export type CaroGuestDead = "not_found" | "expired" | "canceled" | "used" | "session";

export type CaroGuestView =
  | { phase: "loading" }
  /** The page could not be loaded. Nothing is lost; try again. */
  | { phase: "offline" }
  | { phase: "preview"; preview: CaroInvitePreview }
  | { phase: "own"; invite: CaroInvite }
  | { phase: "dead"; reason: CaroGuestDead }
  | { phase: "playing"; guest: CaroGuestMatch };

export type CaroGuestState = {
  view: CaroGuestView;
  /** The inviter's Bé Da, also needed after a reload mid-match. */
  preview: CaroInvitePreview | null;
  pending: "join" | "bot" | "forfeit" | null;
  pendingCell: CaroPoint | null;
  problem: CaroProblem | null;
  /** The last poll did not get through. */
  stale: boolean;
  /** When to stop waiting for the inviter, on this device's clock. */
  waitUntil: number | null;
};

const START: CaroGuestState = {
  view: { phase: "loading" },
  preview: null,
  pending: null,
  pendingCell: null,
  problem: null,
  stale: false,
  waitUntil: null,
};

const BOT_RETRY_MS = 3000;
const SLOW_POLL_MS = 3000;

function deadReason(error: unknown): CaroGuestDead | null {
  switch (caroProblem(error).code) {
    case "invite_not_found":
      return "not_found";
    case "invite_expired":
      return "expired";
    case "invite_canceled":
      return "canceled";
    case "invite_already_used":
      return "used";
    default:
      return null;
  }
}

/** The guest token stopped working: expired, or for another match. */
function sessionLost(error: unknown): boolean {
  const failure = error as { status?: number; code?: string } | null;
  return failure?.status === 401 || failure?.code === "guest_token_mismatch" || failure?.code === "invite_not_found";
}

function readToken(code: string): string | null {
  try {
    return sessionStorage.getItem(caroGuestTokenKey(code));
  } catch {
    return null;
  }
}

function writeToken(code: string, token: string | null): void {
  try {
    if (token) sessionStorage.setItem(caroGuestTokenKey(code), token);
    else sessionStorage.removeItem(caroGuestTokenKey(code));
  } catch {
    /* storage blocked: the match still plays, a reload just cannot resume it */
  }
}

/** Polls, moves and reloads arrive out of order. A board never goes backwards. */
function newer(prev: CaroGuestMatch, next: CaroGuestMatch): boolean {
  if (!prev.waiting && next.waiting) return false;
  if (prev.completed && !next.completed) return false;
  return newerCaroMatch(prev.match, next.match);
}

/** Keeps the turn clock still when a poll re-reads the same turn. */
function steadyClock(prev: CaroGuestMatch, next: CaroGuestMatch): CaroGuestMatch {
  const before = prev.match;
  const after = next.match;
  if (before.moveCount !== after.moveCount || before.turn !== after.turn) return next;
  if (before.deadlineAt == null || after.deadlineAt == null) return next;
  if (Math.abs(before.deadlineAt - after.deadlineAt) > 1500) return next;
  return { ...next, match: { ...after, deadlineAt: before.deadlineAt } };
}

/** The guest's whole visit to `/caro/invite/:code`. The server owns the board. */
export function useCaroGuest(code: string) {
  const [state, setState] = useState<CaroGuestState>(START);
  const stateRef = useRef<CaroGuestState>(START);
  const tokenRef = useRef<string | null>(null);
  const mountedRef = useRef(true);
  const busyRef = useRef(false);
  const [pollTick, setPollTick] = useState(0);

  const commit = useCallback((update: (prev: CaroGuestState) => CaroGuestState) => {
    const next = update(stateRef.current);
    stateRef.current = next;
    if (mountedRef.current) setState(next);
  }, []);

  const apply = useCallback(
    (next: CaroGuestMatch) => {
      commit((prev) => {
        const held = prev.view.phase === "playing" ? prev.view.guest : null;
        if (held && !newer(held, next)) return { ...prev, stale: false };
        return {
          ...prev,
          view: { phase: "playing", guest: held ? steadyClock(held, next) : next },
          stale: false,
          waitUntil: next.waiting && !next.completed ? (prev.waitUntil ?? Date.now() + CARO_GUEST_WAIT_MS) : null,
        };
      });
    },
    [commit],
  );

  const die = useCallback(
    (reason: CaroGuestDead) => {
      tokenRef.current = null;
      writeToken(code, null);
      commit((prev) => ({
        ...prev,
        view: { phase: "dead", reason },
        pending: null,
        pendingCell: null,
        waitUntil: null,
      }));
    },
    [code, commit],
  );

  const showPreview = useCallback(async () => {
    try {
      const found = await getCaroInvite(code);
      if (!mountedRef.current) return;
      if (found.kind === "own") {
        commit((prev) => ({ ...prev, view: { phase: "own", invite: found.invite } }));
        return;
      }
      const { preview } = found;
      if (preview.status !== "waiting") {
        die(preview.status === "expired" ? "expired" : preview.status === "canceled" ? "canceled" : "used");
        return;
      }
      commit((prev) => ({ ...prev, preview, view: { phase: "preview", preview } }));
    } catch (error) {
      if (!mountedRef.current) return;
      const reason = deadReason(error);
      if (reason) die(reason);
      else commit((prev) => ({ ...prev, view: { phase: "offline" } }));
    }
  }, [code, commit, die]);

  const load = useCallback(async () => {
    commit((prev) => ({ ...prev, view: { phase: "loading" } }));
    const token = readToken(code);
    if (!token) {
      await showPreview();
      return;
    }
    try {
      const joined = await joinCaroInvite(code, { token });
      if (!mountedRef.current) return;
      tokenRef.current = joined.token;
      writeToken(code, joined.token);
      apply(joined.guest);
      void getCaroInvite(code)
        .then((found) => {
          if (found.kind === "guest") commit((prev) => ({ ...prev, preview: found.preview }));
        })
        .catch(() => undefined);
    } catch (error) {
      if (!mountedRef.current) return;
      const code_ = caroProblem(error).code;
      // Only a refusal ends the session. A dropped network must not lose the match.
      if (code_ === "offline" || code_ === "rate_limited" || (error as { kind?: string })?.kind === "server") {
        commit((prev) => ({ ...prev, view: { phase: "offline" } }));
        return;
      }
      writeToken(code, null);
      await showPreview();
    }
  }, [apply, code, commit, showPreview]);

  useEffect(() => {
    mountedRef.current = true;
    void load();
    return () => {
      mountedRef.current = false;
    };
  }, [load]);

  const join = useCallback(
    async (guestName: string) => {
      if (busyRef.current) return;
      busyRef.current = true;
      commit((prev) => ({ ...prev, pending: "join", problem: null }));
      try {
        const joined = await joinCaroInvite(code, { guestName: guestName.trim(), token: readToken(code) });
        tokenRef.current = joined.token;
        writeToken(code, joined.token);
        commit((prev) => ({ ...prev, pending: null }));
        apply(joined.guest);
      } catch (error) {
        const reason = deadReason(error);
        if (reason) die(reason);
        else commit((prev) => ({ ...prev, pending: null, problem: caroProblem(error) }));
        if (caroProblem(error).code === "invite_own") void showPreview();
      } finally {
        busyRef.current = false;
      }
    },
    [apply, code, commit, die, showPreview],
  );

  const poll = useCallback(async () => {
    const token = tokenRef.current;
    if (!token) return;
    try {
      const next = await getCaroInviteMatch(code, token);
      if (mountedRef.current) apply(next);
    } catch (error) {
      if (!mountedRef.current) return;
      if (sessionLost(error)) die("session");
      else commit((prev) => ({ ...prev, stale: true }));
    }
  }, [apply, code, commit, die]);

  const playing = state.view.phase === "playing" ? state.view.guest : null;
  const live = playing != null && !playing.completed;
  useEffect(() => {
    if (!live) return;
    let cancelled = false;
    const timer = setTimeout(
      () => {
        void poll().finally(() => {
          if (!cancelled) setPollTick((tick) => tick + 1);
        });
      },
      stateRef.current.stale ? SLOW_POLL_MS : CARO_GUEST_POLL_MS,
    );
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [live, pollTick, poll]);

  /** Stop waiting for the inviter. Safe to call again: a dealt board is returned as is. */
  const playBot = useCallback(async () => {
    const token = tokenRef.current;
    if (!token || stateRef.current.pending === "bot") return;
    commit((prev) => ({ ...prev, pending: "bot", problem: null }));
    try {
      apply(await fallbackCaroInviteBot(code, token));
      commit((prev) => ({ ...prev, pending: null }));
    } catch (error) {
      if (sessionLost(error)) {
        die("session");
        return;
      }
      commit((prev) => ({
        ...prev,
        pending: null,
        problem: caroProblem(error),
        waitUntil: prev.waitUntil == null ? null : Date.now() + BOT_RETRY_MS,
      }));
    }
  }, [apply, code, commit, die]);

  const waitUntil = state.waitUntil;
  useEffect(() => {
    if (waitUntil == null) return;
    const timer = setTimeout(() => void playBot(), Math.max(0, waitUntil - Date.now()));
    return () => clearTimeout(timer);
  }, [waitUntil, playBot]);

  const move = useCallback(
    async (row: number, col: number) => {
      const token = tokenRef.current;
      const view = stateRef.current.view;
      if (!token || view.phase !== "playing" || busyRef.current) return;
      const { match, waiting, completed } = view.guest;
      if (waiting || completed || match.turn !== match.you || match.board[row]?.[col] !== "") return;
      busyRef.current = true;
      commit((prev) => ({ ...prev, pendingCell: { row, col }, problem: null }));
      try {
        apply(await moveCaroInvite(code, token, row, col));
        commit((prev) => ({ ...prev, pendingCell: null }));
      } catch (error) {
        if (sessionLost(error)) {
          die("session");
          return;
        }
        commit((prev) => ({ ...prev, pendingCell: null, problem: caroProblem(error) }));
        await poll();
      } finally {
        busyRef.current = false;
      }
    },
    [apply, code, commit, die, poll],
  );

  const forfeit = useCallback(async () => {
    const token = tokenRef.current;
    if (!token || stateRef.current.pending) return;
    commit((prev) => ({ ...prev, pending: "forfeit", problem: null }));
    try {
      apply(await forfeitCaroInvite(code, token));
      commit((prev) => ({ ...prev, pending: null }));
    } catch (error) {
      if (sessionLost(error)) {
        die("session");
        return;
      }
      commit((prev) => ({ ...prev, pending: null, problem: caroProblem(error) }));
      await poll();
    }
  }, [apply, code, commit, die, poll]);

  return { ...state, reload: load, join, playBot, move, forfeit };
}

export type CaroGuestController = ReturnType<typeof useCaroGuest>;
