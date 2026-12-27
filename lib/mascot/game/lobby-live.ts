import { snapOutsideFountain } from "@/lib/mascot/game/walk";
import {
  CARO_STREAK_MIN,
  caroWeeklyRank,
  isCaroOp,
  readCaroEvent,
  type CaroEvent,
  type CaroWeeklyRank,
} from "@/lib/mascot/game/caro";
import { readCompanion, readSpeech, type CompanionFields } from "@/lib/mascot/game/companion";
import {
  isHeadband,
  isGameClip,
  isGameHair,
  isGameOutfit,
  type GameLook,
  type GamePose,
} from "@/lib/mascot/game/look";
import { isTreeWearClip } from "@/lib/mascot/game/room-tree";
import {
  clampLobbyPoint,
  LOBBY_FIGURE_GAP,
  LOBBY_SAMPLE_CAP,
  lobbyWorldSize,
  lobbyFigureBox,
  lobbyFigureHitsChrome,
  lobbyFreeCell,
  lobbyShownSamples,
  lobbySpawnForId,
  screenBoxesOverlap,
  spreadLobbyArrivals,
  SAMPLE_LOBBY_FRIENDS,
  type SampleLobbyFriend,
} from "@/lib/mascot/game/lobby";

/**
 * Bé Da shared lobby, client side.
 *
 * The browser WebSocket API cannot set Authorization. The access JWT already
 * lives in localStorage (`dadiary_access_token`). This module copies it into
 * a cookie of the same name only when that cookie will actually be attached
 * to the handshake. It never puts the token in the URL.
 *
 * https://dadiary.vn → wss://api.dadiary.vn is schemeful same-site (registrable
 * domain dadiary.vn, both https). SameSite=Lax is sent on same-site requests,
 * including a WebSocket upgrade. A host-only cookie set on dadiary.vn is NOT
 * sent to api.dadiary.vn, so the cookie uses Domain=dadiary.vn.
 *
 * A page on another site (a Vercel preview, or localhost talking to
 * api.dadiary.vn) cannot set Domain=dadiary.vn. A host-only cookie there is
 * not sent to the API host. The lobby stays on sample visitors. It does not
 * fall back to ?access_token=.
 */

export const LOBBY_WS_PATH = "/api/v1/mascot/lobby/ws";
export const LOBBY_HALLS_PATH = "/api/v1/mascot/lobby/halls";
export const LOBBY_ACCESS_COOKIE = "dadiary_access_token";
export const LOBBY_SITE = "dadiary.vn";
export const LOBBY_CAP = 28;
export const LOBBY_NICKNAME_KEY = "beda-lobby-nickname";
/** Prefix only. A device nickname is this plus four digits, never a profile name. */
export const LOBBY_NICKNAME_PREFIX = "Bé Da";

export const LOBBY_COOKIE_NOT_SENT =
  "dadiary_access_token is not sent on this WebSocket. SameSite=Lax covers same-site requests from dadiary.vn to api.dadiary.vn only when the cookie uses Domain=dadiary.vn. This page cannot set that domain, and the client does not put the token in the query string.";

const SEND_LIMIT = 2;
const SEND_WINDOW_MS = 1000;
const SESSION_ID = /^[abcdefghjkmnpqrstuvwxyz23456789]{12}$/;

export type LobbyFacing = "left" | "right";

export type WirePerson = CompanionFields & {
  id: string;
  nickname: string;
  outfit: string;
  hair: string;
  accessory: string;
  /** "male" uses the drawn boy hair and pajamas. Missing means the drawn female art. */
  gender?: "male";
  /** Won the hidden Caro Boss today. Lobby only. */
  hasCaroCrown?: true;
  /** Weekly caro Top 3. Lobby only; an upsert without it takes the crown away. */
  caroWeeklyRank?: CaroWeeklyRank;
  /** Caro wins in a row, sent from 3 up. Lobby only. */
  caroWinStreak?: number;
  x: number;
  y: number;
  facing: LobbyFacing;
  action: string;
  /**
   * Room guests only. False when this update had no x/y, so the spa keeps
   * the last spot or a seat. Lobby people always have a position.
   */
  placed?: boolean;
  /** Room only. Missing until the server sends `care_streak`. */
  careStreak?: number;
  /**
   * Equipped chat-bubble colour. Missing until the room payload sends `bubble`.
   * Other people's bubbles stay the default colour without it.
   */
  bubble?: string;
};

export type LobbyCount = {
  lobby: number;
  count: number;
  cap: number;
  /** Server label, e.g. `Sảnh 1 · 12/28`. */
  label?: string;
  has_friend?: boolean;
};

export type LobbyEvent = {
  op: "join" | "leave" | "wave" | "heart" | "compliment" | "cheer" | "poke";
  id?: string;
  from?: string;
  target?: string;
  /** An AI companion's speech bubble. */
  message?: string;
};

/** Sent only to you when a lobby gesture moved your friendship with a companion. */
export type LobbyFriendship = {
  from: string;
  name: string;
  persona: string;
  pointsAdded: number;
  points: number;
  level: number;
  leveledUp: boolean;
  milestoneCoinsAwarded: number;
  balance: number | null;
};

/** Sent only to the person whose first companion gesture of the Vietnam day paid xu. */
export type LobbyGift = {
  coins: number;
  balance: number | null;
  from: string;
  name: string;
  persona: string;
  vnDate: string;
  message: string;
};

export type LobbyServerMessage =
  | { op: "caro"; event: CaroEvent }
  | {
      op: "hello";
      sessionId: string;
      lobby: number;
      cap: number;
      counts: LobbyCount[];
      people: WirePerson[];
    }
  | {
      op: "tick";
      lobby: number;
      counts: LobbyCount[];
      upserts: WirePerson[];
      left: string[];
      events: LobbyEvent[];
    }
  | { op: "lobby_full"; lobby: number; count: number; cap: number; label?: string }
  | {
      op: "error";
      code: string;
      retry_after_ms?: number;
      /** Set on a refused room invite. */
      target?: string;
      /** Set on a refused invite answer. */
      inviteId?: string;
    }
  | { op: "invite_sent"; inviteId: string; target: string; expiresInMs: number }
  | { op: "invite_received"; inviteId: string; from: string; person: WirePerson; expiresInMs: number }
  | { op: "invite_joined"; inviteId: string; roomCode: string }
  | { op: "invite_accepted" | "invite_declined"; inviteId: string; from: string; person: WirePerson }
  | ({ op: "ai_gift" } & LobbyGift)
  | ({ op: "ai_friendship" } & LobbyFriendship)
  | { op: "bye" }
  | { op: "replaced" }
  | { op: "ignore" };

export type HallSnapshot = {
  sessionId: string | null;
  lobby: number;
  cap: number;
  counts: LobbyCount[];
  people: WirePerson[];
  /** Hall number from the latest lobby_full. 0 means every hall is full. */
  fullLobby: number | null;
};

export type LobbyClientFrame =
  | {
      op: "join";
      nickname: string;
      outfit: string;
      hair: string;
      accessory: string;
      gender?: "male";
      x: number;
      y: number;
      facing: LobbyFacing;
      action: "idle" | "walk" | "wave" | "heart" | "compliment";
      lobby?: number;
      hide?: string[];
    }
  | { op: "move-to"; x: number; y: number; facing?: LobbyFacing; action?: "idle" | "walk" }
  | { op: "wave"; target?: string }
  | { op: "heart"; target?: string }
  | { op: "compliment"; target: string }
  /** The lobby takes these two only when aimed at an AI companion. */
  | { op: "cheer" | "poke"; target: string }
  | { op: "switch"; lobby: number }
  | { op: "switch"; mode: "least_full" }
  | { op: "hide"; hide: string[] }
  | { op: "invite"; target: string }
  | { op: "invite-reply"; invite_id: string; decision: "accept" | "decline" }
  | { op: "leave" };

export type LobbyCookiePlan =
  | { ok: true; domain: string | null; sameSite: "Lax"; secure: boolean; reason: "same-host" | "same-site" }
  | { ok: false; reason: "cookie-not-sent" };

export function emptyHall(): HallSnapshot {
  return { sessionId: null, lobby: 1, cap: LOBBY_CAP, counts: [], people: [], fullLobby: null };
}

export function isSessionId(id: string): boolean {
  return SESSION_ID.test(id);
}

export function lobbyCoord(n: number): number {
  if (!Number.isFinite(n)) return 0.5;
  const clamped = Math.min(1, Math.max(0, n));
  return Math.round(clamped * 10000) / 10000;
}

/** WebSocket URL for the API origin. The query string is always empty. */
export function lobbySocketUrl(apiBase: string): string {
  const base = new URL(apiBase.includes("://") ? apiBase : `http://${apiBase}`);
  const protocol = base.protocol === "https:" ? "wss:" : "ws:";
  const url = new URL(LOBBY_WS_PATH, `${protocol}//${base.host}`);
  url.search = "";
  url.hash = "";
  return url.href;
}

function bareHost(host: string): string {
  return host.trim().toLowerCase().replace(/\.$/, "");
}

function onDadiary(host: string): boolean {
  return host === LOBBY_SITE || host.endsWith(`.${LOBBY_SITE}`);
}

/**
 * Decide whether the page can hand the API a cookie the browser will attach.
 * `pageProtocol` is `https:` or `http:`. Hosts are hostnames, without ports.
 */
export function lobbyCookiePlan(pageHost: string, pageProtocol: string, apiHost: string): LobbyCookiePlan {
  const page = bareHost(pageHost);
  const api = bareHost(apiHost);
  const https = pageProtocol === "https:" || pageProtocol === "wss:";
  if (!page || !api) return { ok: false, reason: "cookie-not-sent" };
  if (page === api) {
    return { ok: true, domain: null, sameSite: "Lax", secure: https, reason: "same-host" };
  }
  if (https && onDadiary(page) && onDadiary(api)) {
    return { ok: true, domain: LOBBY_SITE, sameSite: "Lax", secure: true, reason: "same-site" };
  }
  return { ok: false, reason: "cookie-not-sent" };
}

export function lobbyCookieMaxAge(token: string, nowMs: number): number {
  const exp = readExpMs(token);
  if (exp == null) return 30 * 60;
  const sec = Math.floor((exp - nowMs) / 1000);
  if (sec < 30) return 30;
  return Math.min(sec, 12 * 60 * 60);
}

/** Cookie attributes for document.cookie. The value is the access JWT, never a URL. */
export function lobbyAccessCookie(token: string, plan: Extract<LobbyCookiePlan, { ok: true }>, maxAgeSec: number): string {
  const parts = [
    `${LOBBY_ACCESS_COOKIE}=${encodeURIComponent(token)}`,
    "Path=/",
    `Max-Age=${Math.max(0, Math.floor(maxAgeSec))}`,
    "SameSite=Lax",
  ];
  if (plan.domain) parts.push(`Domain=${plan.domain}`);
  if (plan.secure) parts.push("Secure");
  return parts.join("; ");
}

export function clearLobbyAccessCookie(plan: Extract<LobbyCookiePlan, { ok: true }>): string {
  return lobbyAccessCookie("", plan, 0);
}

function readExpMs(token: string): number | null {
  const parts = token.split(".");
  if (parts.length < 2) return null;
  try {
    const base64 = parts[1]!.replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
    const json = JSON.parse(atob(padded)) as { exp?: number };
    if (typeof json.exp !== "number") return null;
    return json.exp * 1000;
  } catch {
    return null;
  }
}

/** 1–24 letters, numbers, spaces, apostrophe, hyphen, or period. Profanity is the server's check. */
export function normalizeNickname(raw: string): string | null {
  const trimmed = raw.trim().replace(/\s+/g, " ");
  if (trimmed.length < 1 || trimmed.length > 24) return null;
  if (/[^\p{L}\p{N} '.\-]/u.test(trimmed)) return null;
  return trimmed;
}

/** Four digits, 0000–9999. `random` returns a value in [0, 1). */
export function lobbyNicknameDigits(random: () => number = Math.random): string {
  const n = Math.min(9999, Math.max(0, Math.floor(random() * 10000)));
  return String(n).padStart(4, "0");
}

/** `Bé Da 4821`. Does not read a profile display name. */
export function defaultLobbyNickname(random: () => number = Math.random): string {
  return `${LOBBY_NICKNAME_PREFIX} ${lobbyNicknameDigits(random)}`;
}

export type RegistrationNameSource = {
  display_name?: string | null;
  username?: string | null;
};

/** Profile name from sign-up (`display_name`, else `username`). Not the device mascot slot. */
export function registrationNickname(source: RegistrationNameSource | null | undefined): string | null {
  if (!source) return null;
  const raw = (source.display_name?.trim() || source.username?.trim() || "");
  if (!raw) return null;
  return normalizeNickname(raw);
}

/**
 * Nickname for lobby/spa join and name tags: registration name when signed in, else the device slot.
 * When registration wins, it overwrites `beda-lobby-nickname` so reconnects stay consistent.
 */
export function resolveLobbyNickname(
  storage: Pick<Storage, "getItem" | "setItem">,
  user: RegistrationNameSource | null | undefined,
  random: () => number = Math.random,
): string {
  const fromReg = registrationNickname(user);
  if (fromReg) {
    storage.setItem(LOBBY_NICKNAME_KEY, fromReg);
    return fromReg;
  }
  return loadLobbyNickname(storage, random);
}

/**
 * The nickname saved on this device. Generated once. A later rename replaces it.
 * Storage is only `beda-lobby-nickname` — never a profile display name.
 */
export function loadLobbyNickname(
  storage: Pick<Storage, "getItem" | "setItem">,
  random: () => number = Math.random,
): string {
  const saved = storage.getItem(LOBBY_NICKNAME_KEY);
  const existing = saved ? normalizeNickname(saved) : null;
  if (existing) return existing;
  const next = defaultLobbyNickname(random);
  storage.setItem(LOBBY_NICKNAME_KEY, next);
  return next;
}

export function encodeLobbyFrame(frame: LobbyClientFrame): string {
  const base: Record<string, unknown> = { v: 1, channel: "lobby", op: frame.op };
  switch (frame.op) {
    case "join": {
      base.nickname = frame.nickname;
      base.outfit = frame.outfit;
      base.hair = frame.hair;
      base.accessory = frame.accessory;
      const joinFeet = clampLobbyPoint(frame.x, frame.y);
      base.x = lobbyCoord(joinFeet.x);
      base.y = lobbyCoord(joinFeet.y);
      base.facing = frame.facing;
      base.action = frame.action;
      if (frame.lobby != null) base.lobby = frame.lobby;
      if (frame.hide) base.hide = frame.hide.filter(isSessionId).slice(0, 64);
      if (frame.gender === "male") base.gender = "male";
      break;
    }
    case "move-to": {
      const feet = clampLobbyPoint(frame.x, frame.y);
      base.x = lobbyCoord(feet.x);
      base.y = lobbyCoord(feet.y);
      if (frame.facing) base.facing = frame.facing;
      if (frame.action) base.action = frame.action;
      break;
    }
    case "wave":
    case "heart":
      if (frame.target && isSessionId(frame.target)) base.target = frame.target;
      break;
    case "compliment":
    case "cheer":
    case "poke":
      base.target = frame.target;
      break;
    case "switch":
      if ("mode" in frame && frame.mode === "least_full") base.mode = "least_full";
      else if ("lobby" in frame) base.lobby = frame.lobby;
      break;
    case "hide":
      base.hide = frame.hide.filter(isSessionId).slice(0, 64);
      break;
    case "invite":
      base.target = frame.target;
      break;
    case "invite-reply":
      base.invite_id = frame.invite_id;
      base.decision = frame.decision;
      break;
    case "leave":
      break;
    default:
      break;
  }
  return JSON.stringify(base);
}

function num(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function readCaroBadges(row: Record<string, unknown>): Pick<WirePerson, "caroWeeklyRank" | "caroWinStreak"> {
  const rank = caroWeeklyRank(row.caro_weekly_rank);
  const streak = num(row.caro_win_streak);
  return {
    ...(rank ? { caroWeeklyRank: rank } : {}),
    ...(streak != null && streak >= CARO_STREAK_MIN ? { caroWinStreak: Math.floor(streak) } : {}),
  };
}

function readPerson(value: unknown): WirePerson | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Record<string, unknown>;
  if (typeof row.id !== "string" || !isSessionId(row.id)) return null;
  if (typeof row.nickname !== "string" || row.nickname.length < 1 || row.nickname.length > 24) return null;
  const rawX = num(row.x);
  const rawY = num(row.y);
  const spawned = rawX == null || rawY == null ? lobbySpawnForId(row.id) : null;
  const placed = clampLobbyPoint(spawned?.x ?? lobbyCoord(rawX ?? 0), spawned?.y ?? lobbyCoord(rawY ?? 0));
  const feet = snapOutsideFountain(placed);
  const facing = row.facing === "left" ? "left" : "right";
  return {
    id: row.id,
    nickname: row.nickname,
    outfit: typeof row.outfit === "string" ? row.outfit : "",
    hair: typeof row.hair === "string" ? row.hair : "",
    accessory: typeof row.accessory === "string" ? row.accessory : "",
    ...(row.gender === "male" ? { gender: "male" as const } : {}),
    ...(row.has_caro_crown === true ? { hasCaroCrown: true as const } : {}),
    ...readCaroBadges(row),
    x: feet.x,
    y: feet.y,
    facing,
    action: typeof row.action === "string" ? row.action : "idle",
    ...readCompanion(row),
  };
}

function readCounts(value: unknown): LobbyCount[] {
  if (!Array.isArray(value)) return [];
  const out: LobbyCount[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    const lobby = num(row.lobby);
    const count = num(row.count);
    const cap = num(row.cap);
    if (lobby == null || count == null || cap == null) continue;
    const label = typeof row.label === "string" && row.label.length > 0 ? row.label : undefined;
    const hasFriendKey = typeof row.has_friend === "boolean";
    out.push({
      lobby,
      count,
      cap,
      ...(label ? { label } : {}),
      ...(hasFriendKey ? { has_friend: row.has_friend === true } : {}),
    });
  }
  return out;
}

function readEvents(value: unknown): LobbyEvent[] {
  if (!Array.isArray(value)) return [];
  const out: LobbyEvent[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    const op = row.op;
    if (
      op !== "join" &&
      op !== "leave" &&
      op !== "wave" &&
      op !== "heart" &&
      op !== "compliment" &&
      op !== "cheer" &&
      op !== "poke"
    ) {
      continue;
    }
    const message = readSpeech(row.message);
    out.push({
      op,
      id: typeof row.id === "string" ? row.id : undefined,
      from: typeof row.from === "string" ? row.from : undefined,
      target: typeof row.target === "string" ? row.target : undefined,
      ...(message ? { message } : {}),
    });
  }
  return out;
}

export function parseLobbyMessage(raw: string): LobbyServerMessage {
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return { op: "ignore" };
  }
  if (!json || typeof json !== "object") return { op: "ignore" };
  const row = json as Record<string, unknown>;
  if (isCaroOp(row.op)) {
    const event = readCaroEvent(row);
    return event ? { op: "caro", event } : { op: "ignore" };
  }
  switch (row.op) {
    case "hello": {
      const sessionId = typeof row.session_id === "string" ? row.session_id : "";
      const lobby = num(row.lobby) ?? 1;
      const cap = num(row.cap) ?? LOBBY_CAP;
      const people = Array.isArray(row.people)
        ? row.people.map(readPerson).filter((person): person is WirePerson => person != null)
        : [];
      return { op: "hello", sessionId, lobby, cap, counts: readCounts(row.counts), people };
    }
    case "tick":
      return {
        op: "tick",
        lobby: num(row.lobby) ?? 1,
        counts: readCounts(row.counts),
        upserts: Array.isArray(row.upserts)
          ? row.upserts.map(readPerson).filter((person): person is WirePerson => person != null)
          : [],
        left: Array.isArray(row.left) ? row.left.filter((id): id is string => typeof id === "string") : [],
        events: readEvents(row.events),
      };
    case "lobby_full": {
      const label = typeof row.label === "string" && row.label.length > 0 ? row.label : undefined;
      return {
        op: "lobby_full",
        lobby: num(row.lobby) ?? 0,
        count: num(row.count) ?? LOBBY_CAP,
        cap: num(row.cap) ?? LOBBY_CAP,
        ...(label ? { label } : {}),
      };
    }
    case "error": {
      const retry = num(row.retry_after_ms);
      const target = text(row.target);
      const inviteId = text(row.invite_id);
      return {
        op: "error",
        code: typeof row.code === "string" ? row.code : "bad_message",
        ...(retry != null && retry > 0 ? { retry_after_ms: retry } : {}),
        ...(target ? { target } : {}),
        ...(inviteId ? { inviteId } : {}),
      };
    }
    case "invite_sent": {
      const inviteId = text(row.invite_id);
      const target = text(row.target);
      const expiresInMs = num(row.expires_in_ms);
      if (!inviteId || !target || expiresInMs == null || expiresInMs <= 0) return { op: "ignore" };
      return { op: "invite_sent", inviteId, target, expiresInMs };
    }
    case "invite_received": {
      const inviteId = text(row.invite_id);
      const from = text(row.from);
      const person = readPerson(row.person);
      const expiresInMs = num(row.expires_in_ms);
      if (!inviteId || !from || !person || expiresInMs == null || expiresInMs <= 0) return { op: "ignore" };
      return { op: "invite_received", inviteId, from, person, expiresInMs };
    }
    case "invite_joined": {
      const inviteId = text(row.invite_id);
      const roomCode = text(row.room_code);
      if (!inviteId || !roomCode) return { op: "ignore" };
      return { op: "invite_joined", inviteId, roomCode };
    }
    case "invite_accepted":
    case "invite_declined": {
      const inviteId = text(row.invite_id);
      const from = text(row.from);
      const person = readPerson(row.person);
      if (!inviteId || !from || !person) return { op: "ignore" };
      return { op: row.op, inviteId, from, person };
    }
    case "ai_gift": {
      const coins = num(row.coins);
      if (coins == null || coins <= 0) return { op: "ignore" };
      const balance = num(row.balance);
      return {
        op: "ai_gift",
        coins,
        balance: balance != null && balance >= 0 ? balance : null,
        from: text(row.from),
        name: text(row.name),
        persona: text(row.persona),
        vnDate: text(row.vn_date),
        message: readSpeech(row.message),
      };
    }
    case "ai_friendship": {
      const persona = text(row.persona);
      const level = num(row.level);
      if (!persona || level == null) return { op: "ignore" };
      const balance = num(row.balance);
      return {
        op: "ai_friendship",
        from: text(row.from),
        name: text(row.name),
        persona,
        pointsAdded: Math.max(0, num(row.points_added) ?? 0),
        points: Math.max(0, num(row.points) ?? 0),
        level,
        leveledUp: row.leveled_up === true,
        milestoneCoinsAwarded: Math.max(0, num(row.milestone_coins_awarded) ?? 0),
        balance: balance != null && balance >= 0 ? balance : null,
      };
    }
    case "bye":
      return { op: "bye" };
    case "replaced":
      return { op: "replaced" };
    default:
      return { op: "ignore" };
  }
}

export function applyLobbyMessage(state: HallSnapshot, message: LobbyServerMessage): HallSnapshot {
  if (message.op === "hello") {
    return {
      sessionId: message.sessionId || state.sessionId,
      lobby: message.lobby,
      cap: message.cap,
      counts: message.counts,
      people: message.people,
      fullLobby: null,
    };
  }
  if (message.op === "tick") {
    const byId = new Map(state.people.map((person) => [person.id, person]));
    for (const id of message.left) byId.delete(id);
    for (const person of message.upserts) {
      if (message.left.includes(person.id)) continue;
      byId.set(person.id, person);
    }
    return {
      ...state,
      lobby: message.lobby || state.lobby,
      counts: message.counts.length ? message.counts : state.counts,
      people: [...byId.values()],
    };
  }
  if (message.op === "lobby_full") {
    return { ...state, fullLobby: message.lobby, cap: message.cap || state.cap };
  }
  if (message.op === "bye" || message.op === "replaced") {
    return emptyHall();
  }
  return state;
}

export function hallIsFull(state: HallSnapshot, live: boolean): boolean {
  if (!live || state.lobby < 1) return false;
  if (state.fullLobby === 0) return true;
  const row = state.counts.find((item) => item.lobby === state.lobby);
  if (row) return row.count >= row.cap;
  return state.fullLobby === state.lobby;
}

export function nextOpenHall(state: HallSnapshot, live: boolean): number | null {
  if (!live || !hallIsFull(state, live)) return null;
  if (state.fullLobby === 0) return null;
  if (state.lobby < 1 || state.lobby >= 64) return null;
  return state.lobby + 1;
}

export function hallOccupancy(
  state: HallSnapshot,
  live: boolean,
  visibleFallback: number,
): { lobby: number; count: number; cap: number } {
  if (!live) return { lobby: 1, count: visibleFallback, cap: LOBBY_CAP };
  const row = state.counts.find((item) => item.lobby === state.lobby);
  return {
    lobby: state.lobby > 0 ? state.lobby : 1,
    count: row?.count ?? state.people.filter((person) => !person.isBot).length,
    cap: row?.cap ?? state.cap ?? LOBBY_CAP,
  };
}

export function lobbyLook(outfit: string, hair: string, accessory: string): GameLook {
  return {
    outfit: isGameOutfit(outfit) ? outfit : "outfit_pajamas",
    hair: isGameHair(hair) ? hair : "hair_sleep_buns",
    clip:
      accessory && (isGameClip(accessory) || isTreeWearClip(accessory) || isHeadband(accessory))
        ? accessory
        : null,
  };
}

export function lobbyPose(action: string): GamePose | null {
  if (action === "wave") return "wave";
  if (action === "poke") return "poke";
  if (action === "heart" || action === "compliment" || action === "cheer") return "cheer";
  return null;
}

export type LobbyActor = {
  id: string;
  nickname: string;
  x: number;
  y: number;
  facing: LobbyFacing;
  pose: GamePose | null;
  walking: boolean;
  look: GameLook;
  sample: boolean;
  /** Male visitors use the drawn boy hair and pajamas. */
  gender?: "male";
  /** AI companion. Never a real person. */
  isBot?: true;
  persona?: string;
  hasCaroCrown?: true;
  caroWeeklyRank?: CaroWeeklyRank;
  caroWinStreak?: number;
};

/**
 * The live hall shows only what the server sends, AI residents included.
 * Sample visitors are the offline / demo fallback. Hidden people are not drawn.
 */
export function lobbyActors(input: {
  live: boolean;
  people: readonly WirePerson[];
  selfId: string | null;
  hidden: ReadonlySet<string>;
  poses: Readonly<Record<string, GamePose | null | undefined>>;
}): LobbyActor[] {
  if (input.live) {
    const real: LobbyActor[] = [];
    // Seats include you, so a neighbour is not given your spot. You are drawn from local feet.
    const seats = spreadLobbyArrivals(input.people);
    for (const person of input.people) {
      if (person.id === input.selfId) continue;
      if (input.hidden.has(person.id)) continue;
      const seat = seats.get(person.id) ?? clampLobbyPoint(person.x, person.y);
      real.push({
        id: person.id,
        nickname: person.nickname,
        x: seat.x,
        y: seat.y,
        facing: person.facing,
        pose: input.poses[person.id] ?? lobbyPose(person.action),
        walking: person.action === "walk",
        look: lobbyLook(person.outfit, person.hair, person.accessory),
        sample: false,
        ...(person.gender === "male" ? { gender: "male" as const } : {}),
        ...(person.isBot ? { isBot: true as const, persona: person.persona } : {}),
        ...(person.hasCaroCrown ? { hasCaroCrown: true as const } : {}),
        ...(person.caroWeeklyRank ? { caroWeeklyRank: person.caroWeeklyRank } : {}),
        ...(person.caroWinStreak ? { caroWinStreak: person.caroWinStreak } : {}),
      });
    }
    return real;
  }
  const room = Math.max(0, Math.min(LOBBY_SAMPLE_CAP, LOBBY_CAP - 1));
  return lobbyShownSamples(input.hidden)
    .slice(0, room)
    .map((friend) => sampleActor(friend, input.poses[friend.id] ?? null));
}

function sampleActor(friend: SampleLobbyFriend, pose: GamePose | null): LobbyActor {
  return {
    id: friend.id,
    nickname: friend.nickname,
    x: friend.x,
    y: friend.y,
    facing: "right",
    pose,
    walking: false,
    look: { outfit: friend.outfit, hair: friend.hair, clip: friend.clip },
    sample: true,
  };
}

function hashPhase(id: string): number {
  let hash = 0;
  for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  return (hash / 4294967296) * Math.PI * 2;
}

function strollBlocked(x: number, y: number, selfId: string): boolean {
  const self = SAMPLE_LOBBY_FRIENDS.find((friend) => friend.id === selfId);
  const nickname = self?.nickname ?? "Mây Hồng";
  const { worldW, worldH } = lobbyWorldSize(390, 844);
  if (lobbyFigureHitsChrome(x, y, nickname)) return true;
  const mine = lobbyFigureBox(x, y, nickname, worldW, worldH);
  return lobbyShownSamples().some(
    (friend) =>
      friend.id !== selfId &&
      screenBoxesOverlap(
        mine,
        lobbyFigureBox(friend.x, friend.y, friend.nickname, worldW, worldH),
        LOBBY_FIGURE_GAP,
      ),
  );
}

/** A small stroll around a sample visitor's spot. A step that meets someone or a control takes another free cell. */
export function sampleWander(
  id: string,
  tMs: number,
  baseX: number,
  baseY: number,
): { x: number; y: number; facing: LobbyFacing } {
  const phase = hashPhase(id);
  const dx = Math.sin(tMs / 4800 + phase) * 0.03;
  const dy = Math.cos(tMs / 6200 + phase) * 0.015;
  const self = SAMPLE_LOBBY_FRIENDS.find((friend) => friend.id === id);
  const nickname = self?.nickname ?? "Mây Hồng";
  let feet = clampLobbyPoint(baseX + dx, baseY + dy);
  if (strollBlocked(feet.x, feet.y, id)) {
    const others = lobbyShownSamples()
      .filter((friend) => friend.id !== id)
      .map((friend) => ({ x: friend.x, y: friend.y, nickname: friend.nickname }));
    feet = lobbyFreeCell({ x: baseX, y: baseY }, others, nickname);
  }
  const facing: LobbyFacing = Math.cos(tMs / 4800 + phase) > 0 ? "right" : "left";
  return { x: feet.x, y: feet.y, facing };
}

/** At most 2 frames per rolling second. A later move-to replaces one still waiting. */
export class LobbyOutbox {
  private stamps: number[] = [];
  private queued: { kind: string; body: string }[] = [];

  enqueue(kind: string, body: string): void {
    if (kind === "move-to") this.queued = this.queued.filter((item) => item.kind !== "move-to");
    this.queued.push({ kind, body });
  }

  clear(): void {
    this.queued = [];
  }

  take(at: number): string[] {
    this.stamps = this.stamps.filter((stamp) => at - stamp < SEND_WINDOW_MS);
    const out: string[] = [];
    while (this.queued.length > 0 && this.stamps.length < SEND_LIMIT) {
      const next = this.queued.shift();
      if (!next) break;
      this.stamps.push(at);
      out.push(next.body);
    }
    return out;
  }

  /** Milliseconds until another frame fits. 0 when the queue is empty or a slot is free. */
  waitMs(at: number): number {
    if (this.queued.length === 0) return 0;
    this.stamps = this.stamps.filter((stamp) => at - stamp < SEND_WINDOW_MS);
    if (this.stamps.length < SEND_LIMIT) return 0;
    return SEND_WINDOW_MS - (at - this.stamps[0]!) + 5;
  }
}

/**
 * Reconnect wait. The base doubles from 1s and stops growing at 30s.
 * A random 0–100% of that base is added on top, so many phones that drop
 * at the same moment do not dial back in together.
 * `random` returns a value in [0, 1). Values outside that range are clamped.
 */
/** Open halls in ascending lobby number (gaps allowed). */
export function sortedLobbyCounts(counts: readonly LobbyCount[]): LobbyCount[] {
  return [...counts].sort((a, b) => a.lobby - b.lobby);
}

export function lobbyCountFor(counts: readonly LobbyCount[], lobby: number): LobbyCount | undefined {
  return counts.find((item) => item.lobby === lobby);
}

/** Full halls you cannot switch into. The hall you are in stays selectable. */
export function lobbyHallFull(row: LobbyCount, currentLobby: number): boolean {
  return row.count >= row.cap && row.lobby !== currentLobby;
}

export function switchCooldownSeconds(retryAfterMs: number | undefined): number {
  if (retryAfterMs == null || !Number.isFinite(retryAfterMs) || retryAfterMs <= 0) return 1;
  return Math.min(3, Math.max(1, Math.ceil(retryAfterMs / 1000)));
}

export function parseLobbyHallsBody(data: unknown): LobbyCount[] {
  if (!data || typeof data !== "object") return [];
  const root = data as Record<string, unknown>;
  const payload = root.data && typeof root.data === "object" ? (root.data as Record<string, unknown>) : root;
  return readCounts(payload.halls);
}

export function reconnectDelayMs(attempt: number, random: () => number = Math.random): number {
  const base =
    attempt < 0 || !Number.isFinite(attempt)
      ? 1000
      : Math.min(30_000, 1000 * 2 ** Math.min(15, Math.floor(attempt)));
  const roll = random();
  const fraction = Number.isFinite(roll) ? Math.min(1, Math.max(0, roll)) : 0;
  return Math.round(base * (1 + fraction));
}
