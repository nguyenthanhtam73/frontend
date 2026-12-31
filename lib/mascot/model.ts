/**
 * Bé Da — pure view model. SVG layers stay in the client components;
 * this file only decides which layer ids to draw.
 *
 * Missed-day moods (unknown ids fall back to `normal`):
 *   1 normal · 2 sleepy · 3 sad_pillow · 4–5 pouty_arms_crossed
 *   6–7 back_turned (drawn front-facing, pouty arms) · 8–9 note_on_mirror · 10–11 pot_on_head_corner
 *   12 suitcase_leaving · 13 waiting_door_sign
 *   14+ waiting_door_sign (abandoned sign, gentle sleepy face, no flies, capped messy)
 *
 * The frontend picks the mood and overlay from `missed_days`. The `mood` and
 * `messy_level` the API sends for a missed day do not change what is drawn.
 *
 * Disheveled overlay is independent of the mood layer (shop hair stays put):
 *   L1 day 4 frizz · L2 day 8 + dark circles · L3 day 10 nest + twig + haggard
 *   L4 day 14 hair up + panda eyes + tears
 *   It never steps back as days pass. hug_return clears it.
 */

import { DEFAULT_ACCESSORY_IDS, DEFAULT_MASCOT_IDS } from "@/lib/mascot/catalog";
import {
  accessoryUnlocked,
  clampGlowLevel,
  isShopSource,
  parseGlowPoints,
  parseGlowProgress,
  parseLevelUp,
} from "@/lib/mascot/glow";

export const SKIN_CONCERNS = ["acne", "oily", "dark_spot", "dry", "red"] as const;
export type SkinConcern = (typeof SKIN_CONCERNS)[number];
export type SkinLevel = "light" | "medium" | "heavy";
export type DisheveledLevel = 0 | 1 | 2 | 3 | 4;

export type SkinMark = {
  concern: SkinConcern;
  level: SkinLevel;
};

/** Equipped shop item. `expiresAt` null means it does not expire. `source` is set when the API sent one. */
export type WornItem = {
  id: string;
  expiresAt: string | null;
  source?: string;
};

export type MascotLoadout = {
  body: WornItem;
  hair: WornItem;
  /** Null uses the mood's eyes / brows / mouth / cheeks. A photo face id swaps those four layers. */
  face: WornItem | null;
  outfit: WornItem;
  /**
   * Worn together. The API may only send one `accessory` string;
   * the pink headband stays on unless that string is the headband itself
   * or `accessories` lists the slots explicitly.
   */
  accessories: WornItem[];
  roomItems: WornItem[];
  /** Split clothes from a tree gift box. A top or bottom replaces `outfit`. */
  top?: string;
  bottom?: string;
  hairAcc?: string;
  hat?: string;
  earring?: string;
  glasses?: string;
  cheek?: string;
  bracelet?: string;
  bag?: string;
  /** Shop slots. Empty means nothing is worn there. */
  shoes?: string;
  held?: string;
  necklace?: string;
  scarf?: string;
  gloves?: string;
  nameFrame?: string;
  sticker?: string;
  bubble?: string;
  fx?: string;
};

export const EXPIRY_FADE_MS = 24 * 60 * 60 * 1000;

export type ItemLook = "full" | "fading" | "hidden";

export function permanentItem(id: string): WornItem {
  return { id, expiresAt: null };
}

/** Last 24h fades; after `expires_at` the item is gone. */
export function itemLook(expiresAt: string | null, now = Date.now()): ItemLook {
  if (!expiresAt) return "full";
  const at = Date.parse(expiresAt);
  if (!Number.isFinite(at)) return "full";
  if (now >= at) return "hidden";
  if (at - now <= EXPIRY_FADE_MS) return "fading";
  return "full";
}

export function itemOpacity(look: ItemLook): number {
  return look === "fading" ? 0.5 : 1;
}

export type RoutineToday = {
  amDone: number;
  amTotal: number;
  pmDone: number;
  pmTotal: number;
};

export type BeDaGender = "female" | "male";

export type MascotSnapshot = {
  loadout: MascotLoadout;
  /** Null when the payload did not say. Female is the drawn art. */
  gender: BeDaGender | null;
  /** Null when the server has no intro field yet. False means the page is still due. */
  introSeen: boolean | null;
  mood: string;
  skinMarks: SkinMark[];
  skinMarksPrev: SkinMark[];
  lineVi: string;
  lineEn: string;
  lastCheckinAt: string | null;
  /** Null when the payload did not say — do not invent a scolding. */
  missedDays: number | null;
  routineToday: RoutineToday;
  lastStepDone: string | null;
  isDefault: boolean;
  /** 1 when the payload omits `glow_level`. */
  glowLevel: number;
  /** Not drawn. The bar uses `glow_progress` so point totals stay off the screen. */
  glowPoints: number | null;
  /** Null at the last level. Not drawn. */
  nextLevelPoints: number | null;
  /** 0–1 fill from `glow_progress`. Null hides the bar. 1 at the last level. */
  glowProgress: number | null;
  nearLevelUp: boolean;
  levelUp: boolean;
  /** Item ids whose grant source is `shop`. */
  shopItemIds: string[];
  /** Owned closet rows from GET /me/mascot `owned_items`. */
  ownedItems: OwnedMascotItem[];
};

export type OwnedMascotItem = {
  id: string;
  name: string;
  layer: string;
  previewOnly: boolean;
  /** Grant source from `owned_items`, such as `shop`. */
  source?: string;
};

export { poseForStep, isSessionComplete, streakDotBonus, POSE_HOLD_MS, STEP_POSES } from "@/lib/mascot/pose";
export type { StepPose } from "@/lib/mascot/pose";

export const DEFAULT_LOADOUT: MascotLoadout = {
  body: permanentItem(DEFAULT_MASCOT_IDS.body),
  hair: permanentItem(DEFAULT_MASCOT_IDS.hair),
  face: null,
  outfit: permanentItem(DEFAULT_MASCOT_IDS.outfit),
  accessories: DEFAULT_ACCESSORY_IDS.map((id) => permanentItem(id)),
  roomItems: [
    permanentItem("room_moon"),
    permanentItem("room_plant"),
    permanentItem("room_pillow"),
  ],
};

const EMPTY_ROUTINE: RoutineToday = { amDone: 0, amTotal: 0, pmDone: 0, pmTotal: 0 };

/** Catalog moods. Anything else resolves to `normal`. */
const MOOD_LAYER: Record<string, string> = {
  normal: "normal",
  happy: "happy",
  sparkle: "sparkle",
  sleepy: "sleepy",
  sad: "sad_pillow",
  sad_pillow: "sad_pillow",
  grumpy: "pouty_arms_crossed",
  pouty_arms_crossed: "pouty_arms_crossed",
  back_turned: "back_turned",
  note_on_mirror: "note_on_mirror",
  pot_on_head_corner: "pot_on_head_corner",
  suitcase_leaving: "suitcase_leaving",
  waiting_door_sign: "waiting_door_sign",
  hug_return: "hug_return",
  acne: "acne",
  oily: "oily",
  dry: "dry",
  red: "red",
  dark_spot: "dark_spot",
  worried: "acne",
};

const LINE_KEYS = new Set<string>([
  "happy",
  "sparkle",
  "sleepy",
  "acne",
  "oily",
  "dry",
  "red",
  "dark_spot",
  "normal",
  "reminder",
  "sad_pillow",
  "pouty_arms_crossed",
  "back_turned",
  "note_on_mirror",
  "pot_on_head_corner",
  "suitcase_leaving",
  "waiting_door_sign",
  "waiting_door_abandoned",
  "hug_return",
]);

export type LineKey =
  | "happy"
  | "sparkle"
  | "sleepy"
  | "acne"
  | "oily"
  | "dry"
  | "red"
  | "dark_spot"
  | "normal"
  | "reminder"
  | "sad_pillow"
  | "pouty_arms_crossed"
  | "back_turned"
  | "note_on_mirror"
  | "pot_on_head_corner"
  | "suitcase_leaving"
  | "waiting_door_sign"
  | "waiting_door_abandoned"
  | "hug_return";

export type BeDaView = {
  mood: string;
  lineKey: LineKey;
  useServerLine: boolean;
  serverLine: string;
  loadout: MascotLoadout;
  marks: SkinMark[];
  improved: SkinConcern[];
  disheveled: DisheveledLevel;
  flies: boolean;
  sign: "comeBack" | "abandoned";
  missedDays: number;
  bars: ConcernBar[];
  glowLevel: number;
  glowProgress: number | null;
  nearLevelUp: boolean;
  levelUp: boolean;
  shopItemIds: string[];
  /** Nữ and Nam both use drawn art. Nam swaps in the boy hair and pajamas. */
  gender: BeDaGender;
};

const LEVEL_RANK: Record<SkinLevel, number> = { light: 1, medium: 2, heavy: 3 };

const CONCERN_ALIAS: Record<string, SkinConcern> = {
  acne: "acne",
  pimple: "acne",
  pimples: "acne",
  bump: "acne",
  oily: "oily",
  oil: "oily",
  shine: "oily",
  dry: "dry",
  dryness: "dry",
  flake: "dry",
  flakes: "dry",
  red: "red",
  redness: "red",
  blush: "red",
  dark_spot: "dark_spot",
  darkspot: "dark_spot",
  "dark-spot": "dark_spot",
  spot: "dark_spot",
  spots: "dark_spot",
  pigmentation: "dark_spot",
  pih: "dark_spot",
};

export function moodLayer(mood: string | null | undefined): string {
  const key = (mood ?? "").trim().toLowerCase().replace(/[\s-]+/g, "_");
  return MOOD_LAYER[key] ?? "normal";
}

/** How missed-day moods are drawn. `back_turned` always faces the user. */
export function displayMoodLayer(mood: string | null | undefined): string {
  const layer = moodLayer(mood);
  return layer === "back_turned" ? "pouty_arms_crossed" : layer;
}

/** Cached API speech we never show — fall back to the client line for the on-screen mood. */
export function isUntrustedMascotServerLine(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed) return false;
  if (/quay mặt vào tường/i.test(trimmed) || /turned to the wall/i.test(trimmed)) return true;
  if (/giận/i.test(trimmed) || /bỏ rơi/i.test(trimmed)) return true;
  if (/\bmad\b/i.test(trimmed) || /\babandoned\b/i.test(trimmed)) return true;
  return false;
}

/** @alias isUntrustedMascotServerLine */
export function isWallMascotLine(text: string): boolean {
  return isUntrustedMascotServerLine(text);
}

export function mascotBubbleLine(
  view: Pick<BeDaView, "mood" | "lineKey" | "useServerLine" | "serverLine">,
  translate: (key: LineKey) => string,
): string {
  if (moodLayer(view.mood) === "back_turned") return translate("back_turned");
  if (view.useServerLine && view.serverLine) {
    if (isUntrustedMascotServerLine(view.serverLine)) return translate(view.lineKey);
    return view.serverLine;
  }
  return translate(view.lineKey);
}

export function missedDayMood(days: number): string {
  if (days <= 1) return "normal";
  if (days === 2) return "sleepy";
  if (days === 3) return "sad_pillow";
  if (days <= 5) return "pouty_arms_crossed";
  if (days <= 7) return "back_turned";
  if (days <= 9) return "note_on_mirror";
  if (days <= 11) return "pot_on_head_corner";
  if (days === 12) return "suitcase_leaving";
  return "waiting_door_sign";
}

/** From this missed day the door sign says abandoned and the gentle hug pose is used. */
const ABANDONED_DAY = 14;

export function isAbandonedDoor(missedDays: number, mood: string): boolean {
  return moodLayer(mood) === "waiting_door_sign" && missedDays >= ABANDONED_DAY;
}

function isAbandoned(missedDays: number, mood: string): boolean {
  return isAbandonedDoor(missedDays, mood);
}

/** Face folder for stacked SVG parts — abandoned door uses a soft sleepy face, not crying tears. */
export function faceExpressionForStack(
  view: Pick<BeDaView, "mood" | "sign">,
  displayMood: string,
): string {
  if (moodLayer(view.mood) === "waiting_door_sign" && view.sign === "abandoned") return "sleepy";
  return displayMood;
}

export function disheveledLevel(missedDays: number, mood: string): DisheveledLevel {
  if (moodLayer(mood) === "hug_return") return 0;
  if (isAbandoned(missedDays, mood)) return 2;
  if (missedDays >= 10) return 3;
  if (missedDays >= 8) return 2;
  if (missedDays >= 4) return 1;
  return 0;
}

/** Flies are off for every missed-day stage (product lead, day 14+). */
export function showFlies(_missedDays: number, _mood: string): boolean {
  return false;
}

export function markOpacity(level: SkinLevel): number {
  if (level === "light") return 1;
  if (level === "medium") return 1;
  return 1;
}

export function markCount(level: SkinLevel): number {
  if (level === "light") return 2;
  if (level === "medium") return 4;
  return 7;
}

export function improvedConcerns(current: SkinMark[], prev: SkinMark[]): SkinConcern[] {
  const out: SkinConcern[] = [];
  for (const was of prev) {
    const now = current.find((mark) => mark.concern === was.concern);
    if (!now || LEVEL_RANK[now.level] < LEVEL_RANK[was.level]) out.push(was.concern);
  }
  return out;
}

export type ConcernBar = {
  concern: SkinConcern;
  level: SkinLevel | null;
  improved: boolean;
};

export function concernBars(current: SkinMark[], prev: SkinMark[]): ConcernBar[] {
  return SKIN_CONCERNS.filter(
    (concern) =>
      current.some((mark) => mark.concern === concern) ||
      prev.some((mark) => mark.concern === concern),
  ).map((concern) => {
    const now = current.find((mark) => mark.concern === concern);
    const was = prev.find((mark) => mark.concern === concern);
    const improved = !!was && (!now || LEVEL_RANK[now.level] < LEVEL_RANK[was.level]);
    return { concern, level: now?.level ?? null, improved };
  });
}

export function defaultSnapshot(): MascotSnapshot {
  return {
    loadout: cloneLoadout(DEFAULT_LOADOUT),
    mood: "happy",
    skinMarks: [],
    skinMarksPrev: [],
    lineVi: "",
    lineEn: "",
    lastCheckinAt: null,
    missedDays: null,
    routineToday: { ...EMPTY_ROUTINE },
    lastStepDone: null,
    isDefault: true,
    glowLevel: 1,
    glowPoints: null,
    nextLevelPoints: null,
    glowProgress: null,
    nearLevelUp: false,
    levelUp: false,
    shopItemIds: [],
    ownedItems: [],
    gender: null,
    introSeen: null,
  };
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function asString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function asInt(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return Math.max(0, Math.floor(value));
  if (typeof value === "string" && value.trim() && Number.isFinite(Number(value))) {
    return Math.max(0, Math.floor(Number(value)));
  }
  return null;
}

function normalizeConcern(value: unknown): SkinConcern | null {
  const key = asString(value).toLowerCase().replace(/[\s-]+/g, "_");
  return CONCERN_ALIAS[key] ?? null;
}

function normalizeLevel(value: unknown): SkinLevel | null {
  const key = asString(value).toLowerCase();
  if (key === "light" || key === "medium" || key === "heavy") return key;
  return null;
}

export function parseSkinMark(value: unknown): SkinMark | null {
  if (typeof value === "string") {
    const [rawConcern, rawLevel] = value.split(":");
    const concern = normalizeConcern(rawConcern);
    if (!concern) return null;
    return { concern, level: normalizeLevel(rawLevel) ?? "medium" };
  }
  const row = asRecord(value);
  if (!row) return null;
  const concern = normalizeConcern(row.concern ?? row.id ?? row.type ?? row.kind ?? row.mark);
  if (!concern) return null;
  return { concern, level: normalizeLevel(row.level ?? row.severity) ?? "medium" };
}

function parseMarks(value: unknown): SkinMark[] {
  if (!Array.isArray(value)) return [];
  const out: SkinMark[] = [];
  for (const item of value) {
    const mark = parseSkinMark(item);
    if (!mark) continue;
    const existing = out.findIndex((row) => row.concern === mark.concern);
    if (existing >= 0) out[existing] = mark;
    else out.push(mark);
  }
  return out;
}

function parseWorn(value: unknown, fallback: string | null): WornItem | null {
  if (typeof value === "string") {
    const id = value.trim();
    if (!id) return fallback ? permanentItem(fallback) : null;
    return permanentItem(id);
  }
  const row = asRecord(value);
  if (!row) return fallback ? permanentItem(fallback) : null;
  const id = asString(row.id ?? row.item_id);
  if (!id) return fallback ? permanentItem(fallback) : null;
  const raw = row.expires_at;
  const expiresAt = raw == null || raw === "" ? null : asString(raw) || null;
  const source = asString(row.source).toLowerCase();
  return source ? { id, expiresAt, source } : { id, expiresAt };
}

function dedupeWorn(items: WornItem[]): WornItem[] {
  const seen = new Set<string>();
  const out: WornItem[] = [];
  for (const item of items) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    out.push(item);
  }
  return out;
}

/**
 * The API accessory field is a single id. The default look still wears the
 * pink headband and the star clip together. An explicit `accessories` array
 * is used as-is so a later payload can name every slot.
 */
function parseAccessories(row: Record<string, unknown>): WornItem[] {
  const headband = permanentItem(DEFAULT_MASCOT_IDS.headband);
  const clip = permanentItem(DEFAULT_MASCOT_IDS.accessory);
  if (Array.isArray(row.accessories)) {
    return dedupeWorn(
      row.accessories
        .map((item) => parseWorn(item, null))
        .filter((item): item is WornItem => !!item),
    );
  }
  const raw = row.accessory;
  if (Array.isArray(raw)) {
    return dedupeWorn(
      raw.map((item) => parseWorn(item, null)).filter((item): item is WornItem => !!item),
    );
  }
  const single = parseWorn(raw, null);
  if (!single) return [headband, clip];
  if (single.id === headband.id) return [single];
  return [headband, single];
}

function cloneLoadout(loadout: MascotLoadout): MascotLoadout {
  return {
    ...loadout,
    accessories: loadout.accessories.map((item) => ({ ...item })),
    roomItems: loadout.roomItems.map((item) => ({ ...item })),
  };
}

function parseLoadout(value: unknown): MascotLoadout {
  const row = asRecord(value);
  if (!row) return cloneLoadout(DEFAULT_LOADOUT);
  const room = Array.isArray(row.room_items)
    ? row.room_items
        .map((item) => parseWorn(item, null))
        .filter((item): item is WornItem => !!item)
    : DEFAULT_LOADOUT.roomItems.map((item) => ({ ...item }));
  return {
    body: parseWorn(row.body, DEFAULT_LOADOUT.body.id)!,
    hair: parseWorn(row.hair, DEFAULT_LOADOUT.hair.id)!,
    face: parseWorn(row.face, null),
    outfit: parseWorn(row.outfit, DEFAULT_LOADOUT.outfit.id)!,
    accessories: parseAccessories(row),
    roomItems: room,
    top: asString(row.top),
    bottom: asString(row.bottom),
    hairAcc: asString(row.hair_acc),
    hat: asString(row.hat),
    earring: asString(row.earring),
    glasses: asString(row.glasses),
    cheek: asString(row.cheek),
    bracelet: asString(row.bracelet),
    bag: asString(row.bag),
    shoes: asString(row.shoes),
    held: asString(row.held),
    necklace: asString(row.necklace),
    scarf: asString(row.scarf),
    gloves: asString(row.gloves),
    nameFrame: asString(row.name_frame),
    sticker: asString(row.sticker),
    bubble: asString(row.bubble),
    fx: asString(row.fx),
  };
}

export function expiredItemKeys(loadout: MascotLoadout, now = Date.now()): string[] {
  const items = [
    loadout.body,
    loadout.hair,
    loadout.face,
    loadout.outfit,
    ...loadout.accessories,
    ...loadout.roomItems,
  ];
  return items
    .filter((item): item is WornItem => !!item && itemLook(item.expiresAt, now) === "hidden")
    .map((item) => `${item.id}@${item.expiresAt}`)
    .sort();
}

function parseRoutineToday(value: unknown): RoutineToday {
  const row = asRecord(value);
  if (!row) return { ...EMPTY_ROUTINE };
  return {
    amDone: asInt(row.am_done) ?? 0,
    amTotal: asInt(row.am_total) ?? 0,
    pmDone: asInt(row.pm_done) ?? 0,
    pmTotal: asInt(row.pm_total) ?? 0,
  };
}

/** Accept the GET /api/v1/me/mascot payload. Missing pieces fall back quietly. */
export function parseMascot(value: unknown): MascotSnapshot {
  const row = asRecord(value) ?? {};
  const missed = asInt(row.missed_days);
  const loadout = parseLoadout(row.loadout);
  return {
    loadout,
    mood: asString(row.mood) || "happy",
    skinMarks: parseMarks(row.skin_marks),
    skinMarksPrev: parseMarks(row.skin_marks_prev),
    lineVi: asString(row.line_vi),
    lineEn: asString(row.line_en),
    lastCheckinAt: asString(row.last_checkin_at) || null,
    missedDays: missed,
    routineToday: parseRoutineToday(row.routine_today),
    lastStepDone: asString(row.last_step_done) || null,
    isDefault: false,
    gender: parseGender(row.gender),
    introSeen: parseIntroSeen(row.intro_seen),
    ownedItems: readOwnedMascotItems(row),
    ...parseGlow(row, loadout),
  };
}

/** Closet rows on GET /api/v1/me/mascot `owned_items`. Preview-only pieces are owned but not wearable. */
export function readOwnedMascotItems(row: Record<string, unknown>): OwnedMascotItem[] {
  const list = row.owned_items;
  if (!Array.isArray(list)) return [];
  const out: OwnedMascotItem[] = [];
  const seen = new Set<string>();
  for (const item of list) {
    const rec = asRecord(item);
    if (!rec) continue;
    const id = asString(rec.item_key);
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const source = asString(rec.source).toLowerCase();
    out.push({
      id,
      name: asString(rec.name) || id,
      layer: asString(rec.layer),
      previewOnly: rec.preview_only === true,
      ...(source ? { source } : {}),
    });
  }
  return out;
}

function parseGender(value: unknown): BeDaGender | null {
  return value === "male" || value === "female" ? value : null;
}

function parseIntroSeen(value: unknown): boolean | null {
  return typeof value === "boolean" ? value : null;
}

const SHOP_LIST_KEYS = ["owned_items", "owned", "grants", "shop_items"] as const;

function parseGlow(row: Record<string, unknown>, loadout: MascotLoadout): Pick<
  MascotSnapshot,
  | "glowLevel"
  | "glowPoints"
  | "nextLevelPoints"
  | "glowProgress"
  | "nearLevelUp"
  | "levelUp"
  | "shopItemIds"
> {
  return {
    glowLevel: clampGlowLevel(row.glow_level),
    glowPoints: parseGlowPoints(row.glow_points),
    nextLevelPoints: parseGlowPoints(row.next_level_points),
    glowProgress: parseGlowProgress(row.glow_progress),
    nearLevelUp: parseLevelUp(row.near_level_up),
    levelUp: parseLevelUp(row.level_up),
    shopItemIds: shopItemIds(row, loadout),
  };
}

function shopItemIds(row: Record<string, unknown>, loadout: MascotLoadout): string[] {
  const ids = new Set<string>();
  const addGrant = (value: unknown, bareStringIsShop: boolean) => {
    if (typeof value === "string") {
      const id = value.trim();
      if (bareStringIsShop && id) ids.add(id);
      return;
    }
    const rec = asRecord(value);
    if (!rec) return;
    const id = asString(rec.item_key ?? rec.id ?? rec.item_id);
    if (id && isShopSource(asString(rec.source))) ids.add(id);
  };
  for (const key of SHOP_LIST_KEYS) {
    const list = row[key];
    if (!Array.isArray(list)) continue;
    for (const item of list) addGrant(item, key === "shop_items");
  }
  const worn = [
    loadout.body,
    loadout.hair,
    loadout.outfit,
    loadout.face,
    ...loadout.accessories,
    ...loadout.roomItems,
  ];
  for (const item of worn) {
    if (item && isShopSource(item.source)) ids.add(item.id);
  }
  // A bare id below the unlock is a shop grant: the glow API omits locked free pieces.
  // An object with source "free" stays locked. Payloads with no glow_level do not infer this.
  const glowExplicit = row.glow_level != null && row.glow_level !== "";
  if (glowExplicit) {
    const level = clampGlowLevel(row.glow_level);
    for (const item of explicitAccessoryValues(row.loadout)) {
      if (typeof item === "string") {
        const id = item.trim();
        if (id && !accessoryUnlocked(id, level, false)) ids.add(id);
        continue;
      }
      const rec = asRecord(item);
      if (!rec) continue;
      const id = asString(rec.id ?? rec.item_id);
      if (!id || asString(rec.source)) continue;
      if (!accessoryUnlocked(id, level, false)) ids.add(id);
    }
  }
  return [...ids];
}

function explicitAccessoryValues(loadoutValue: unknown): unknown[] {
  const row = asRecord(loadoutValue);
  if (!row) return [];
  if (Array.isArray(row.accessories)) return row.accessories;
  if (Array.isArray(row.accessory)) return row.accessory;
  if (row.accessory != null) return [row.accessory];
  return [];
}

export function daysBetween(fromISO: string, toISO: string): number | null {
  const from = fromISO.slice(0, 10);
  const to = toISO.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to)) return null;
  const ms = Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`);
  if (!Number.isFinite(ms)) return null;
  return Math.round(ms / 86_400_000);
}

/** Days skipped before today. Checked in yesterday → 0. Never checked in → null. */
export function missedDaysFromLast(lastISO: string, todayISO: string): number | null {
  const diff = daysBetween(lastISO, todayISO);
  if (diff == null) return null;
  if (diff <= 0) return 0;
  return diff - 1;
}

export function resolveMissedDays(
  snapshot: MascotSnapshot | null,
  streak: { days_since_last_check_in?: number | null; last_check_in_date?: string | null } | null,
  todayISO: string,
): number | null {
  if (snapshot && !snapshot.isDefault && snapshot.missedDays != null) return snapshot.missedDays;
  if (snapshot?.lastCheckinAt) {
    const fromCheckin = missedDaysFromLast(snapshot.lastCheckinAt, todayISO);
    if (fromCheckin != null) return fromCheckin;
  }
  if (streak?.last_check_in_date) {
    if (
      streak.days_since_last_check_in != null &&
      streak.last_check_in_date < todayISO
    ) {
      return Math.max(0, streak.days_since_last_check_in - 1);
    }
    return missedDaysFromLast(streak.last_check_in_date, todayISO);
  }
  return null;
}

function lineKeyFor(mood: string, missedDays: number, source: "checkin" | "missed" | "session"): LineKey {
  if (source === "session") return "happy";
  if (source === "missed" && mood === "normal") return "reminder";
  if (isAbandoned(missedDays, mood)) return "waiting_door_abandoned";
  if (LINE_KEYS.has(mood)) return mood as LineKey;
  return "normal";
}

export function resolveBeDaView(input: {
  snapshot: MascotSnapshot | null;
  missedDays: number | null;
  sessionHappy: boolean;
  locale: string;
}): BeDaView {
  const snap = input.snapshot ?? defaultSnapshot();
  const missed = input.missedDays ?? 0;
  let mood = moodLayer(snap.mood);
  let source: "checkin" | "missed" | "session" = "checkin";
  if (input.sessionHappy) {
    mood = "happy";
    source = "session";
  } else if (moodLayer(snap.mood) === "hug_return") {
    mood = "hug_return";
  } else if (input.missedDays != null && input.missedDays >= 1) {
    mood = missedDayMood(input.missedDays);
    source = "missed";
  }
  const server = input.locale.toLowerCase().startsWith("en") ? snap.lineEn : snap.lineVi;
  // The API's sad_pillow line still describes a pillow she no longer holds, so
  // the web speaks its own copy for that mood.
  const serverMatches =
    mood !== "sad_pillow" &&
    moodLayer(mood) !== "back_turned" &&
    (source === "checkin" || moodLayer(snap.mood) === mood);
  const serverTrim = server.trim();
  const useServerLine =
    serverMatches && serverTrim.length > 0 && !isUntrustedMascotServerLine(serverTrim);
  return {
    mood,
    lineKey: lineKeyFor(mood, missed, source),
    useServerLine,
    serverLine: server.trim(),
    loadout: snap.loadout,
    marks: snap.skinMarks,
    improved: improvedConcerns(snap.skinMarks, snap.skinMarksPrev),
    disheveled: disheveledLevel(missed, mood),
    flies: showFlies(missed, mood),
    sign: isAbandoned(missed, mood) ? "abandoned" : "comeBack",
    missedDays: missed,
    bars: concernBars(snap.skinMarks, snap.skinMarksPrev),
    glowLevel: snap.glowLevel,
    glowProgress: snap.glowProgress,
    nearLevelUp: snap.nearLevelUp,
    levelUp: snap.levelUp,
    shopItemIds: snap.shopItemIds,
    gender: snap.gender === "male" ? "male" : "female",
  };
}

/** One card per missed-day stage plus hug_return, for the review sheet. */
export const MOOD_SHEET: { id: string; missedDays: number; mood: string }[] = [
  { id: "normal", missedDays: 1, mood: "normal" },
  { id: "sleepy", missedDays: 2, mood: "sleepy" },
  { id: "sad_pillow", missedDays: 3, mood: "sad_pillow" },
  { id: "pouty_arms_crossed", missedDays: 4, mood: "pouty_arms_crossed" },
  { id: "back_turned", missedDays: 6, mood: "back_turned" },
  { id: "note_on_mirror", missedDays: 8, mood: "note_on_mirror" },
  { id: "pot_on_head_corner", missedDays: 10, mood: "pot_on_head_corner" },
  { id: "suitcase_leaving", missedDays: 12, mood: "suitcase_leaving" },
  { id: "waiting_door_sign", missedDays: 13, mood: "waiting_door_sign" },
  { id: "waiting_door_abandoned", missedDays: 14, mood: "waiting_door_sign" },
  { id: "hug_return", missedDays: 0, mood: "hug_return" },
];
