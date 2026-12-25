/**
 * Every piece in Tủ đồ, and what tapping it does to the preview.
 * The closet look (outfit, hair, clip) stays on this device. Everything else is
 * a slot on the server loadout, kept as a patch until the player presses the button.
 */

import { mascotAssetUrl } from "@/lib/mascot/asset-url";
import { giftIconSrc } from "@/lib/mascot/game/gift-wear";
import { isGameClip, isGameHair, isGameOutfit, type GameLook } from "@/lib/mascot/game/look";
import { loadoutBody, shopLoadoutBody } from "@/lib/mascot/game/loadout-body";
import { isTreeWearClip, TREE_CLOSET, treeClosetArt } from "@/lib/mascot/game/room-tree";
import { isShopArtId, shopOutfitSrc, shopWearId } from "@/lib/mascot/game/shop-wear";
import { grantedWardrobeItems, wardrobeThumbSrc } from "@/lib/mascot/game/wardrobe";
import { shopThumb, type ShopClosetItem } from "@/lib/mascot/game/xu-shop";
import { DEFAULT_MASCOT_IDS } from "@/lib/mascot/catalog";
import {
  permanentItem,
  type BeDaGender,
  type MascotLoadout,
  type OwnedMascotItem,
} from "@/lib/mascot/model";

export type ClosetTab = "mine" | "accessories" | "sets" | "seeds";

export const CLOSET_TABS: readonly ClosetTab[] = ["mine", "accessories", "sets", "seeds"];

export type GearField =
  | "top"
  | "bottom"
  | "hairAcc"
  | "hat"
  | "earring"
  | "glasses"
  | "cheek"
  | "bracelet"
  | "bag"
  | "shoes"
  | "held"
  | "necklace"
  | "scarf"
  | "gloves"
  | "nameFrame"
  | "sticker"
  | "bubble"
  | "fx";

/** "" empties a slot. A missing key leaves it as the server has it. */
export type GearPatch = Partial<Record<GearField, string>> & {
  /** A shop outfit id, or "" for the closet outfit. */
  outfit?: string;
  treeClip?: string;
  rooms?: readonly string[];
};

/** Square window into the 220×250 mascot canvas. */
export type CropBox = { x: number; y: number; size: number };

export type ClosetThumb =
  | { kind: "crop"; src: string; box: CropBox }
  | { kind: "icon"; src: string }
  | { kind: "bubble"; colourId: string };

export type ClosetSlot = "outfit" | "hair" | "clip" | "room" | "always" | GearField;

export type ClosetItem = {
  id: string;
  source: "game" | "tree" | "gift" | "shop" | "extra";
  slot: ClosetSlot;
  /** Server name. Closet drawings use `game.look.<id>` instead. */
  name: string;
  thumb: ClosetThumb;
  accessory: boolean;
  set: boolean;
  /** "preview" and "male-clip" cannot be worn. "decor" wears but is not drawn on Bé Da. */
  note: "preview" | "male-clip" | "decor" | null;
};

const OUTFIT_BOX: CropBox = { x: 62, y: 134, size: 96 };
const HAIR_BOX: CropBox = { x: 45, y: 40, size: 130 };
const CLIP_BOX: CropBox = { x: 46, y: 40, size: 48 };

const EXTRA_BOX: Record<string, CropBox> = {
  accessory_pink_headband: { x: 68, y: 36, size: 84 },
  accessory_star_clip: { x: 138, y: 49, size: 36 },
};

const GIFT_SLOTS: Record<string, GearField> = {
  top: "top",
  bottom: "bottom",
  hair_acc: "hairAcc",
  hat: "hat",
  earring: "earring",
  glasses: "glasses",
  cheek: "cheek",
  bracelet: "bracelet",
  bag: "bag",
};

const SHOP_SLOTS: Record<string, GearField | "outfit" | "room"> = {
  outfit: "outfit",
  room: "room",
  hat: "hat",
  shoes: "shoes",
  held: "held",
  glasses: "glasses",
  necklace: "necklace",
  scarf: "scarf",
  gloves: "gloves",
  name_frame: "nameFrame",
  sticker: "sticker",
  bubble: "bubble",
  fx: "fx",
  hair_acc: "hairAcc",
  earring: "earring",
  bracelet: "bracelet",
  bag: "bag",
};

const DECOR = new Set<ClosetSlot>(["room", "nameFrame", "sticker", "bubble"]);

const LEAF_CLIP = "tree_clip_la_xanh";
const LEAF_CLIP_IDS = new Set([LEAF_CLIP, "acc_kep_toc_la_xanh"]);

export function closetItems({
  gender,
  admin = false,
  owned = [],
  shop = [],
  extras = [],
}: {
  gender: BeDaGender;
  admin?: boolean;
  owned?: readonly OwnedMascotItem[];
  shop?: readonly ShopClosetItem[];
  /** Headband and star clip she is wearing without picking them. */
  extras?: readonly string[];
}): ClosetItem[] {
  const male = gender === "male";
  const out: ClosetItem[] = [];

  for (const item of grantedWardrobeItems(undefined, { admin })) {
    // Nam wears his own drawn hair, and closet clips are not drawn on him.
    if (male && item.slot !== "outfit") continue;
    out.push({
      id: item.id,
      source: "game",
      slot: item.slot,
      name: "",
      thumb: {
        kind: "crop",
        src: wardrobeThumbSrc(item, gender),
        box: item.slot === "outfit" ? OUTFIT_BOX : item.slot === "hair" ? HAIR_BOX : CLIP_BOX,
      },
      accessory: item.slot === "clip",
      set: false,
      note: null,
    });
  }

  for (const item of shop) {
    const slot = SHOP_SLOTS[item.layer];
    if (!slot) continue;
    const art = shopThumb(item.id, shopWearId(item.artId, gender));
    out.push({
      id: shopWearId(item.id, gender),
      source: "shop",
      slot,
      name: item.name,
      thumb: art.kind === "image" ? { kind: "icon", src: mascotAssetUrl(art.src) } : art,
      accessory: slot !== "outfit",
      set: item.kind === "set",
      note: DECOR.has(slot) ? "decor" : null,
    });
  }

  for (const item of owned) {
    if (item.id.startsWith("tree_")) {
      const row = TREE_CLOSET.find((known) => known.id === item.id);
      const name = row?.name ?? item.name;
      // The leaf clip also has a tree-box drawing, which is the one Nam can wear.
      if (male && item.id === LEAF_CLIP && !item.previewOnly) {
        out.push({
          id: item.id,
          source: "tree",
          slot: "hairAcc",
          name,
          thumb: { kind: "icon", src: mascotAssetUrl(giftIconSrc(item.id)) },
          accessory: true,
          set: false,
          note: null,
        });
        continue;
      }
      const wearable = !item.previewOnly && isTreeWearClip(item.id);
      out.push({
        id: item.id,
        source: "tree",
        slot: "clip",
        name,
        thumb: { kind: "icon", src: mascotAssetUrl(treeClosetArt(item.id)) },
        accessory: true,
        set: false,
        note: !wearable ? "preview" : male ? "male-clip" : null,
      });
      continue;
    }
    const slot = GIFT_SLOTS[item.layer];
    if (!slot || item.source === "shop" || isShopArtId(item.id)) continue;
    out.push({
      id: item.id,
      source: "gift",
      slot,
      name: item.name,
      thumb: { kind: "icon", src: mascotAssetUrl(giftIconSrc(item.id)) },
      accessory: slot !== "top" && slot !== "bottom",
      set: true,
      note: item.previewOnly ? "preview" : null,
    });
  }

  if (!male) {
    for (const id of extras) {
      const box = EXTRA_BOX[id];
      if (!box) continue;
      out.push({
        id,
        source: "extra",
        slot: "always",
        name: "",
        thumb: { kind: "crop", src: mascotAssetUrl(`/mascot/accessory/${id}.svg`), box },
        accessory: true,
        set: false,
        note: null,
      });
    }
  }
  return out;
}

export function closetTabItems(items: readonly ClosetItem[], tab: ClosetTab): ClosetItem[] {
  if (tab === "seeds") return [];
  if (tab === "accessories") return items.filter((item) => item.accessory);
  if (tab === "sets") return items.filter((item) => item.set);
  return items.filter((item) => item.source !== "extra");
}

/** A shop outfit or tree-box clothes cover the closet outfit. */
function coversOutfit(loadout: MascotLoadout): boolean {
  return !!(loadout.top || loadout.bottom || shopOutfitSrc(loadout.outfit.id));
}

function hasClip(loadout: MascotLoadout, id: string): boolean {
  return loadout.accessories.some((item) => item.id === id);
}

/** Is this piece on the figure drawn from `look` and `loadout`? */
export function closetWearing(item: ClosetItem, look: GameLook, loadout: MascotLoadout): boolean {
  if (item.note === "preview" || item.note === "male-clip") return false;
  if (item.slot === "always") return true;
  if (item.source === "game") {
    if (item.slot === "outfit") return look.outfit === item.id && !coversOutfit(loadout);
    if (item.slot === "hair") return look.hair === item.id;
    return look.clip === item.id;
  }
  if (item.slot === "outfit") return loadout.outfit.id === item.id && !loadout.top && !loadout.bottom;
  if (item.slot === "room") return loadout.roomItems.some((room) => room.id === item.id);
  if (item.slot === "clip") {
    return (
      look.clip === item.id ||
      hasClip(loadout, item.id) ||
      (item.id === LEAF_CLIP && LEAF_CLIP_IDS.has(loadout.hairAcc ?? ""))
    );
  }
  if (item.slot === "hair") return false;
  const worn = loadout[item.slot] ?? "";
  return item.id === LEAF_CLIP ? LEAF_CLIP_IDS.has(worn) : worn === item.id;
}

/** Tap on a card. Returns the next preview without saving anything. */
export function closetTry(
  item: ClosetItem,
  look: GameLook,
  patch: GearPatch,
  base: MascotLoadout,
): { look: GameLook; patch: GearPatch } {
  if (item.note === "preview" || item.note === "male-clip" || item.slot === "always") return { look, patch };
  const loadout = applyGear(base, patch);
  const on = closetWearing(item, look, loadout);
  const next = (change: GearPatch, nextLook: GameLook = look) => ({ look: nextLook, patch: { ...patch, ...change } });

  if (item.source === "game") {
    if (item.slot === "outfit" && isGameOutfit(item.id)) {
      return next({ outfit: "", top: "", bottom: "" }, { ...look, outfit: item.id });
    }
    if (item.slot === "hair" && isGameHair(item.id)) return next({}, { ...look, hair: item.id });
    if (item.slot === "clip" && isGameClip(item.id)) {
      return next({ treeClip: "", hairAcc: "" }, { ...look, clip: on ? null : item.id });
    }
    return { look, patch };
  }
  if (item.slot === "outfit") return next({ outfit: item.id, top: "", bottom: "" });
  if (item.slot === "top" || item.slot === "bottom") {
    return on ? next({ [item.slot]: "" }) : next({ [item.slot]: item.id, outfit: "" });
  }
  if (item.slot === "room") {
    const rooms = loadout.roomItems.map((room) => room.id).filter((id) => id !== item.id);
    return next({ rooms: on ? rooms : [...rooms, item.id] });
  }
  if (item.slot === "clip" && isTreeWearClip(item.id)) {
    if (!on) return next({ treeClip: item.id, hairAcc: "" }, { ...look, clip: item.id });
    const leaf = item.id === LEAF_CLIP && LEAF_CLIP_IDS.has(loadout.hairAcc ?? "");
    return next({ treeClip: "", ...(leaf ? { hairAcc: "" } : {}) }, { ...look, clip: null });
  }
  if (item.slot === "hairAcc") {
    return next({ hairAcc: on ? "" : item.id, treeClip: "" }, { ...look, clip: null });
  }
  if (item.slot === "clip" || item.slot === "hair") return { look, patch };
  return next({ [item.slot]: on ? "" : item.id });
}

/** The loadout with the patch on it. The input is left untouched. */
export function applyGear(loadout: MascotLoadout, patch: GearPatch): MascotLoadout {
  const { outfit, treeClip, rooms, ...fields } = patch;
  const next: MascotLoadout = { ...loadout, ...fields };
  if (outfit) next.outfit = { ...permanentItem(outfit), source: "shop" };
  else if (outfit === "" && shopOutfitSrc(loadout.outfit.id)) next.outfit = permanentItem(DEFAULT_MASCOT_IDS.outfit);
  if (next.top || next.bottom) next.outfit = { ...next.outfit, id: "" };
  else if (!next.outfit.id) next.outfit = permanentItem(DEFAULT_MASCOT_IDS.outfit);
  if (treeClip !== undefined) {
    const kept = loadout.accessories.filter((item) => !isTreeWearClip(item.id));
    next.accessories = treeClip ? [...kept, permanentItem(treeClip)] : kept;
  }
  if (rooms) {
    next.roomItems = rooms.map((id) => loadout.roomItems.find((room) => room.id === id) ?? permanentItem(id));
  }
  return next;
}

/** True when saving the patch would send the server something different. */
export function gearChanged(loadout: MascotLoadout, patch: GearPatch): boolean {
  if (Object.keys(patch).length === 0) return false;
  return JSON.stringify(shopLoadoutBody(applyGear(loadout, patch))) !== JSON.stringify(shopLoadoutBody(loadout));
}

/** The shop-only keys are sent only when one of them moved. */
export function gearBody(previous: MascotLoadout, next: MascotLoadout) {
  const base = loadoutBody(next);
  const shop = shopLoadoutBody(next);
  const before = shopLoadoutBody(previous);
  const moved = (Object.keys(shop) as (keyof typeof shop)[]).some((key) => !(key in base) && shop[key] !== before[key]);
  return moved ? shop : base;
}
