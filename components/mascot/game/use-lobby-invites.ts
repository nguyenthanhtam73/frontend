"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { isSessionId, type LobbyClientFrame, type LobbyServerMessage } from "@/lib/mascot/game/lobby-live";
import {
  answerInvite,
  applyInviteMessage,
  emptyInvites,
  expireInvites,
  inviteButtonState,
  nextInviteDeadline,
  startInvite,
  type IncomingInvite,
  type InviteButtonState,
  type InviteNotice,
  type InviteState,
} from "@/lib/mascot/game/lobby-invite";
import { normalizeRoomCode } from "@/lib/mascot/game/spa-room";

export type LobbyInvitePanel = {
  incoming: IncomingInvite | null;
  notice: InviteNotice | null;
  now: number;
  buttonFor: (target: string) => InviteButtonState;
  invite: (target: string, nickname: string) => void;
  reply: (inviteId: string, decision: "accept" | "decline") => void;
  dismissNotice: () => void;
};

/**
 * Invite state for the lobby socket. The presence hook owns the socket and
 * feeds every message to `receive`.
 */
export function useLobbyInvites(options: {
  send: (frame: LobbyClientFrame) => void;
  onEnterRoom?: (code: string) => void;
}) {
  const [state, setState] = useState<InviteState>(emptyInvites);
  // `beat` forces a render even when the clock has not moved, so the timer below is rescheduled.
  const [{ now, beat }, setClock] = useState(() => ({ now: Date.now(), beat: 0 }));
  // Read and written synchronously, so a second tap sees the first one.
  const stateRef = useRef(state);
  const sendRef = useRef(options.send);
  const enterRef = useRef(options.onEnterRoom);
  sendRef.current = options.send;
  enterRef.current = options.onEnterRoom;

  const commit = useCallback((next: InviteState) => {
    setClock((prev) => ({ now: Date.now(), beat: prev.beat + 1 }));
    if (next === stateRef.current) return;
    stateRef.current = next;
    setState(next);
  }, []);

  useEffect(() => {
    const deadline = nextInviteDeadline(state);
    if (deadline == null) return;
    // At most a second, so countdowns on screen keep moving.
    const wait = Math.max(0, Math.min(1000, deadline - Date.now()));
    const id = window.setTimeout(() => commit(expireInvites(stateRef.current, Date.now())), wait);
    return () => window.clearTimeout(id);
  }, [state, beat, commit]);

  const receive = useCallback(
    (message: LobbyServerMessage) => {
      const result = applyInviteMessage(stateRef.current, message, Date.now());
      if (result.state !== stateRef.current) commit(result.state);
      if (result.enterRoom) {
        const code = normalizeRoomCode(result.enterRoom);
        if (code) enterRef.current?.(code);
      }
    },
    [commit],
  );

  const reset = useCallback(() => commit(emptyInvites()), [commit]);

  const panel: LobbyInvitePanel = {
    incoming: state.incoming[0] ?? null,
    notice: state.notice,
    now,
    buttonFor: (target) => inviteButtonState(state, target, now),
    invite: (target, nickname) => {
      if (!isSessionId(target)) return;
      const next = startInvite(stateRef.current, target, nickname, Date.now());
      if (!next.send) return;
      commit(next.state);
      sendRef.current({ op: "invite", target });
    },
    reply: (inviteId, decision) => {
      const next = answerInvite(stateRef.current, inviteId, decision, Date.now());
      if (!next.send) return;
      commit(next.state);
      sendRef.current({ op: "invite-reply", invite_id: inviteId, decision });
    },
    dismissNotice: () => commit({ ...stateRef.current, notice: null }),
  };

  return { panel, receive, reset };
}
