/**
 * Friend invite links of Cờ Caro: `/api/v1/mascot/caro/invites`. One link is one
 * 0 xu match. The inviter has an account; the guest plays with a scoped token.
 */

import { CARO_TURN_SECONDS, readCaroMatch, type CaroMatch } from "@/lib/mascot/game/caro";

export const CARO_GUEST_TOKEN_HEADER = "X-Caro-Guest-Token";
export const CARO_GUEST_NAME_MAX = 24;
/** How long the guest screen waits for the inviter before it asks for Bé Da. */
export const CARO_GUEST_WAIT_MS = 15_000;
export const CARO_GUEST_POLL_MS = 1000;

export function caroGuestTokenKey(code: string): string {
  return `caro_invite_token_${code}`;
}

const INVITE_STATUSES = ["waiting", "active", "completed", "expired", "canceled"] as const;
export type CaroInviteStatus = (typeof INVITE_STATUSES)[number];

export type CaroInviteMascot = {
  outfit: string;
  hair: string;
  accessory: string;
  gender?: "male";
};

export type CaroInvitePreview = {
  code: string;
  status: CaroInviteStatus;
  inviterName: string;
  inviterOnline: boolean;
  mascot: CaroInviteMascot | null;
  /** Epoch ms. 0 when the server sent no date. */
  expiresAt: number;
  matchMode: "pvp" | "bot" | null;
};

/** A link as its inviter sees it. */
export type CaroInvite = CaroInvitePreview & {
  sharePath: string;
  guestName: string;
  /** True while accept can still start the match. */
  waitingForInviter: boolean;
  matchId: string;
};

export type CaroInviteLookup = { kind: "own"; invite: CaroInvite } | { kind: "guest"; preview: CaroInvitePreview };

export type CaroGuestMatch = {
  match: CaroMatch;
  /** No board yet: the inviter has not accepted. */
  waiting: boolean;
  code: string;
  completed: boolean;
  isBotFallback: boolean;
  inviterName: string;
  guestName: string;
};

type Row = Record<string, unknown>;

function record(value: unknown): Row | null {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Row) : null;
}

function text(value: unknown, max = 64): string {
  return typeof value === "string" ? value.slice(0, max) : "";
}

function readMascot(value: unknown): CaroInviteMascot | null {
  const row = record(value);
  if (!row) return null;
  return {
    outfit: text(row.outfit),
    hair: text(row.hair),
    accessory: text(row.accessory),
    ...(row.gender === "male" ? { gender: "male" as const } : {}),
  };
}

export function readCaroInvitePreview(value: unknown): CaroInvitePreview | null {
  const row = record(value);
  if (!row) return null;
  const code = text(row.code, 32);
  const status = INVITE_STATUSES.find((item) => item === row.status);
  if (!code || !status) return null;
  const expiresAt = typeof row.expires_at === "string" ? Date.parse(row.expires_at) : Number.NaN;
  return {
    code,
    status,
    inviterName: text(row.inviter_name, 40),
    inviterOnline: row.inviter_online === true,
    mascot: readMascot(row.inviter_mascot),
    expiresAt: Number.isFinite(expiresAt) ? expiresAt : 0,
    matchMode: row.match_mode === "pvp" || row.match_mode === "bot" ? row.match_mode : null,
  };
}

/** Null for the public preview, which carries no `share_path`. */
export function readCaroInvite(value: unknown): CaroInvite | null {
  const row = record(value);
  const preview = readCaroInvitePreview(value);
  if (!row || !preview) return null;
  const sharePath = text(row.share_path, 128);
  // Appended to our own origin, so it must stay a path.
  if (!sharePath.startsWith("/")) return null;
  return {
    ...preview,
    sharePath,
    guestName: text(row.guest_name, 40),
    waitingForInviter: row.waiting_for_inviter === true,
    matchId: text(row.match_id),
  };
}

export function readCaroGuestMatch(value: unknown, now = Date.now()): CaroGuestMatch | null {
  const row = record(value);
  const match = readCaroMatch(value, now);
  if (!row || !match) return null;
  const limit = now + CARO_TURN_SECONDS * 1000;
  return {
    match: match.deadlineAt == null ? match : { ...match, deadlineAt: Math.min(limit, match.deadlineAt) },
    waiting: row.status === "waiting",
    code: text(row.code, 32),
    completed: row.invite_status === "completed" || match.status !== "active",
    isBotFallback: row.is_bot_fallback === true,
    inviterName: text(row.inviter_name, 40),
    guestName: text(row.guest_name, 40),
  };
}
