/**
 * Shared Lobby → shared tree room invites, client side.
 *
 * The server sends no cancel or expiry frame, so every pending thing here
 * carries its own deadline. Invites are dropped when the socket drops, the
 * lobby is left, or the hall changes.
 */

import type { LobbyServerMessage, WirePerson } from "@/lib/mascot/game/lobby-live";

/** How long a sent invite or answer may stay unacknowledged before the button comes back. */
export const INVITE_REQUEST_TIMEOUT_MS = 10_000;
export const INVITE_NOTICE_MS = 4_500;
/** Notices with a button stay long enough to tap it. */
export const INVITE_ACTION_NOTICE_MS = 9_000;

const INVITE_QUEUE_CAP = 5;
const DEFAULT_COOLDOWN_MS = 60_000;
const DEFAULT_RATE_WAIT_MS = 5_000;

export type OutgoingInvite = {
  phase: "sending" | "sent" | "cooldown";
  nickname: string;
  until: number;
};

export type IncomingInvite = {
  inviteId: string;
  from: string;
  person: WirePerson;
  expiresAt: number;
  totalMs: number;
  replying: boolean;
  replyDeadline: number;
  /** The server seated us. The card stays on "joining" until the lobby is left. */
  joined?: boolean;
};

export type InviteNoticeKind =
  | "sent"
  | "accepted"
  | "declined"
  | "no_active_room"
  | "room_ended"
  | "room_full"
  | "target_in_room"
  | "already_in_same_room"
  | "invite_cooldown"
  | "invite_rate_limited"
  | "unknown_target"
  | "unavailable"
  | "inviter_left"
  | "reply_expired"
  | "reply_room_full"
  | "reply_room_ended"
  | "reply_already_in_room"
  | "reply_room_not_found"
  | "reply_unavailable"
  | "reply_retry";

export type InviteNotice = {
  id: number;
  kind: InviteNoticeKind;
  name?: string;
  seconds?: number;
  until: number;
};

export type InviteState = {
  outgoing: Readonly<Record<string, OutgoingInvite>>;
  /** Per-minute cap hit. No target can be invited before this. */
  limitedUntil: number;
  /** Oldest first. Only the head is shown. */
  incoming: readonly IncomingInvite[];
  notice: InviteNotice | null;
};

export type InviteButtonState = {
  kind: "idle" | "sending" | "sent" | "wait";
  seconds: number;
};

export function emptyInvites(): InviteState {
  return { outgoing: {}, limitedUntil: 0, incoming: [], notice: null };
}

export function secondsLeft(until: number, now: number): number {
  return Math.max(1, Math.ceil((until - now) / 1000));
}

export function inviteButtonState(state: InviteState, target: string, now: number): InviteButtonState {
  const mine = state.outgoing[target];
  if (mine && mine.until > now) {
    if (mine.phase === "sending") return { kind: "sending", seconds: 0 };
    return { kind: mine.phase === "sent" ? "sent" : "wait", seconds: secondsLeft(mine.until, now) };
  }
  if (state.limitedUntil > now) return { kind: "wait", seconds: secondsLeft(state.limitedUntil, now) };
  return { kind: "idle", seconds: 0 };
}

let noticeSeq = 0;

function withNotice(
  state: InviteState,
  kind: InviteNoticeKind,
  now: number,
  extra: { name?: string; seconds?: number } = {},
): InviteState {
  noticeSeq += 1;
  const stay = kind === "no_active_room" || kind === "room_ended" ? INVITE_ACTION_NOTICE_MS : INVITE_NOTICE_MS;
  return { ...state, notice: { id: noticeSeq, kind, ...extra, until: now + stay } };
}

function withOutgoing(state: InviteState, target: string, entry: OutgoingInvite | null): InviteState {
  if (!entry && !(target in state.outgoing)) return state;
  const outgoing = { ...state.outgoing };
  if (entry) outgoing[target] = entry;
  else delete outgoing[target];
  return { ...state, outgoing };
}

function withoutIncoming(state: InviteState, inviteId: string): InviteState {
  return { ...state, incoming: state.incoming.filter((item) => item.inviteId !== inviteId) };
}

function patchIncoming(state: InviteState, inviteId: string, patch: Partial<IncomingInvite>): InviteState {
  return {
    ...state,
    incoming: state.incoming.map((item) => (item.inviteId === inviteId ? { ...item, ...patch } : item)),
  };
}

/** `send` is false when this target is already pending or cooling down. */
export function startInvite(
  state: InviteState,
  target: string,
  nickname: string,
  now: number,
): { state: InviteState; send: boolean } {
  if (inviteButtonState(state, target, now).kind !== "idle") return { state, send: false };
  const next = withOutgoing(state, target, { phase: "sending", nickname, until: now + INVITE_REQUEST_TIMEOUT_MS });
  return { state: { ...next, notice: null }, send: true };
}

/** A decline closes the card at once. An accept keeps it, disabled, until the server answers. */
export function answerInvite(
  state: InviteState,
  inviteId: string,
  decision: "accept" | "decline",
  now: number,
): { state: InviteState; send: boolean } {
  const invite = state.incoming.find((item) => item.inviteId === inviteId);
  if (!invite || invite.replying || invite.expiresAt <= now) return { state, send: false };
  if (decision === "decline") return { state: withoutIncoming(state, inviteId), send: true };
  return {
    state: {
      ...patchIncoming(state, inviteId, { replying: true, replyDeadline: now + INVITE_REQUEST_TIMEOUT_MS }),
      notice: null,
    },
    send: true,
  };
}

function refusedInvite(
  state: InviteState,
  target: string,
  code: string,
  retryAfterMs: number | undefined,
  now: number,
): InviteState {
  const mine = state.outgoing[target];
  if (!mine) return state;
  const dropped = withOutgoing(state, target, null);
  switch (code) {
    case "invite_cooldown": {
      const until = now + (retryAfterMs ?? DEFAULT_COOLDOWN_MS);
      const cooling = withOutgoing(state, target, { ...mine, phase: "cooldown", until });
      return withNotice(cooling, "invite_cooldown", now, { seconds: secondsLeft(until, now) });
    }
    case "invite_rate_limited":
    case "rate_limited": {
      const until = now + (retryAfterMs ?? DEFAULT_RATE_WAIT_MS);
      return withNotice({ ...dropped, limitedUntil: until }, "invite_rate_limited", now, {
        ...(retryAfterMs != null ? { seconds: secondsLeft(until, now) } : {}),
      });
    }
    case "no_active_room":
    case "room_ended":
    case "room_full":
    case "target_in_room":
    case "already_in_same_room":
    case "unknown_target":
      return withNotice(dropped, code, now);
    default:
      return withNotice(dropped, "unavailable", now);
  }
}

function replyNoticeKind(code: string): InviteNoticeKind {
  switch (code) {
    case "invite_expired":
      return "reply_expired";
    case "room_full":
      return "reply_room_full";
    case "room_ended":
      return "reply_room_ended";
    case "already_in_room":
      return "reply_already_in_room";
    case "room_not_found":
      return "reply_room_not_found";
    default:
      return "reply_unavailable";
  }
}

/** Errors the server sends without `target` or `invite_id`. */
const UNADDRESSED_CODES = new Set([
  "not_joined",
  "not_available",
  "bad_message",
  "rate_limited",
  "unknown_target",
  "unavailable",
]);

function unaddressedError(
  state: InviteState,
  code: string,
  retryAfterMs: number | undefined,
  now: number,
): InviteState {
  if (!UNADDRESSED_CODES.has(code)) return state;
  const sending = Object.entries(state.outgoing).find(([, item]) => item.phase === "sending");
  if (sending) return refusedInvite(state, sending[0], code, retryAfterMs, now);
  const replying = state.incoming.find((item) => item.replying && !item.joined);
  if (replying) {
    return withNotice(patchIncoming(state, replying.inviteId, { replying: false }), "reply_retry", now);
  }
  return state;
}

/** `enterRoom` is set once, when the server has seated us in the inviter's room. */
export function applyInviteMessage(
  state: InviteState,
  message: LobbyServerMessage,
  now: number,
): { state: InviteState; enterRoom?: string } {
  switch (message.op) {
    case "invite_sent": {
      const nickname = state.outgoing[message.target]?.nickname ?? "";
      const next = withOutgoing(state, message.target, {
        phase: "sent",
        nickname,
        until: now + message.expiresInMs,
      });
      return { state: withNotice(next, "sent", now, { name: nickname }) };
    }
    case "invite_received": {
      const others = state.incoming.filter(
        (item) => item.inviteId !== message.inviteId && item.from !== message.from,
      );
      const invite: IncomingInvite = {
        inviteId: message.inviteId,
        from: message.from,
        person: message.person,
        expiresAt: now + message.expiresInMs,
        totalMs: message.expiresInMs,
        replying: false,
        replyDeadline: 0,
      };
      return { state: { ...state, incoming: [...others, invite].slice(-INVITE_QUEUE_CAP) } };
    }
    case "invite_joined": {
      const card = state.incoming.find((item) => item.inviteId === message.inviteId);
      if (card?.joined) return { state };
      const held = card
        ? [{ ...card, replying: true, joined: true, replyDeadline: now + INVITE_REQUEST_TIMEOUT_MS }]
        : [];
      return { state: { ...emptyInvites(), incoming: held }, enterRoom: message.roomCode };
    }
    case "invite_accepted":
      return {
        state: withNotice(withOutgoing(state, message.from, null), "accepted", now, {
          name: message.person.nickname,
        }),
      };
    case "invite_declined": {
      const mine = state.outgoing[message.from];
      const next = mine ? withOutgoing(state, message.from, { ...mine, phase: "cooldown" }) : state;
      return { state: withNotice(next, "declined", now, { name: message.person.nickname }) };
    }
    case "error": {
      if (message.inviteId) {
        if (!state.incoming.some((item) => item.inviteId === message.inviteId)) return { state };
        return {
          state: withNotice(withoutIncoming(state, message.inviteId), replyNoticeKind(message.code), now),
        };
      }
      if (message.target) {
        return { state: refusedInvite(state, message.target, message.code, message.retry_after_ms, now) };
      }
      return { state: unaddressedError(state, message.code, message.retry_after_ms, now) };
    }
    case "tick": {
      // The server forgets an invite when its sender leaves the hall.
      const gone = state.incoming.filter((item) => message.left.includes(item.from) && !item.replying);
      if (gone.length === 0) return { state };
      const next = { ...state, incoming: state.incoming.filter((item) => !gone.includes(item)) };
      const shown = gone.find((item) => item === state.incoming[0]);
      return { state: shown ? withNotice(next, "inviter_left", now, { name: shown.person.nickname }) : next };
    }
    default:
      return { state };
  }
}

/** Drops whatever has run out. Returns the same object when nothing has. */
export function expireInvites(state: InviteState, now: number): InviteState {
  let next = state;
  for (const [target, item] of Object.entries(state.outgoing)) {
    if (item.until > now) continue;
    next = withOutgoing(next, target, null);
    if (item.phase === "sending") next = withNotice(next, "unavailable", now);
  }
  if (next.limitedUntil > 0 && next.limitedUntil <= now) next = { ...next, limitedUntil: 0 };
  for (const item of state.incoming) {
    if (item.replying) {
      if (item.replyDeadline > now) continue;
      if (item.joined) {
        next = withoutIncoming(next, item.inviteId);
      } else if (item.expiresAt <= now) {
        next = withNotice(withoutIncoming(next, item.inviteId), "reply_expired", now);
      } else {
        next = withNotice(patchIncoming(next, item.inviteId, { replying: false }), "reply_retry", now);
      }
    } else if (item.expiresAt <= now) {
      next = withoutIncoming(next, item.inviteId);
    }
  }
  if (next.notice && next.notice.until <= now) next = { ...next, notice: null };
  return next;
}

/** The next time `expireInvites` has something to do. Null when nothing is pending. */
export function nextInviteDeadline(state: InviteState): number | null {
  const times = [
    ...Object.values(state.outgoing).map((item) => item.until),
    ...state.incoming.map((item) => (item.replying ? item.replyDeadline : item.expiresAt)),
    ...(state.limitedUntil > 0 ? [state.limitedUntil] : []),
    ...(state.notice ? [state.notice.until] : []),
  ];
  return times.length > 0 ? Math.min(...times) : null;
}
