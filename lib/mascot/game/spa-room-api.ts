import { ApiError, apiDelete, apiGet, apiPost } from "@/lib/api-client";
import { readCompanion, type AiPersona } from "@/lib/mascot/game/companion";
import {
  isAlreadyInRoomCode,
  normalizeRoomCode,
  pickActiveRoom,
  readAlreadyInRoom,
  readSpaBoard,
  roomEndDate,
  spaRoomProblem,
  type RoomClock,
  type SpaBoardRow,
  type SpaNotice,
} from "@/lib/mascot/game/spa-room";

/** REST room. The socket does not create or look up rooms. */
const ROOMS = "/api/v1/mascot/rooms";

/**
 * Bearer token, same as the other API calls, and cookies included.
 * dadiary.vn answers that pair. A preview host still sends the bearer;
 * `include` is what the production page needs for the credential CORS path.
 */
const roomCall = { toastOnError: false, credentials: "include" as const };

export type SpaRoomRecord = {
  code: string;
  cap: number;
  memberCount: number;
  joined: boolean;
  owner: boolean;
  inviteUrl: string;
  /** Empty when the server only sent a code. */
  name: string;
  createdAt: string | null;
  /** ISO end. From ends_at, or created_at plus 8 days. */
  endsAt: string | null;
  /** The room's AI companion. It is not counted in `memberCount`. */
  aiBuddy: SpaAiBuddy | null;
};

export type SpaAiBuddy = {
  nickname: string;
  persona: string;
  outfit: string;
  hair: string;
  accessory: string;
};

/** `ai_buddy`, or the `kind: "ai"` entry in `members`. */
function readAiBuddy(row: Record<string, unknown>): SpaAiBuddy | null {
  const members = Array.isArray(row.members) ? row.members : [];
  for (const item of [row.ai_buddy, ...members]) {
    if (!item || typeof item !== "object") continue;
    const buddy = item as Record<string, unknown>;
    const companion = readCompanion(buddy);
    if (!companion.isBot) continue;
    const text = (value: unknown) => (typeof value === "string" ? value.trim().slice(0, 64) : "");
    return {
      nickname: text(buddy.nickname),
      persona: companion.persona ?? "",
      outfit: text(buddy.outfit),
      hair: text(buddy.hair),
      accessory: text(buddy.accessory),
    };
  }
  return null;
}

/** `{ success, data: { code, cap, member_count, joined, owner, invite_url } }`. */
export function readSpaRoom(data: unknown): SpaRoomRecord | null {
  if (!data || typeof data !== "object") return null;
  const row = data as Record<string, unknown>;
  const code = typeof row.code === "string" ? normalizeRoomCode(row.code) : null;
  if (!code) return null;
  const cap = typeof row.cap === "number" && Number.isFinite(row.cap) ? row.cap : 8;
  const memberCount =
    typeof row.member_count === "number" && Number.isFinite(row.member_count) ? row.member_count : 0;
  const name =
    typeof row.name === "string"
      ? row.name.trim()
      : typeof row.room_name === "string"
        ? row.room_name.trim()
        : typeof row.title === "string"
          ? row.title.trim()
          : "";
  const createdAt = typeof row.created_at === "string" ? row.created_at : null;
  const explicitEnd =
    typeof row.ends_at === "string"
      ? row.ends_at
      : typeof row.end_at === "string"
        ? row.end_at
        : typeof row.ends_on === "string"
          ? row.ends_on
          : null;
  const end = roomEndDate({ endsAt: explicitEnd, createdAt });
  return {
    code,
    cap,
    memberCount,
    joined: row.joined === true,
    owner: row.owner === true,
    inviteUrl: typeof row.invite_url === "string" ? row.invite_url : "",
    name,
    createdAt,
    endsAt: end ? end.toISOString() : null,
    aiBuddy: readAiBuddy(row),
  };
}

export function roomLockFromError(err: unknown): RoomClock | null {
  if (!(err instanceof ApiError)) return null;
  return readAlreadyInRoom(err.payload);
}

export function isAlreadyInRoomError(err: unknown): boolean {
  return err instanceof ApiError && isAlreadyInRoomCode(err.code);
}

export function spaProblemFromError(err: unknown): Exclude<SpaNotice, null> {
  if (err instanceof ApiError) {
    return spaRoomProblem(err.status, err.code ?? null) ?? "offline";
  }
  return "offline";
}

const AI_BUDDY_CODES = [
  "bad_persona",
  "bad_code",
  "invalid_body",
  "not_a_member",
  "room_not_found",
  "ai_buddy_exists",
  "room_full",
  "room_ended",
] as const;

export type AiBuddyProblem = (typeof AI_BUDDY_CODES)[number] | "generic";

export function aiBuddyProblem(err: unknown): AiBuddyProblem {
  if (!(err instanceof ApiError)) return "generic";
  return AI_BUDDY_CODES.find((code) => code === err.code) ?? "generic";
}

/** POST /api/v1/mascot/rooms/:code/ai-buddy. Members only, one buddy per room. */
export async function addAiBuddy(code: string, persona: AiPersona): Promise<SpaRoomRecord> {
  const data = await apiPost<unknown>(`${ROOMS}/${encodeURIComponent(code)}/ai-buddy`, { persona }, roomCall);
  const room = readSpaRoom(data);
  if (!room) throw new ApiError("api", { status: 502, code: "bad_message" });
  return room;
}

/** DELETE /api/v1/mascot/rooms/:code/ai-buddy. Fine when there is no buddy. */
export async function removeAiBuddy(code: string): Promise<SpaRoomRecord> {
  const data = await apiDelete<unknown>(`${ROOMS}/${encodeURIComponent(code)}/ai-buddy`, roomCall);
  const room = readSpaRoom(data);
  if (!room) throw new ApiError("api", { status: 502, code: "bad_message" });
  return room;
}

const MINE_KEY = "beda-spa-rooms";

/** Codes this device has opened. Kept so a full create cap still has a way back in. */
export function readRememberedSpaRooms(storage: Pick<Storage, "getItem">): string[] {
  const raw = storage.getItem(MINE_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    const codes: string[] = [];
    for (const item of parsed) {
      if (typeof item !== "string") continue;
      const code = normalizeRoomCode(item);
      if (code && !codes.includes(code)) codes.push(code);
    }
    return codes.slice(0, 8);
  } catch {
    return [];
  }
}

export function rememberSpaRoom(storage: Pick<Storage, "getItem" | "setItem">, code: string): void {
  const next = normalizeRoomCode(code);
  if (!next) return;
  const codes = [next, ...readRememberedSpaRooms(storage).filter((item) => item !== next)].slice(0, 8);
  storage.setItem(MINE_KEY, JSON.stringify(codes));
}

/** Room still open for lobby chips: no end time, or end is in the future. */
export function isOpenSpaRoom(room: SpaRoomRecord, now = Date.now()): boolean {
  if (!room.endsAt) return true;
  const end = Date.parse(room.endsAt);
  return Number.isFinite(end) && end > now;
}

export function openSpaRooms(rooms: readonly SpaRoomRecord[], now = Date.now()): SpaRoomRecord[] {
  return rooms.filter((room) => room && isOpenSpaRoom(room, now));
}

/**
 * After a successful GET /mine: keep only open codes in `MINE_KEY` and return
 * at most one lobby chip (the active open room).
 */
export function syncSpaRoomsFromMine(
  storage: Pick<Storage, "getItem" | "setItem">,
  rooms: readonly SpaRoomRecord[],
  now = Date.now(),
): string[] {
  const open = openSpaRooms(rooms, now);
  const codes = open.map((room) => room.code);
  storage.setItem(MINE_KEY, JSON.stringify(codes.slice(0, 8)));
  const active = pickActiveRoom(open, now);
  return active ? [active.code] : [];
}

export function readMySpaRooms(data: unknown): SpaRoomRecord[] {
  if (!data || typeof data !== "object") return [];
  const rooms = (data as { rooms?: unknown }).rooms;
  if (!Array.isArray(rooms)) return [];
  const out: SpaRoomRecord[] = [];
  for (const item of rooms) {
    const room = readSpaRoom(item);
    if (room && !out.some((have) => have.code === room.code)) out.push(room);
  }
  return out;
}

/** GET /api/v1/mascot/rooms/mine. Missing on an older server is an empty list. */
export async function listMySpaRooms(): Promise<SpaRoomRecord[]> {
  try {
    const data = await apiGet<unknown>(`${ROOMS}/mine`, roomCall);
    return readMySpaRooms(data);
  } catch (err) {
    if (err instanceof ApiError && (err.status === 404 || err.status === 405)) return [];
    throw err;
  }
}

/**
 * POST /api/v1/mascot/rooms. The server picks the 6-letter code.
 * An empty body plants the leaf tree. Another type spends one seed of that type.
 */
export async function createSpaRoom(treeType?: string | null): Promise<SpaRoomRecord> {
  const body = treeType && treeType !== "leaf" ? { tree_type: treeType } : undefined;
  const data = await apiPost<unknown>(ROOMS, body, roomCall);
  const room = readSpaRoom(data);
  if (!room) throw new ApiError("api", { status: 502, code: "bad_message" });
  return room;
}

/** GET /api/v1/mascot/rooms/:code. Shows x/8 before the socket hello. */
export async function getSpaRoom(code: string): Promise<SpaRoomRecord> {
  const data = await apiGet<unknown>(`${ROOMS}/${encodeURIComponent(code)}`, roomCall);
  const room = readSpaRoom(data);
  if (!room) throw new ApiError("api", { status: 502, code: "bad_message" });
  return room;
}

/** POST /api/v1/mascot/rooms/:code/join. Required before the socket join. */
export async function joinSpaRoom(code: string): Promise<SpaRoomRecord> {
  const data = await apiPost<unknown>(`${ROOMS}/${encodeURIComponent(code)}/join`, undefined, roomCall);
  const room = readSpaRoom(data);
  if (!room) throw new ApiError("api", { status: 502, code: "bad_message" });
  return room;
}

/** POST /api/v1/mascot/rooms/:code/leave. The last member closes the room. */
export async function leaveSpaRoom(code: string): Promise<void> {
  await apiPost(`${ROOMS}/${encodeURIComponent(code)}/leave`, undefined, roomCall);
}

/**
 * GET /api/v1/mascot/rooms/:code/board.
 * Members sorted by care_streak. Missing until the backend ships — callers fall back.
 */
export async function getSpaBoard(code: string): Promise<SpaBoardRow[]> {
  const data = await apiGet<unknown>(`${ROOMS}/${encodeURIComponent(code)}/board`, roomCall);
  const rows = readSpaBoard(data);
  if (!rows) throw new ApiError("api", { status: 502, code: "bad_message" });
  return rows;
}
