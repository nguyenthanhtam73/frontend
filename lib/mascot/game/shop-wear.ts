/**
 * Xu shop pieces on Bé Da. The paths come from xu-shop-art.json, so the closet,
 * the shop preview, and the figure all read one table.
 */

import { giftPoseName, giftSleeveLength } from "@/lib/mascot/game/gift-wear";
import artMap from "@/lib/mascot/game/xu-shop-art.json";
import type { MascotLoadout } from "@/lib/mascot/model";

type ArtRow = { name?: string; icon?: string; layer?: string; set?: string };

const ART = artMap as Record<string, ArtRow>;

const BOY_ART: Record<string, string> = {
  spa_02: "spa_02_boy",
  lohoi_01: "lohoi_01_boy",
  nang_01: "nang_01_boy",
  ngoctrai_02: "ngoctrai_02_boy",
};

const OUTFIT_DIR = "/mascot/shop/layers/outfits";

/** Gloves and bracelets are drawn per arm pose and sleeve length. */
const ARM_PIECES = new Set(["acc_bao_tay_ren", "acc_vong_tay_charm"]);

export function shopWearId(itemId: string, gender: "female" | "male" | null | undefined): string {
  if (gender !== "male") return itemId;
  return BOY_ART[itemId] ?? itemId;
}

export function isShopArtId(id: string | null | undefined): boolean {
  return !!id && Object.hasOwn(ART, id);
}

/** Outfit layer for a shop piece worn as a whole outfit. Empty for anything else. */
export function shopOutfitSrc(id: string | null | undefined): string {
  if (!id) return "";
  const layer = ART[id]?.layer ?? "";
  return layer.startsWith(`${OUTFIT_DIR}/`) ? layer : "";
}

/** Tree-box slots that can also hold a shop id. */
const GIFT_SHARED = ["hairAcc", "hat", "earring", "glasses", "bracelet", "bag"] as const;

/** Shop ids have no drawing under /mascot/gift, so the gift pass must not see them. */
export function withoutShopGear(loadout: MascotLoadout): MascotLoadout {
  const next = { ...loadout };
  for (const field of GIFT_SHARED) {
    if (isShopArtId(next[field])) next[field] = "";
  }
  return next;
}

type Layer = { slot: string; src: string; opacity: number };

const OVERLAYS = [
  ["shop-shoes", "shoes"],
  ["shop-necklace", "necklace"],
  ["shop-scarf", "scarf"],
  ["shop-earring", "earring"],
  ["shop-hair", "hairAcc"],
  ["shop-hat", "hat"],
  ["shop-glasses", "glasses"],
  ["shop-bag", "bag"],
  ["shop-held", "held"],
  ["shop-fx", "fx"],
] as const;

/**
 * Last pass over the stack. It runs after the Nam swap, so a shop outfit or clip
 * is not replaced by his default art.
 */
export function applyShopWear<T extends Layer>(
  layers: T[],
  loadout: MascotLoadout,
  pose: string | null | undefined,
): Layer[] {
  let next: Layer[] = layers;
  const outfit = loadout.top || loadout.bottom ? "" : shopOutfitSrc(loadout.outfit.id);
  if (outfit) {
    const sleeve = outfit.match(/\/outfit_([a-z0-9_]+)\.svg$/)?.[1] ?? "";
    next = next.map((layer) => {
      if (layer.slot === "outfit") return { ...layer, src: outfit };
      if (layer.slot !== "arms") return layer;
      const src = layer.src.replace(
        /\/mascot\/outfits\/(arm_wave_right|arms_up|arm_chin|arms_crossed)__[a-z0-9_]+\.svg$/,
        (_, arm: string) => `${OUTFIT_DIR}/${arm}__${sleeve}.svg`,
      );
      return { ...layer, src };
    });
  }
  // The back view has its own body. Front drawings would land on her back.
  if (next.some((layer) => layer.src.includes("/body/body_back"))) return next;

  const front: Layer[] = [];
  const back: Layer[] = [];
  const add = (slot: string, src: string) => front.push({ slot, src, opacity: 1 });
  for (const [slot, field] of OVERLAYS) {
    const id = loadout[field] ?? "";
    let src = ART[id]?.layer ?? "";
    if (!src) continue;
    if (field === "hairAcc" && loadout.hat) src = src.replace(/(\/hairclip\/[a-z0-9_]+)\.svg$/, "$1_duoi_mu.svg");
    if (src.endsWith("_hao_quang_front.svg")) {
      back.push({ slot: "shop-fx-back", src: src.replace("_front.svg", "_back.svg"), opacity: 1 });
    }
    add(slot, src);
  }
  // Gloves and bracelets have no folded-arm drawing, and the chin-rest one would float.
  const crossed = next.some((layer) => layer.slot === "arms" && layer.src.includes("/arms_crossed__"));
  for (const id of crossed ? [] : [loadout.gloves, loadout.bracelet]) {
    if (!id || !ARM_PIECES.has(id)) continue;
    add("shop-arms", `/mascot/shop/layers/arms/${giftPoseName(pose)}__${id}__${giftSleeveLength(loadout.top ?? "")}.svg`);
  }
  if (front.length === 0 && back.length === 0) return next;

  const out = next.slice();
  const at = out.findIndex(
    (layer) => layer.slot === "glow-front" || layer.slot === "props-front" || layer.slot.startsWith("fx-"),
  );
  out.splice(at >= 0 ? at : out.length, 0, ...front);
  const body = out.findIndex((layer) => layer.slot === "body");
  out.splice(body >= 0 ? body : 0, 0, ...back);
  return out;
}
