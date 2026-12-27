"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { caroProblem, type CaroEvent, type CaroMatch, type CaroProblem } from "@/lib/mascot/game/caro";
import { acceptCaroInvite, cancelCaroInvite, createCaroInvite, getCaroInvite } from "@/lib/mascot/game/caro-api";
import type { CaroInvite } from "@/lib/mascot/game/caro-invite";

/** A guest on one of my links. */
export type CaroInviteGuest = { code: string; matchId: string; guestName: string; expiresAt: number };

export type CaroInviteState = {
  /** The link I am sharing. */
  link: CaroInvite | null;
  shareOpen: boolean;
  guest: CaroInviteGuest | null;
  pending: "create" | "accept" | "cancel" | null;
};

const EMPTY: CaroInviteState = { link: null, shareOpen: false, guest: null, pending: null };
/** The server's wait for the inviter, used when we only learn of a guest from a re-read. */
const GUEST_WAIT_MS = 60_000;

export function caroInviteOpen(link: CaroInvite | null, now = Date.now()): boolean {
  return link?.status === "waiting" && (link.expiresAt === 0 || link.expiresAt > now);
}

/** The inviter's half of a friend link: share it, hear who opened it, accept. */
export function useCaroInvite(options: {
  enabled: boolean;
  /** The lobby or room socket is connected. */
  live: boolean;
  onMatch: (match: CaroMatch) => void;
  onProblem: (problem: CaroProblem) => void;
}) {
  const { enabled, live } = options;
  const callbacks = useRef(options);
  callbacks.current = options;
  const [state, setState] = useState<CaroInviteState>(EMPTY);
  const stateRef = useRef<CaroInviteState>(EMPTY);
  const mountedRef = useRef(true);
  const busyRef = useRef(false);
  /** Guests answered «Để sau», so a re-read does not bring them back. */
  const laterRef = useRef(new Set<string>());

  const commit = useCallback((update: (prev: CaroInviteState) => CaroInviteState) => {
    const next = update(stateRef.current);
    stateRef.current = next;
    if (mountedRef.current) setState(next);
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!enabled) commit(() => EMPTY);
  }, [enabled, commit]);

  /** A socket frame can be missed while the phone is in Zalo, so ask again. */
  const sync = useCallback(async () => {
    const link = stateRef.current.link;
    if (!link) return;
    let next: CaroInvite;
    try {
      const found = await getCaroInvite(link.code);
      if (found.kind !== "own") return;
      next = found.invite;
    } catch {
      return;
    }
    commit((prev) => {
      if (prev.link?.code !== next.code) return prev;
      const waiting = next.waitingForInviter && !laterRef.current.has(next.matchId);
      const guest = waiting
        ? prev.guest?.code === next.code
          ? prev.guest
          : { code: next.code, matchId: next.matchId, guestName: next.guestName, expiresAt: Date.now() + GUEST_WAIT_MS }
        : prev.guest?.code === next.code
          ? null
          : prev.guest;
      // The banner is the next step, so the share sheet gets out of its way.
      return { ...prev, link: next, guest, shareOpen: guest ? false : prev.shareOpen };
    });
  }, [commit]);

  useEffect(() => {
    if (enabled && live) void sync();
  }, [enabled, live, sync]);

  useEffect(() => {
    if (!enabled || typeof document === "undefined") return;
    const onVisible = () => {
      if (document.visibilityState === "visible") void sync();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [enabled, sync]);

  const guest = state.guest;
  useEffect(() => {
    if (!guest) return;
    const timer = setTimeout(
      () => commit((prev) => (prev.guest === guest ? { ...prev, guest: null } : prev)),
      Math.max(0, guest.expiresAt - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [guest, commit]);

  /** Opens the share sheet, on the link still waiting or on a new one. */
  const share = useCallback(async (): Promise<boolean> => {
    if (stateRef.current.pending) return false;
    if (caroInviteOpen(stateRef.current.link)) {
      commit((prev) => ({ ...prev, pending: "create" }));
      await sync();
      commit((prev) => ({ ...prev, pending: null }));
      if (stateRef.current.guest) return true;
      if (caroInviteOpen(stateRef.current.link)) {
        commit((prev) => ({ ...prev, shareOpen: true }));
        return true;
      }
    }
    commit((prev) => ({ ...prev, pending: "create" }));
    try {
      const link = await createCaroInvite();
      commit((prev) => ({ ...prev, pending: null, link, shareOpen: true }));
      return true;
    } catch (error) {
      commit((prev) => ({ ...prev, pending: null }));
      throw error;
    }
  }, [commit, sync]);

  const close = useCallback(() => commit((prev) => ({ ...prev, shareOpen: false })), [commit]);

  const cancel = useCallback(async (): Promise<boolean> => {
    const link = stateRef.current.link;
    if (!link || stateRef.current.pending) return false;
    commit((prev) => ({ ...prev, pending: "cancel" }));
    try {
      await cancelCaroInvite(link.code);
      commit((prev) => ({ ...prev, pending: null, link: null, shareOpen: false, guest: null }));
      return true;
    } catch (error) {
      commit((prev) => ({ ...prev, pending: null }));
      callbacks.current.onProblem(caroProblem(error));
      void sync();
      return false;
    }
  }, [commit, sync]);

  const accept = useCallback(async () => {
    const current = stateRef.current.guest;
    if (!current || busyRef.current) return;
    busyRef.current = true;
    commit((prev) => ({ ...prev, pending: "accept" }));
    try {
      const match = await acceptCaroInvite(current.code);
      commit((prev) => ({
        ...prev,
        pending: null,
        guest: null,
        shareOpen: false,
        link: prev.link?.code === current.code ? null : prev.link,
      }));
      callbacks.current.onMatch(match);
    } catch (error) {
      commit((prev) => ({ ...prev, pending: null, guest: null }));
      callbacks.current.onProblem(caroProblem(error));
      void sync();
    } finally {
      busyRef.current = false;
    }
  }, [commit, sync]);

  const later = useCallback(() => {
    const current = stateRef.current.guest;
    if (current) laterRef.current.add(current.matchId);
    commit((prev) => ({ ...prev, guest: null }));
  }, [commit]);

  const receive = useCallback(
    (event: Extract<CaroEvent, { invite: unknown }>) => {
      const { code, matchId, guestName, expiresAt } = event.invite;
      commit((prev) => {
        const mine = prev.link?.code === code ? prev.link : null;
        if (event.op === "caro_invite_join") {
          return {
            ...prev,
            link: mine
              ? { ...mine, status: "active", matchMode: "pvp", guestName, matchId, waitingForInviter: true }
              : prev.link,
            guest: { code, matchId, guestName, expiresAt },
            shareOpen: false,
          };
        }
        return {
          ...prev,
          link: mine ? { ...mine, status: "active", waitingForInviter: false } : prev.link,
          guest: prev.guest?.code === code ? null : prev.guest,
        };
      });
    },
    [commit],
  );

  return {
    ...state,
    /** Stay on the socket: it is how a guest reaches me, and leaving hands them to Bé Da. */
    keepSocket: state.guest != null || caroInviteOpen(state.link),
    share,
    close,
    cancel,
    accept,
    later,
    receive,
  };
}

export type CaroInviteController = ReturnType<typeof useCaroInvite>;
