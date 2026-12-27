import { SHEET_ANCHOR_Y, SHEET_CSS, SHEET_HAIR_TOP_Y, SPA_SOLE_ON_SHADOW_DROP_Y } from "@/lib/mascot/game/actor-sheet";
import { bubbleColour } from "@/lib/mascot/game/bubble-colour";
import { GROUND_SHADOW_RY } from "@/lib/mascot/game/ground-shadow";
import type { GameClipId, GameHairId, GameLook, GameOutfitId, GamePose } from "@/lib/mascot/game/look";
import {
  lobbyCoord,
  lobbyLook,
  lobbyPose,
  isSessionId,
  registrationNickname,
  type LobbyFacing,
  type RegistrationNameSource,
  type WirePerson,
} from "@/lib/mascot/game/lobby-live";
import { readCompanion, readSpeech } from "@/lib/mascot/game/companion";
import { isCaroOp, readCaroEvent, type CaroEvent } from "@/lib/mascot/game/caro";
import { SPA_BOUNDS, SPA_PHONE_BOUNDS, clamp, clampCamera, clampPoint, type Bounds, type Camera } from "@/lib/mascot/game/walk";

/**
 * 8-person spa room (phòng nhóm).
 *
 * Same WebSocket as the lobby: `/api/v1/mascot/lobby/ws`.
 * Frames use `channel: "room"` and only fields the hub already accepts
 * (`v`, `channel`, `op`, `code`, `nickname`, `outfit`, `hair`, `accessory`,
 * `x`, `y`, `facing`, `action`, `target`, `hide`). Gestures are `wave`,
 * `heart`, `cheer`, and `poke`. There is no text field. A socket `join` works only after
 * REST membership. `not_available` still falls back to the sample room.
 *
 * Membership is REST, not a socket op:
 * - POST /api/v1/mascot/rooms creates a room and returns `code`
 * - GET  /api/v1/mascot/rooms/:code reads member_count before sitting
 * - POST /api/v1/mascot/rooms/:code/join sits down (a second join is a no-op)
 * - POST /api/v1/mascot/rooms/:code/leave stands up
 *
 * The socket only accepts channel "room" op `join` after that membership.
 * `not_a_member` means the REST join has not landed yet. There is no
 * socket `create` or `get`.
 *
 * Server replies use `channel: "room"`:
 * - `hello` — you are in. `session_id`, `code`, `count`, `cap`, `people`
 * - `tick` — `upserts`, `left`, `events`, `count`, `cap`
 * - `error` — `not_a_member`, `not_joined`, `room_full`, `room_not_found`,
 *   `rate_limited`, `not_available`
 *
 * Invite links are always `https://dadiary.vn/be-da/phong/<CODE>`.
 * No level, points, email, or chat goes on the wire.
 */

export const SPA_ROOM_CAP = 8;
/** One room stays open this many days, then the person can create or join another. */
export const SPA_ROOM_LIFE_DAYS = 8;
export const ROOM_TIME_ZONE = "Asia/Ho_Chi_Minh";
export const SPA_ROOM_CODE_LENGTH = 6;
/** No 0/O or 1/I, so a code read aloud is hard to mix up. */
export const SPA_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const SPA_INVITE_ORIGIN = "https://dadiary.vn";
export const SPA_TAB_KEY = "beda-spa-tab";

const WIRE_KEYS = new Set([
  "v",
  "channel",
  "op",
  "nickname",
  "outfit",
  "hair",
  "accessory",
  "x",
  "y",
  "facing",
  "action",
  "target",
  "hide",
  "code",
  "gender",
  "bubble",
]);

/** Pixel size of `public/mascot/rooms/spa-room-landscape.webp`. Every viewport shows this plate. */
export const SPA_LANDSCAPE_WIDTH = 1600;
export const SPA_LANDSCAPE_HEIGHT = 1000;

const SPA_BACK_ROW_Y = 0.668;
const SPA_FRONT_ROW_Y = 0.74;

/**
 * Eight foot slots in plate pixels, in two staggered rows with a center aisle for
 * the tree. The front row stays high enough to clear the pill row on a phone.
 */
export const SPA_SLOTS = [
  { id: "back-1", x: 200, y: SPA_BACK_ROW_Y * 1000 },
  { id: "front-1", x: 325, y: SPA_FRONT_ROW_Y * 1000 },
  { id: "back-2", x: 450, y: SPA_BACK_ROW_Y * 1000 },
  { id: "front-2", x: 575, y: SPA_FRONT_ROW_Y * 1000 },
  { id: "front-3", x: 912, y: SPA_FRONT_ROW_Y * 1000 },
  { id: "back-3", x: 1040, y: SPA_BACK_ROW_Y * 1000 },
  { id: "front-4", x: 1165, y: SPA_FRONT_ROW_Y * 1000 },
  { id: "back-4", x: 1295, y: SPA_BACK_ROW_Y * 1000 },
] as const;

export const SPA_SELF_SLOT = "front-3";

export type SpaSeatId = Exclude<(typeof SPA_SLOTS)[number]["id"], typeof SPA_SELF_SLOT>;

export type SpaSeat = {
  id: SpaSeatId;
  /** Percent across the plate. */
  x: number;
  /** Percent down the plate, at the feet. */
  y: number;
};

function seatAt(id: SpaSeatId): SpaSeat {
  const slot = SPA_SLOTS.find((item) => item.id === id)!;
  return { id, x: (slot.x / SPA_LANDSCAPE_WIDTH) * 100, y: (slot.y / SPA_LANDSCAPE_HEIGHT) * 100 };
}

/** Fill order for everyone but Bạn: the slots around Bạn first, so friends are on screen. */
export const SPA_SEATS: readonly SpaSeat[] = (
  ["front-2", "back-3", "front-4", "back-2", "front-1", "back-4", "back-1"] as const
).map(seatAt);

const SPA_SELF = SPA_SLOTS.find((slot) => slot.id === SPA_SELF_SLOT)!;

export const SPA_YOU = {
  id: "you" as const,
  x: (SPA_SELF.x / SPA_LANDSCAPE_WIDTH) * 100,
  y: (SPA_SELF.y / SPA_LANDSCAPE_HEIGHT) * 100,
  scale: 1.1,
};

/** Matches the self slot, so a new arrival does not jump when the server answers. */
export const SPA_DEFAULT_SPAWN = { x: SPA_SELF.x / SPA_LANDSCAPE_WIDTH, y: SPA_SELF.y / SPA_LANDSCAPE_HEIGHT };

/** Foot depth of the shared DaDiary pot, in the aisle below the tea table. */
export const SPA_TREE_FOOT_Y = 0.735;

const SPA_SAMPLE: readonly {
  id: string;
  nickname: string;
  outfit: GameOutfitId;
  hair: GameHairId;
  clip: GameClipId | null;
}[] = [
  { id: "tra-sua", nickname: "Trà Sữa", outfit: "outfit_ao_dai", hair: "hair_twin_tails", clip: null },
  { id: "may-hong", nickname: "Mây Hồng", outfit: "outfit_vay_hoa", hair: "hair_sleep_buns", clip: "accessory_flower_clip" },
  { id: "oc-que", nickname: "Ốc Quế", outfit: "outfit_hoodie", hair: "hair_short_bob", clip: null },
  { id: "banh-flan", nickname: "Bánh Flan", outfit: "outfit_pajamas", hair: "hair_twin_tails", clip: "accessory_ribbon_bow" },
];

export type SpaGuest = {
  id: string;
  nickname: string;
  /** Set only when this guest has no x/y yet and is sitting in a mockup seat. */
  seat: SpaSeatId | null;
  /** 0..1 across the stage. Null until the server sends a position. */
  x: number | null;
  /** 0..1 down the stage, at the feet. Null until the server sends a position. */
  y: number | null;
  facing: LobbyFacing;
  outfit: GameOutfitId;
  hair: GameHairId;
  clip: GameLook["clip"];
  /** Male visitors use the drawn boy hair and pajamas. */
  gender?: "male";
  pose: GamePose | null;
  sample: boolean;
  /** Omitted or 0 means no flame. */
  careStreak?: number;
  /** Known bubble colour from the room payload. Missing keeps the default bubble. */
  bubble?: string;
  /** The room's AI companion. Not a member. */
  isBot?: true;
  persona?: string;
};

export type SpaBoardRow = { nickname: string; careStreak: number };

/** Highest streak above zero. Zero never counts. */
export function topCareStreak(values: readonly (number | undefined)[]): number {
  let top = 0;
  for (const value of values) {
    if (value != null && value > top) top = value;
  }
  return top;
}

export function careStreakOf(value: number | undefined): number {
  if (value == null || !Number.isFinite(value) || value <= 0) return 0;
  return Math.min(9999, Math.floor(value));
}

/** Board order: higher streak first, then nickname. */
export function rankCareStreaks(rows: readonly SpaBoardRow[]): SpaBoardRow[] {
  return [...rows]
    .map((row) => ({ nickname: row.nickname.trim(), careStreak: careStreakOf(row.careStreak) }))
    .filter((row) => row.nickname.length > 0)
    .sort((a, b) => b.careStreak - a.careStreak || a.nickname.localeCompare(b.nickname, "vi"));
}

/** Accepts `{ members | people | board: [{ nickname, care_streak }] }` or a bare list. */
export function readSpaBoard(data: unknown): SpaBoardRow[] | null {
  const record = data && typeof data === "object" ? (data as Record<string, unknown>) : null;
  const list = Array.isArray(data)
    ? data
    : record
      ? record.members ?? record.people ?? record.board
      : null;
  if (!Array.isArray(list)) return null;
  const rows: SpaBoardRow[] = [];
  for (const item of list) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    const nickname = typeof row.nickname === "string" ? row.nickname.trim() : "";
    if (!nickname) continue;
    const raw = row.care_streak;
    const careStreak =
      typeof raw === "number" && Number.isFinite(raw) && raw > 0 ? Math.min(9999, Math.floor(raw)) : 0;
    rows.push({ nickname, careStreak });
  }
  return rankCareStreaks(rows);
}

export type BoardMedal = "gold" | "silver" | "bronze" | null;

/**
 * Dense medals by distinct care_streak, after the board sort (high streak, then name).
 * The highest value is gold, the next silver, the next bronze. Ties share that medal.
 * A fourth distinct value, and every 0, gets no medal.
 */
export function boardMedals(rows: readonly { careStreak: number }[]): BoardMedal[] {
  const ladder: BoardMedal[] = ["gold", "silver", "bronze"];
  const distinct = [...new Set(rows.map((row) => row.careStreak).filter((value) => value > 0))].sort((a, b) => b - a);
  const byValue = new Map<number, BoardMedal>();
  distinct.forEach((value, index) => {
    byValue.set(value, index < ladder.length ? ladder[index]! : null);
  });
  return rows.map((row) => (row.careStreak > 0 ? byValue.get(row.careStreak) ?? null : null));
}

/** Extra label drop when solo (0: hair-top tags sit just above the crown). */
export const SOLO_NAME_HUG_PX = 0;

/** Gap between a name tag bottom and the painted hair crown (screen px). */
export const SPA_NAME_HAIR_GAP_PX = 4;

/** Gap between the ground shadow and a name tag placed below (screen px). */
export const SPA_NAME_FEET_GAP_PX = 3;

/** Extra downward shift for the self label. 0 once anyone else is in the room. */
export function soloNameHug(people: number): number {
  return people <= 1 ? SOLO_NAME_HUG_PX : 0;
}

/**
 * Screen y under the drawn shoes and their ground shadow, from a `.beda-spa-art` box.
 * The figure stands a little below that box (see `.beda-spa .beda-stride`), and
 * the shoes reach about as far under that line as the shadow does.
 */
export function spaFeetLine(art: { bottom: number; height: number }): number {
  return art.bottom + art.height * (SPA_SOLE_ON_SHADOW_DROP_Y + GROUND_SHADOW_RY);
}

export type ScreenRect = { left: number; top: number; right: number; bottom: number };

/**
 * How far to move the pot's water pill so it clears the name tags. A name stays
 * under its shoes, so the pill is what yields: beside the tag, or below it,
 * whichever is the shorter move that stays inside `area`.
 */
export function waterPillShift(pill: ScreenRect, tags: readonly ScreenRect[], area: ScreenRect): { x: number; y: number } {
  const hits = (box: ScreenRect) =>
    tags.filter((tag) => box.left < tag.right && box.right > tag.left && box.top < tag.bottom && box.bottom > tag.top);
  const blocking = hits(pill);
  if (blocking.length === 0) return { x: 0, y: 0 };
  const gap = 4;
  const moves = [
    { x: Math.min(...blocking.map((tag) => tag.left)) - gap - pill.right, y: 0 },
    { x: Math.max(...blocking.map((tag) => tag.right)) + gap - pill.left, y: 0 },
    { x: 0, y: Math.max(...blocking.map((tag) => tag.bottom)) + gap - pill.top },
  ].sort((a, b) => Math.abs(a.x) + Math.abs(a.y) - (Math.abs(b.x) + Math.abs(b.y)));
  const fits = moves.find((move) => {
    const box = { left: pill.left + move.x, right: pill.right + move.x, top: pill.top + move.y, bottom: pill.bottom + move.y };
    return box.left >= area.left && box.right <= area.right && box.bottom <= area.bottom && hits(box).length === 0;
  });
  return fits ?? { x: 0, y: 0 };
}

/** Pixel height of the drawn sprite when the art box is `width` wide. */
export function spaSpriteDrawnH(artWidth: number): number {
  return artWidth * (SHEET_CSS.h / SHEET_CSS.w);
}

/**
 * Screen Y of the hair crown from the foot line and drawn width.
 * Uses the baked sheet anchor and hair crown, not the CSS art box height.
 */
export function spaSheetHairTopScreen(feetY: number, artWidth: number): number {
  const drawn = spaSpriteDrawnH(artWidth);
  return feetY - SHEET_ANCHOR_Y * drawn + (SHEET_HAIR_TOP_Y / SHEET_CSS.h) * drawn;
}

/** Screen Y of the painted bun crown on phone tags (below the sheet hair anchor). */
export function spaBunCrownScreen(feetY: number, artWidth: number): number {
  const drawn = spaSpriteDrawnH(artWidth);
  return feetY - SHEET_ANCHOR_Y * drawn + (48 / SHEET_CSS.h) * drawn;
}

/** @deprecated Use {@link spaSheetHairTopScreen}. */
export function spaSpriteHeadTopFromFeet(
  feetY: number,
  art: Pick<DOMRect, "width" | "height">,
): number {
  return spaSheetHairTopScreen(feetY, art.width);
}

/** Screen Y of visible hair from the art foot line (DOM SVG fallback). */
export function spaSpriteHeadTop(art: Pick<DOMRect, "top" | "bottom" | "width" | "height">): number {
  return spaSheetHairTopScreen(art.bottom, art.width);
}

/**
 * One size while walking. Depth used to scale the figure (nearer feet drew
 * bigger), which read as a zoom. y is ignored on purpose.
 */
export function spaFootScale(_y: number): number {
  return 1;
}

/** Share an invite, or copy it when the sheet is missing or fails. A cancel copies nothing. */
export function shouldCopyInviteLink(shared: boolean, errorName: string | null): boolean {
  if (shared) return false;
  if (errorName === "AbortError") return false;
  return true;
}

/** Smallest screen room kept under the front-row foot line for the name tag. */
export const SPA_NAME_ROOM_PX = 30;
/** A short screen may enlarge the plate this far past its height to lift the floor over the HUD. */
const SPA_MAX_OVERSCAN = 1.35;
/** How far your shoes and their shadow reach under the art box, per px of plate width. */
const SPA_SHOE_DROP_PER_PX = spaFeetLine({ bottom: 0, height: 0.1 * SPA_YOU.scale * (SHEET_CSS.h / SHEET_CSS.w) });
/** Name room besides the shoes. `.beda-name-slot` already holds the foot point 12px under the art box. */
const spaNameRoomPad = (labelH: number) => SPA_NAME_FEET_GAP_PX + labelH + 2 - 12;

/** Room under the foot point for the shoes, their shadow, and a name label `labelH` tall. */
export function spaNameRoom(worldW: number, labelH: number): number {
  return Math.max(SPA_NAME_ROOM_PX, Math.ceil(worldW * SPA_SHOE_DROP_PER_PX + spaNameRoomPad(labelH)));
}

/**
 * World size that covers the whole frame with the wide plate, never with side bars.
 * `hud` is the pill row plus dock at the bottom: a short screen grows the plate so
 * the front row and its `labelH` name still stand above it, cropping some back wall.
 */
export function coverSpaRoom(viewW: number, viewH: number, hud = 0, labelH = 0): { width: number; height: number } {
  const w = Number.isFinite(viewW) ? Math.max(0, viewW) : 0;
  const h = Number.isFinite(viewH) ? Math.max(0, viewH) : 0;
  if (w === 0 || h === 0) return { width: 0, height: 0 };
  const aspect = SPA_LANDSCAPE_WIDTH / SPA_LANDSCAPE_HEIGHT;
  const cover = Math.max(h, w / aspect);
  const floor = 1 - SPA_FRONT_ROW_Y;
  // The shoes grow with the plate, so the second term solves for the height that fits them.
  const lifted =
    hud > 0
      ? Math.max(
          (hud + SPA_NAME_ROOM_PX) / floor,
          labelH > 0 ? (hud + spaNameRoomPad(labelH) + 1) / (floor - SPA_SHOE_DROP_PER_PX * aspect) : 0,
        )
      : 0;
  const height = Math.max(cover, Math.min(lifted, h * SPA_MAX_OVERSCAN));
  return { width: height * aspect, height };
}

export type SpaFrame = {
  viewW: number;
  viewH: number;
  worldW: number;
  worldH: number;
  /** Top of the pill row, in frame px. */
  floorBottom: number;
  /** See {@link spaNameRoom}. */
  nameRoom?: number;
  /**
   * Plate top in frame px at the default zoom, set by {@link framePhoneSpaRoom}. The plate
   * then does not cover the frame by itself; painted wall and floor fill the rest.
   */
  top?: number;
};

/** Screens of plate side by side on an upright phone. A cover fit would show only one in 3.5. */
const SPA_PHONE_PLATE_WIDTHS = 2.3;
/** Where the wall meets the floor, as a share of the plate height. */
const SPA_PLATE_BASEBOARD_Y = 0.531;
/** Where that line sits on a phone screen, so the floor gets more of it than the wall. */
const SPA_PHONE_BASEBOARD = 0.42;
export const SPA_PHONE_ZOOM_MIN = 0.8;

export function isSpaPhoneFrame(viewW: number, viewH: number): boolean {
  return viewW > 0 && viewW < 600 && viewH > viewW * 1.2;
}

/** The wide, floor-first framing for an upright phone. */
export function framePhoneSpaRoom(viewW: number, viewH: number): { width: number; height: number; top: number } {
  const width = viewW * SPA_PHONE_PLATE_WIDTHS;
  const height = (width * SPA_LANDSCAPE_HEIGHT) / SPA_LANDSCAPE_WIDTH;
  return { width, height, top: viewH * SPA_PHONE_BASEBOARD - height * SPA_PLATE_BASEBOARD_Y };
}

/**
 * Keep a panned or zoomed camera on the room. A phone zoomed in stays inside what the
 * default zoom showed; zoomed out, the wall line holds still and the room shrinks around it.
 */
export function clampSpaCamera(camera: Camera, frame: SpaFrame): Camera {
  if (frame.top == null) return clampCamera(camera, frame.viewW, frame.viewH, frame.worldW, frame.worldH);
  const { scale } = camera;
  const x = clamp(camera.x, Math.min(0, frame.viewW - frame.worldW * scale), 0);
  const y =
    scale < 1
      ? frame.top + frame.worldH * SPA_PLATE_BASEBOARD_Y * (1 - scale)
      : clamp(camera.y, frame.viewH - (frame.viewH - frame.top) * scale, frame.top * scale);
  return { x, y, scale };
}

/**
 * Where the camera wants to be. Sideways it centers Bé Da. Up and down it holds
 * still at the default zoom, so walking never bobs the room, and follows only
 * once the person has zoomed in.
 */
export function spaCameraTarget(
  frame: SpaFrame,
  feet: { x: number; y: number },
  scale: number,
): { x: number; y: number } {
  const width = frame.worldW * scale;
  const height = frame.worldH * scale;
  const x = clamp(frame.viewW / 2 - feet.x * width, Math.min(0, frame.viewW - width), 0);
  if (frame.top != null) {
    const wantY = scale > 1.05 ? frame.floorBottom * 0.72 - feet.y * height : frame.top * scale;
    return { x, y: clampSpaCamera({ x, y: wantY, scale }, frame).y };
  }
  const wantY =
    scale > 1.05
      ? frame.floorBottom * 0.72 - feet.y * height
      : frame.floorBottom - (frame.nameRoom ?? SPA_NAME_ROOM_PX) - SPA_BOUNDS.maxY * height;
  return { x, y: clamp(wantY, Math.min(0, frame.viewH - height), 0) };
}

/** Lowest foot line that keeps a name tag above the pill row on this screen. */
export function spaFloorMaxY(frame: SpaFrame): number {
  if (frame.top != null) {
    const reach = frame.floorBottom - (frame.nameRoom ?? SPA_NAME_ROOM_PX) - frame.top;
    return clamp(reach / Math.max(1, frame.worldH), SPA_FRONT_ROW_Y, SPA_PHONE_BOUNDS.maxY);
  }
  const reach = frame.floorBottom - (frame.nameRoom ?? SPA_NAME_ROOM_PX) + (frame.worldH - frame.viewH);
  return clamp(reach / Math.max(1, frame.worldH), SPA_FRONT_ROW_Y, SPA_BOUNDS.maxY);
}

/** Where your own feet may go on this screen. */
export function spaWalkBounds(frame: SpaFrame): Bounds {
  return { ...(frame.top == null ? SPA_BOUNDS : SPA_PHONE_BOUNDS), maxY: spaFloorMaxY(frame) };
}

/** Label above a character; never substitute the «Bạn» copy — use a real nickname or fallback. */
export function spaCharacterLabel(nickname: string, fallback = ""): string {
  const trimmed = nickname.trim();
  if (trimmed.length > 0) return trimmed;
  return fallback.trim();
}

/** Screen rect of the painted pixels when an `<img>` uses object-fit: contain. */
export function domImagePaintRect(
  img: Pick<Element, "getBoundingClientRect"> & { naturalWidth?: number; naturalHeight?: number },
): { left: number; top: number; right: number; bottom: number; width: number; height: number } {
  const box = img.getBoundingClientRect();
  const nw = "naturalWidth" in img && img.naturalWidth && img.naturalWidth > 1 ? img.naturalWidth : box.width || 1;
  const nh = "naturalHeight" in img && img.naturalHeight && img.naturalHeight > 1 ? img.naturalHeight : box.height || 1;
  const fit = Math.min(box.width / nw, box.height / nh);
  const width = nw * fit;
  const height = nh * fit;
  const left = box.left + (box.width - width) / 2;
  const top = box.top + (box.height - height) / 2;
  return { left, top, right: left + width, bottom: top + height, width, height };
}

/** Visible pot pixels in {@link treePotSrc} (viewBox 0 0 200 260). */
const TREE_POT_VIEWBOX_PAINT = { left: 40 / 200, top: 170 / 260, right: 40 / 200, bottom: 6 / 260 };

export function spaTreePotPaintRect(
  img: Pick<Element, "getBoundingClientRect"> & { naturalWidth?: number; naturalHeight?: number },
): { left: number; top: number; right: number; bottom: number; width: number; height: number } {
  const fit = domImagePaintRect(img);
  const left = fit.left + fit.width * TREE_POT_VIEWBOX_PAINT.left;
  const top = fit.top + fit.height * TREE_POT_VIEWBOX_PAINT.top;
  const right = fit.right - fit.width * TREE_POT_VIEWBOX_PAINT.right;
  const bottom = fit.bottom - fit.height * TREE_POT_VIEWBOX_PAINT.bottom;
  const width = Math.max(0, right - left);
  const height = Math.max(0, bottom - top);
  return { left, top, right, bottom, width, height };
}

/** Motion code may reparent the pill onto `.beda-spa`; put it back before React closes the tree. */
export function restoreTreeStatusPill(spot: HTMLElement, water: HTMLElement): void {
  if (water.parentElement !== spot) spot.appendChild(water);
  water.style.removeProperty("position");
  water.style.removeProperty("top");
  water.style.removeProperty("left");
  water.style.removeProperty("right");
  water.style.removeProperty("translate");
  water.style.removeProperty("max-width");
  water.style.removeProperty("margin-left");
  water.style.removeProperty("margin-right");
  water.style.removeProperty("z-index");
  water.style.removeProperty("visibility");
  delete water.dataset.side;
}

/** True when a tick adds or removes a member, so the header should reread member_count. */
export function spaMembershipChanged(
  tick: { upserts: readonly { id: string }[]; left: readonly string[]; events: readonly { op: string }[] },
  previousIds: ReadonlySet<string>,
): boolean {
  if (tick.left.length > 0) return true;
  if (tick.events.some((event) => event.op === "join" || event.op === "leave")) return true;
  return tick.upserts.some((person) => !previousIds.has(person.id));
}

/** Nearer feet paint in front. A 0.001 change in y separates the two spa rows. */
export function spaStackZ(y: number): number {
  if (!Number.isFinite(y)) return 0;
  return Math.round(y * 1000);
}

export type SpaNotice =
  | "full"
  | "missing"
  | "bad-code"
  | "name"
  | "rate"
  | "too-many"
  | "already-in"
  | "ended"
  | "member"
  | "offline"
  | null;

export type RoomClientFrame =
  | {
      op: "join";
      code: string;
      nickname: string;
      outfit: string;
      hair: string;
      accessory: string;
      gender?: "male";
      facing: LobbyFacing;
      action: "idle";
    }
  | { op: "leave" }
  | { op: "wave" | "heart" | "cheer" | "poke"; target?: string }
  | { op: "compliment"; target: string }
  | { op: "hide"; hide: string[] }
  | { op: "move-to"; x: number; y: number; facing?: LobbyFacing; action?: "idle" | "walk" };

export type RoomEvent = {
  op: "join" | "leave" | "wave" | "heart" | "compliment" | "cheer" | "poke" | "nudge" | "tree_watered" | "tree_level_up";
  id?: string;
  from?: string;
  target?: string;
  /** Server sentence on a nudge (not shown), or an AI companion's speech bubble. */
  message?: string;
  /** Optional nudge variant. The server does not send one today. */
  variant?: unknown;
  type?: unknown;
  nudgeType?: unknown;
  /** Set on tree_watered and tree_level_up. Display name, no account id. */
  tree?: {
    name: string;
    waters: number;
    required: number;
    progress: number;
    stage: number;
    treeType: string;
  };
};

export type RoomServerMessage =
  | { op: "caro"; event: CaroEvent }
  | { op: "hello"; sessionId: string; code: string; count: number; cap: number; people: WirePerson[] }
  | { op: "room"; code: string; count: number; cap: number; people: WirePerson[] }
  | { op: "tick"; count: number; cap: number; upserts: WirePerson[]; left: string[]; events: RoomEvent[] }
  | { op: "error"; code: string }
  | { op: "bye" }
  | { op: "replaced" }
  | { op: "ignore" };

export type RoomSnapshot = {
  sessionId: string | null;
  code: string;
  count: number;
  cap: number;
  people: WirePerson[];
};

export function emptyRoom(code = ""): RoomSnapshot {
  return { sessionId: null, code, count: 0, cap: SPA_ROOM_CAP, people: [] };
}

export function normalizeRoomCode(raw: string): string | null {
  const code = raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (code.length !== SPA_ROOM_CODE_LENGTH) return null;
  for (const char of code) {
    if (!SPA_CODE_ALPHABET.includes(char)) return null;
  }
  return code;
}

export function makeRoomCode(random: () => number = Math.random): string {
  let code = "";
  const size = SPA_CODE_ALPHABET.length;
  for (let i = 0; i < SPA_ROOM_CODE_LENGTH; i++) {
    const roll = random();
    const unit = Number.isFinite(roll) ? Math.min(0.999999, Math.max(0, roll)) : 0;
    code += SPA_CODE_ALPHABET[Math.floor(unit * size)] ?? "A";
  }
  return code;
}

export function roomInvitePath(code: string): string {
  return `/be-da/phong/${code}`;
}

export function roomInviteUrl(code: string): string {
  return `${SPA_INVITE_ORIGIN}${roomInvitePath(code)}`;
}

/** Zalo's share sheet. The link is the invite, not a chat message. */
export function zaloShareUrl(inviteUrl: string): string {
  return `https://zalo.me/share?url=${encodeURIComponent(inviteUrl)}`;
}

const ROOM_LIFE_MS = SPA_ROOM_LIFE_DAYS * 24 * 60 * 60 * 1000;

/** The one open room this account is still in. */
export type RoomClock = {
  code: string;
  /** Shown in the one-room sentence. The code, when the server sent no name. */
  name: string;
  /** ISO end. Null when the server did not say when the room closes. */
  endsAt: string | null;
};

function parseIso(value: string | null | undefined): Date | null {
  if (!value || !value.trim()) return null;
  const at = Date.parse(value);
  if (!Number.isFinite(at)) return null;
  return new Date(at);
}

function firstText(...values: unknown[]): string | null {
  for (const value of values) {
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return null;
}

/** Explicit end, or created_at plus 8 days. */
export function roomEndDate(input: { endsAt?: string | null; createdAt?: string | null }): Date | null {
  const explicit = parseIso(input.endsAt);
  if (explicit) return explicit;
  const created = parseIso(input.createdAt);
  if (!created) return null;
  return new Date(created.getTime() + ROOM_LIFE_MS);
}

/** Days still left, from 8 down to 0. A partial day counts as one until the end instant. */
export function remainingRoomDays(endsAt: Date, now: Date): number {
  const left = endsAt.getTime() - now.getTime();
  if (left <= 0) return 0;
  return Math.min(SPA_ROOM_LIFE_DAYS, Math.ceil(left / (24 * 60 * 60 * 1000)));
}

export function formatRoomEndDate(endsAt: Date, locale: string): string {
  const vi = locale.toLowerCase().startsWith("vi");
  return new Intl.DateTimeFormat(vi ? "vi-VN" : "en-US", {
    timeZone: ROOM_TIME_ZONE,
    day: "numeric",
    month: vi ? "numeric" : "long",
    year: "numeric",
  }).format(endsAt);
}

export function oneRoomMessage(name: string, dateLabel: string, locale: string): string {
  const room = name.trim();
  if (locale.toLowerCase().startsWith("vi")) {
    return `Bạn đang ở phòng ${room}. Mỗi người chỉ ở 1 phòng thôi, phòng kết thúc ngày ${dateLabel} rồi bạn tạo hoặc vào phòng mới nhé.`;
  }
  return `You are in room ${room}. Each person can only be in 1 room. The room ends on ${dateLabel}, then you can create or join a new one.`;
}

function readClockRow(row: unknown): RoomClock | null {
  if (!row || typeof row !== "object") return null;
  const rec = row as Record<string, unknown>;
  const rawCode = typeof rec.room_code === "string" ? rec.room_code : typeof rec.code === "string" ? rec.code : "";
  const code = normalizeRoomCode(rawCode);
  if (!code) return null;
  const name = firstText(rec.name, rec.room_name, rec.title) ?? code;
  const end = roomEndDate({
    endsAt: firstText(rec.ends_at, rec.end_at, rec.ends_on, rec.end_time, rec.expires_at),
    createdAt: firstText(rec.created_at),
  });
  return { code, name, endsAt: end ? end.toISOString() : null };
}

/** 409 body whose code is already_in_room, plus the room the person is already in. */
export function readAlreadyInRoom(payload: unknown): RoomClock | null {
  if (!payload || typeof payload !== "object") return null;
  const body = payload as Record<string, unknown>;
  const error = body.error && typeof body.error === "object" ? (body.error as Record<string, unknown>) : null;
  const code = firstText(error?.code, body.code) ?? "";
  if (!isAlreadyInRoomCode(code)) return null;
  const nested =
    readClockRow(error?.room) ??
    readClockRow(error?.current_room) ??
    readClockRow(body.data) ??
    readClockRow(body.room);
  if (nested) return nested;
  if (!error) return null;
  return readClockRow({
    room_code: error.room_code ?? error.current_code,
    name: firstText(error.room_name, error.name),
    ends_at: firstText(error.ends_at, error.end_at, error.ends_on, error.end_time),
    created_at: firstText(error.created_at),
  });
}

/** The open room to keep. A room whose end has passed is ignored. */
export function pickActiveRoom(
  rooms: readonly { code: string; name?: string; endsAt?: string | null; createdAt?: string | null }[],
  now = Date.now(),
): RoomClock | null {
  const open: { clock: RoomClock; end: number }[] = [];
  for (const room of rooms) {
    const code = normalizeRoomCode(room.code);
    if (!code) continue;
    const end = roomEndDate({ endsAt: room.endsAt ?? null, createdAt: room.createdAt ?? null });
    if (end && end.getTime() <= now) continue;
    const name = (room.name ?? "").trim() || code;
    open.push({
      clock: { code, name, endsAt: end ? end.toISOString() : null },
      end: end ? end.getTime() : Number.POSITIVE_INFINITY,
    });
  }
  if (open.length === 0) return null;
  open.sort((a, b) => b.end - a.end);
  return open[0]!.clock;
}

/** Zalo share first. Web Share only when that window did not open. */
export function roomShareChoice(zaloOpened: boolean, canWebShare: boolean): "zalo" | "web-share" | "zalo-link" {
  if (zaloOpened) return "zalo";
  if (canWebShare) return "web-share";
  return "zalo-link";
}

export function sampleSpaGuests(
  hidden: ReadonlySet<string>,
  poses: Readonly<Record<string, GamePose | null | undefined>> = {},
): SpaGuest[] {
  const guests: SpaGuest[] = [];
  SPA_SAMPLE.forEach((friend, index) => {
    if (hidden.has(friend.id)) return;
    const seat = SPA_SEATS[index];
    if (!seat) return;
    guests.push({
      id: friend.id,
      nickname: friend.nickname,
      seat: seat.id,
      x: null,
      y: null,
      facing: "right",
      outfit: friend.outfit,
      hair: friend.hair,
      clip: friend.clip,
      pose: poses[friend.id] ?? null,
      sample: true,
    });
  });
  return guests;
}

/** How long a real room may stay on «Đang vào phòng…» before we offer Thử lại. */
export const SPA_ENTRY_TIMEOUT_MS = 10_000;

const ENTRY_ERRORS = new Set<Exclude<SpaNotice, null>>(["offline", "missing", "bad-code", "member", "rate"]);

/**
 * Once the room has been entered, a later socket drop or the 10s timer
 * must not replace the room with the entry error. Only the first wait can.
 */
/** UI gate before the room shell mounts refs and motion hooks. */
export function spaRoomUiEntryPhase(
  entry: "loading" | "room" | "error" | undefined,
): "loading" | "room" | "error" {
  return entry ?? "room";
}

export function spaEntryPhase(input: {
  live: boolean;
  entered?: boolean;
  timedOut: boolean;
  notice: SpaNotice;
}): "loading" | "room" | "error" {
  if (input.entered || input.live) return "room";
  if (input.notice === "full" || input.notice === "ended" || input.notice === "already-in") return "room";
  if (input.timedOut || (input.notice != null && ENTRY_ERRORS.has(input.notice))) return "error";
  return "loading";
}

/** Membership ends only when the person confirms «Rời phòng». */
export function spaMembershipEnds(reason: "retry" | "unmount" | "explicit"): boolean {
  return reason === "explicit";
}

/** People to draw. Sample friends exist only when there is no room code. */
export function spaRoomGuests(input: {
  code: string | null;
  live: boolean;
  notice: SpaNotice;
  previewCount: number | null;
  people: readonly WirePerson[];
  selfId: string | null;
  hidden: ReadonlySet<string>;
  poses?: Readonly<Record<string, GamePose | null | undefined>>;
}): SpaGuest[] {
  if (input.code) {
    if (!input.live) return [];
    return seatGuests(input.people, input.selfId, input.hidden, input.poses);
  }
  if (input.notice != null || input.previewCount != null) return [];
  return sampleSpaGuests(input.hidden, input.poses);
}

const SPA_STACK_EPS = 0.02;
/** Where the server puts someone who has not walked yet. */
const SPA_SERVER_SPAWN = { x: 0.5, y: 0.7 };
const SPA_STACK_STEP = 0.09;

const SPA_SEAT_CLEAR_X = 0.055;

export type SpaSpreadOptions = { selfId?: string | null };

/**
 * Feet as they are drawn. Members still on the server spawn stand on the room
 * slots, Bạn on the self slot. Members who walked onto one point stand side by
 * side. Anyone alone elsewhere stays put. Every result stays inside the floor.
 */
export function spreadSpaFeet(
  people: readonly { id: string; x: number; y: number }[],
  options: SpaSpreadOptions = {},
): Map<string, { x: number; y: number }> {
  const sorted = [...people].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const groups: { anchor: { x: number; y: number }; members: typeof sorted }[] = [];
  for (const person of sorted) {
    const group = groups.find((item) => Math.hypot(item.anchor.x - person.x, item.anchor.y - person.y) < SPA_STACK_EPS);
    if (group) group.members.push(person);
    else groups.push({ anchor: { x: person.x, y: person.y }, members: [person] });
  }
  const out = new Map<string, { x: number; y: number }>();
  let seat = 0;
  for (const group of groups) {
    if (Math.hypot(group.anchor.x - SPA_SERVER_SPAWN.x, group.anchor.y - SPA_SERVER_SPAWN.y) < 0.002) {
      for (const person of group.members) {
        const next = person.id === options.selfId ? undefined : SPA_SEATS[seat++];
        out.set(person.id, next ? { x: next.x / 100, y: next.y / 100 } : { ...SPA_DEFAULT_SPAWN });
      }
      continue;
    }
    const count = group.members.length;
    group.members.forEach((person, index) => {
      const shift = (index - (count - 1) / 2) * SPA_STACK_STEP;
      // The deepest floor any screen allows, so a friend on a phone is not pulled back here.
      out.set(person.id, clampPoint({ x: person.x + shift, y: person.y }, { ...SPA_BOUNDS, maxY: SPA_PHONE_BOUNDS.maxY }));
    });
  }
  return out;
}

/** Widest a 12px name pill may be. */
export const SPA_TAG_MAX_PX = 152;

export type SpaNameLabel = {
  id: string;
  /** Pill center, px. */
  x: number;
  /** Pill top before any shift, px. */
  y: number;
  w: number;
  h: number;
};

export type SpaNameLabelShift = {
  id: string;
  /** Small vertical shift. Positive moves the pill down. Capped so a pile never becomes a column. */
  drop: number;
  /** Sideways shift. Positive moves the pill right. Kept near the head. */
  nudge: number;
  /** Still touches a neighbor after the sideways pass and the small vertical nudge. */
  crowded: boolean;
};

const SPA_LABEL_GAP = 4;
/** How far a pill may slide sideways and still read as that Bé Da's name. */
export const SPA_LABEL_MAX_NUDGE = 40;
/** A vertical nudge stays under one line. It never stacks a column of names. */
export const SPA_LABEL_MAX_DROP = 8;
/** A tapped name stays up, then fades. */
export const SPA_LABEL_REVEAL_MS = 2000;
export const SPA_LABEL_FADE_MS = 400;

function labelClearance(
  a: { x: number; y: number; w: number; h: number; drop: number; nudge: number },
  b: { x: number; y: number; w: number; h: number; drop: number; nudge: number },
): { x: number; y: number } {
  const aLeft = a.x + a.nudge - a.w / 2;
  const bLeft = b.x + b.nudge - b.w / 2;
  const aTop = a.y + a.drop;
  const bTop = b.y + b.drop;
  return {
    x: Math.max(aLeft, bLeft) - Math.min(aLeft + a.w, bLeft + b.w),
    y: Math.max(aTop, bTop) - Math.min(aTop + a.h, bTop + b.h),
  };
}

function nudgeRoom(nudge: number, dir: -1 | 1, cap: number): number {
  return dir < 0 ? cap + nudge : cap - nudge;
}

function labelsClear(clear: { x: number; y: number }, gap: number): boolean {
  return clear.x >= gap - 0.25 || clear.y >= gap - 0.25;
}

/**
 * Keep each name close above its own head. Sideways first: slide pills apart
 * up to `maxNudge`. A vertical nudge is only a few pixels, and only when that
 * finishes the gap. A tight pile that still touches is `crowded` — the room
 * then shows «★ Bạn» and, for a moment, the Bé Da that was tapped.
 */
export function placeSpaNameLabels(
  labels: readonly SpaNameLabel[],
  options?: { gap?: number; bounds?: { left: number; right: number }; maxNudge?: number; maxDrop?: number },
): SpaNameLabelShift[] {
  const gap = options?.gap ?? SPA_LABEL_GAP;
  const maxNudge = options?.maxNudge ?? SPA_LABEL_MAX_NUDGE;
  const maxDrop = options?.maxDrop ?? SPA_LABEL_MAX_DROP;
  const bounds = options?.bounds;
  const items = labels.map((label, index) => ({
    id: label.id,
    x: Number.isFinite(label.x) ? label.x : 0,
    y: Number.isFinite(label.y) ? label.y : 0,
    w: Number.isFinite(label.w) ? Math.max(0, label.w) : 0,
    h: Number.isFinite(label.h) ? Math.max(0, label.h) : 0,
    drop: 0,
    nudge: 0,
    index,
  }));

  const separateX = () => {
    let moved = false;
    const order = [...items].sort((a, b) => a.x + a.nudge - (b.x + b.nudge) || a.index - b.index);
    for (let i = 0; i < order.length; i += 1) {
      for (let j = i + 1; j < order.length; j += 1) {
        const a = order[i]!;
        const b = order[j]!;
        if (a.w <= 0 || a.h <= 0 || b.w <= 0 || b.h <= 0) continue;
        const clear = labelClearance(a, b);
        if (labelsClear(clear, gap)) continue;
        const need = gap - clear.x;
        const left = a.x + a.nudge <= b.x + b.nudge ? a : b;
        const right = left === a ? b : a;
        let takeL = Math.min(need / 2, Math.max(0, nudgeRoom(left.nudge, -1, maxNudge)));
        const takeR = Math.min(Math.max(0, need - takeL), Math.max(0, nudgeRoom(right.nudge, 1, maxNudge)));
        takeL = Math.min(Math.max(0, need - takeR), Math.max(0, nudgeRoom(left.nudge, -1, maxNudge)));
        if (takeL + takeR < 0.001) continue;
        left.nudge -= takeL;
        right.nudge += takeR;
        moved = true;
      }
    }
    return moved;
  };
  for (let pass = 0; pass < 24 && separateX(); pass += 1) {
    /* sideways until the caps hold */
  }

  for (let pass = 0; pass < 8; pass += 1) {
    let moved = false;
    for (let i = 0; i < items.length; i += 1) {
      for (let j = i + 1; j < items.length; j += 1) {
        const a = items[i]!;
        const b = items[j]!;
        if (a.w <= 0 || a.h <= 0 || b.w <= 0 || b.h <= 0) continue;
        const clear = labelClearance(a, b);
        if (labelsClear(clear, gap)) continue;
        const need = gap - clear.y;
        if (need > maxDrop * 2) continue;
        const lower = a.y + a.drop >= b.y + b.drop ? a : b;
        const upper = lower === a ? b : a;
        const downRoom = Math.max(0, maxDrop - lower.drop);
        const upRoom = Math.max(0, maxDrop + upper.drop);
        let down = Math.min(need / 2, downRoom);
        const up = Math.min(Math.max(0, need - down), upRoom);
        down = Math.min(Math.max(0, need - up), downRoom);
        if (down + up + 0.01 < need) continue;
        lower.drop += down;
        upper.drop -= up;
        moved = true;
      }
    }
    if (!moved) break;
  }

  if (bounds && bounds.right > bounds.left) {
    const span = bounds.right - bounds.left;
    for (const label of items) {
      if (label.w <= 0 || label.w >= span) continue;
      const left = label.x + label.nudge - label.w / 2;
      const right = left + label.w;
      if (left < bounds.left) label.nudge += bounds.left - left;
      else if (right > bounds.right) label.nudge -= right - bounds.right;
    }
  }

  const crowded = new Set<string>();
  for (let i = 0; i < items.length; i += 1) {
    for (let j = i + 1; j < items.length; j += 1) {
      const a = items[i]!;
      const b = items[j]!;
      if (a.w <= 0 || a.h <= 0 || b.w <= 0 || b.h <= 0) continue;
      const clear = labelClearance(a, b);
      if (labelsClear(clear, gap)) continue;
      crowded.add(a.id);
      crowded.add(b.id);
    }
  }
  const byId = new Map(
    items.map((label) => [
      label.id,
      { id: label.id, drop: label.drop, nudge: label.nudge, crowded: crowded.has(label.id) },
    ]),
  );
  return labels.map((label) => byId.get(label.id) ?? { id: label.id, drop: 0, nudge: 0, crowded: false });
}

/** While a pile is crowded, only «★ Bạn» and the tapped name stay up. */
export function shownNameLabelIds(
  places: readonly { id: string; crowded: boolean }[],
  selfId: string,
  revealedId: string | null,
): string[] {
  if (!places.some((place) => place.crowded)) return places.map((place) => place.id);
  return places.map((place) => place.id).filter((id) => id === selfId || (revealedId != null && id === revealedId));
}

/** Real people, skipping you and anyone you hid. A guest with x/y stands there. */
export function seatGuests(
  people: readonly WirePerson[],
  selfId: string | null,
  hidden: ReadonlySet<string>,
  poses: Readonly<Record<string, GamePose | null | undefined>> = {},
): SpaGuest[] {
  const others = people.filter((person) => person.id !== selfId && !hidden.has(person.id));
  others.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const spots = spreadSpaFeet(
    people.filter((person) => person.placed !== false).map((person) => ({ id: person.id, x: person.x, y: person.y })),
    { selfId },
  );
  const taken = [...spots.values()];
  const crowded = (seat: SpaSeat) =>
    taken.some((spot) => Math.abs(spot.x - seat.x / 100) < SPA_SEAT_CLEAR_X && Math.abs(spot.y - seat.y / 100) < 0.08);
  // Seats someone is standing beside fill last, so a full room still shows everyone.
  const free = [...SPA_SEATS.filter((seat) => !crowded(seat)), ...SPA_SEATS.filter(crowded)];
  const guests: SpaGuest[] = [];
  let seatIndex = 0;
  for (const person of others) {
    const look = lobbyLook(person.outfit, person.hair, person.accessory);
    const standing = person.placed !== false;
    const seat = standing ? null : free[seatIndex] ?? null;
    if (!standing) seatIndex += 1;
    if (!standing && !seat) continue;
    guests.push({
      id: person.id,
      nickname: person.nickname,
      seat: seat?.id ?? null,
      x: standing ? spots.get(person.id)?.x ?? person.x : null,
      y: standing ? spots.get(person.id)?.y ?? person.y : null,
      facing: person.facing,
      outfit: look.outfit,
      hair: look.hair,
      clip: look.clip,
      ...(person.gender === "male" ? { gender: "male" as const } : {}),
      pose: poses[person.id] ?? lobbyPose(person.action),
      sample: false,
      careStreak: person.careStreak,
      ...(bubbleColour(person.bubble) ? { bubble: person.bubble } : {}),
      ...(person.isBot ? { isBot: true as const, persona: person.persona } : {}),
    });
  }
  return guests;
}

export function spaHeadCount(input: {
  live: boolean;
  notice: SpaNotice;
  serverCount: number;
  visibleGuests: number;
  /** Member count from GET or POST join, before the socket hello. */
  previewCount?: number | null;
  /** API member_count. Wins over the live presence count. */
  memberCount?: number | null;
}): number {
  if (input.memberCount != null && Number.isFinite(input.memberCount)) {
    return Math.min(SPA_ROOM_CAP, Math.max(0, Math.round(input.memberCount)));
  }
  if (input.notice === "full") return SPA_ROOM_CAP;
  if (input.live) return Math.min(SPA_ROOM_CAP, Math.max(0, Math.round(input.serverCount)));
  if (input.previewCount != null && input.notice == null) {
    return Math.min(SPA_ROOM_CAP, Math.max(0, Math.round(input.previewCount)));
  }
  if (input.notice != null) return 1;
  return Math.min(SPA_ROOM_CAP, input.visibleGuests + 1);
}

/**
 * Live presence shown beside the member total.
 * Hidden at 0. Still shown when it matches the member total.
 */
export function spaRoomOnlineCount(online: number | null | undefined): number | null {
  if (online == null || !Number.isFinite(online)) return null;
  const count = Math.round(online);
  if (count <= 0) return null;
  return Math.min(SPA_ROOM_CAP, count);
}

/**
 * Map a room HTTP status or a socket error code onto a short notice.
 * `not_available` stays null so the sample spa can remain.
 * 409 is `room_full`, `too_many_rooms`, `already_in_room`, or `room_ended` by code.
 * A socket error uses the same code with no HTTP status.
 * 404 is a missing room. 429 is `rate_limited`.
 */
export function isAlreadyInRoomCode(code: string | null | undefined): boolean {
  return code === "already_in_room" || code === "already_in_a_room";
}

export function spaRoomProblem(status: number | null, code: string | null): Exclude<SpaNotice, null> | null {
  const name = code ?? "";
  if (name === "room_full" || name === "full") return "full";
  if (name === "too_many_rooms") return "too-many";
  if (isAlreadyInRoomCode(name)) return "already-in";
  if (name === "room_ended" || name === "ended") return "ended";
  if (name === "rate_limited") return "rate";
  if (name === "room_not_found" || name === "not_found" || name === "unknown_room") return "missing";
  if (name === "bad_code") return "bad-code";
  if (name === "not_a_member" || name === "not_joined") return "member";
  if (name === "nickname_rejected") return "name";
  if (name === "not_available") return null;
  if (status === 404) return "missing";
  if (status === 400) return "bad-code";
  if (status === 429) return "rate";
  if (status === 409) return "too-many";
  if (status != null && status >= 500) return "offline";
  if (status == null && (name === "" || name === "bad_message" || name === "unavailable")) return "offline";
  return null;
}

/** One REST join, then one more socket join. A second `not_a_member` stops. */
export function shouldRetryRoomJoin(code: string, alreadyRetried: boolean): boolean {
  if (alreadyRetried) return false;
  return code === "not_a_member" || code === "not_joined";
}

export function encodeRoomFrame(frame: RoomClientFrame): string {
  const base: Record<string, unknown> = { v: 1, channel: "room", op: frame.op };
  switch (frame.op) {
    case "join":
      base.code = frame.code;
      base.nickname = frame.nickname;
      base.outfit = frame.outfit;
      base.hair = frame.hair;
      base.accessory = frame.accessory;
      base.facing = frame.facing;
      base.action = frame.action;
      if (frame.gender === "male") base.gender = "male";
      break;
    case "wave":
    case "heart":
    case "cheer":
    case "poke":
      if (frame.target && isSessionId(frame.target)) base.target = frame.target;
      break;
    case "compliment":
      if (isSessionId(frame.target)) base.target = frame.target;
      break;
    case "hide":
      base.hide = frame.hide.filter(isSessionId).slice(0, 64);
      break;
    case "move-to":
      base.x = lobbyCoord(frame.x);
      base.y = lobbyCoord(frame.y);
      if (frame.facing) base.facing = frame.facing;
      if (frame.action) base.action = frame.action;
      break;
    case "leave":
      break;
    default:
      break;
  }
  return JSON.stringify(base);
}

export function roomFrameKeys(raw: string): string[] {
  const json = JSON.parse(raw) as Record<string, unknown>;
  return Object.keys(json);
}

export function roomFrameAllowed(raw: string): boolean {
  return roomFrameKeys(raw).every((key) => WIRE_KEYS.has(key));
}

function num(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

/** Prefer wire `nickname`; optional `display_name` / `username` for a backend follow-up. */
export function wirePersonLabel(
  person: Pick<WirePerson, "nickname"> & RegistrationNameSource,
): string {
  const nick = person.nickname.trim();
  if (nick.length > 0) return nick;
  return registrationNickname(person) ?? "";
}

function readPerson(value: unknown): WirePerson | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Record<string, unknown>;
  if (typeof row.id !== "string" || !isSessionId(row.id)) return null;
  const nickRaw =
    typeof row.nickname === "string"
      ? row.nickname
      : typeof row.display_name === "string"
        ? row.display_name
        : typeof row.username === "string"
          ? row.username
          : null;
  if (nickRaw == null || nickRaw.length < 1 || nickRaw.length > 24) return null;
  const nickname = nickRaw;
  const x = num(row.x);
  const y = num(row.y);
  const placed = x != null && y != null;
  const person: WirePerson = {
    id: row.id,
    nickname,
    outfit: typeof row.outfit === "string" ? row.outfit : "",
    hair: typeof row.hair === "string" ? row.hair : "",
    accessory: typeof row.accessory === "string" ? row.accessory : "",
    ...(row.gender === "male" ? { gender: "male" as const } : {}),
    x: placed ? lobbyCoord(x) : 0,
    y: placed ? lobbyCoord(y) : 0,
    facing: row.facing === "left" ? "left" : "right",
    action: typeof row.action === "string" ? row.action : "idle",
    placed,
    ...(typeof row.bubble === "string" && bubbleColour(row.bubble) ? { bubble: row.bubble } : {}),
    ...readCompanion(row),
  };
  const careStreak = readCareStreak(row.care_streak);
  if (careStreak != null) person.careStreak = careStreak;
  return person;
}

function readCareStreak(value: unknown): number | undefined {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) return undefined;
  return Math.min(9999, Math.floor(value));
}

function readPeople(value: unknown): WirePerson[] {
  if (!Array.isArray(value)) return [];
  return value.map(readPerson).filter((person): person is WirePerson => person != null);
}

function readTreeEvent(value: unknown): RoomEvent["tree"] | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Record<string, unknown>;
  const stage = num(row.stage);
  if (stage == null || stage < 1 || stage > 7) return null;
  const progress = num(row.progress);
  const name = typeof row.name === "string" ? row.name.trim().slice(0, 40) : "";
  return {
    name,
    waters: Math.max(0, Math.trunc(num(row.waters) ?? 0)),
    required: Math.max(0, Math.trunc(num(row.required) ?? 0)),
    progress: progress == null ? 0 : Math.max(0, progress),
    stage: Math.trunc(stage),
    treeType: typeof row.tree_type === "string" && row.tree_type.trim() ? row.tree_type.trim().slice(0, 64) : "leaf",
  };
}

function readEvents(value: unknown): RoomEvent[] {
  if (!Array.isArray(value)) return [];
  const out: RoomEvent[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    const op = row.op;
    if (op === "tree_watered" || op === "tree_level_up") {
      const tree = readTreeEvent(row.tree);
      if (!tree) continue;
      out.push({ op, tree });
      continue;
    }
    if (
      op !== "join" &&
      op !== "leave" &&
      op !== "wave" &&
      op !== "heart" &&
      op !== "compliment" &&
      op !== "cheer" &&
      op !== "poke" &&
      op !== "nudge"
    ) {
      continue;
    }
    // A nudge carries a server sentence; a companion's gesture carries its speech bubble.
    const message =
      op === "nudge"
        ? typeof row.message === "string"
          ? row.message.trim().slice(0, 240)
          : ""
        : readSpeech(row.message);
    out.push({
      op,
      id: typeof row.id === "string" ? row.id : undefined,
      from: typeof row.from === "string" ? row.from : undefined,
      target: typeof row.target === "string" ? row.target : undefined,
      ...(message ? { message } : {}),
      ...(op === "nudge" && "variant" in row ? { variant: row.variant } : {}),
      ...(op === "nudge" && "type" in row ? { type: row.type } : {}),
      ...(op === "nudge" && "nudge_type" in row ? { nudgeType: row.nudge_type } : {}),
    });
  }
  return out;
}

export function parseRoomMessage(raw: string): RoomServerMessage {
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return { op: "ignore" };
  }
  if (!json || typeof json !== "object") return { op: "ignore" };
  const row = json as Record<string, unknown>;
  if (typeof row.channel === "string" && row.channel !== "room") return { op: "ignore" };
  if (isCaroOp(row.op)) {
    const event = readCaroEvent(row);
    return event ? { op: "caro", event } : { op: "ignore" };
  }
  const code = typeof row.code === "string" ? normalizeRoomCode(row.code) ?? "" : "";
  switch (row.op) {
    case "hello":
      return {
        op: "hello",
        sessionId: typeof row.session_id === "string" ? row.session_id : "",
        code,
        count: num(row.count) ?? 0,
        cap: num(row.cap) ?? SPA_ROOM_CAP,
        people: readPeople(row.people),
      };
    case "room":
    case "get":
      return {
        op: "room",
        code,
        count: num(row.count) ?? readPeople(row.people).filter((person) => !person.isBot).length,
        cap: num(row.cap) ?? SPA_ROOM_CAP,
        people: readPeople(row.people),
      };
    case "tick":
      return {
        op: "tick",
        count: num(row.count) ?? 0,
        cap: num(row.cap) ?? SPA_ROOM_CAP,
        upserts: readPeople(row.upserts),
        left: Array.isArray(row.left) ? row.left.filter((id): id is string => typeof id === "string") : [],
        events: readEvents(row.events),
      };
    case "error":
      return { op: "error", code: typeof row.code === "string" ? row.code : "bad_message" };
    case "bye":
      return { op: "bye" };
    case "replaced":
      return { op: "replaced" };
    default:
      return { op: "ignore" };
  }
}

export function applyRoomMessage(state: RoomSnapshot, message: RoomServerMessage): RoomSnapshot {
  if (message.op === "hello") {
    return {
      sessionId: message.sessionId || state.sessionId,
      code: message.code || state.code,
      count: message.count,
      cap: message.cap || SPA_ROOM_CAP,
      people: message.people,
    };
  }
  if (message.op === "room") {
    return {
      ...state,
      code: message.code || state.code,
      count: message.count,
      cap: message.cap || SPA_ROOM_CAP,
      people: message.people,
    };
  }
  if (message.op === "tick") {
    const byId = new Map(state.people.map((person) => [person.id, person]));
    for (const id of message.left) byId.delete(id);
    for (const person of message.upserts) {
      const prev = byId.get(person.id);
      const kept = person.careStreak == null && prev?.careStreak != null ? prev.careStreak : person.careStreak;
      const next = { ...person, ...(kept != null ? { careStreak: kept } : {}) };
      if (person.placed === false && prev?.placed) {
        byId.set(person.id, { ...next, x: prev.x, y: prev.y, facing: prev.facing, placed: true });
      } else {
        byId.set(person.id, next);
      }
    }
    const people = [...byId.values()];
    return {
      ...state,
      count: message.count || people.filter((person) => !person.isBot).length,
      cap: message.cap || state.cap,
      people,
    };
  }
  if (message.op === "bye" || message.op === "replaced") {
    return { ...state, sessionId: null, people: [], count: 0 };
  }
  return state;
}

export function isRoomMissing(code: string): boolean {
  return code === "bad_code" || code === "room_not_found" || code === "not_found" || code === "unknown_room";
}

export function isRoomFull(code: string): boolean {
  return code === "room_full" || code === "full";
}
