import { apiPut } from "@/lib/api-client";
import { fetchMascot } from "@/lib/api/mascot";
import { mascotQueryKey as mascotKey } from "@/lib/mascot/query-key";
import { permanentItem, type MascotSnapshot } from "@/lib/mascot/model";
import { applyGear, gearBody, gearChanged, type GearPatch } from "@/lib/mascot/game/closet";
import { loadoutBody, shopLoadoutBody } from "@/lib/mascot/game/loadout-body";
import { shopWearId } from "@/lib/mascot/game/shop-wear";
import type { QueryClient } from "@tanstack/react-query";

const wearCall = { toastOnError: false, credentials: "include" as const };

async function currentMascot(queryClient: QueryClient): Promise<MascotSnapshot | null> {
  const current = queryClient.getQueryData<MascotSnapshot | null>(mascotKey);
  if (current != null) return current;
  return queryClient.fetchQuery({ queryKey: mascotKey, queryFn: fetchMascot });
}

/** Shows the new look at once and puts the old one back if the server says no. */
async function putLoadout(
  queryClient: QueryClient,
  previous: MascotSnapshot,
  next: MascotSnapshot,
  body: object,
): Promise<void> {
  queryClient.setQueryData(mascotKey, next);
  try {
    await apiPut("/api/v1/me/mascot/loadout", body, wearCall);
  } catch (err) {
    queryClient.setQueryData(mascotKey, previous);
    throw err;
  }
  await queryClient.invalidateQueries({ queryKey: mascotKey });
}

/** Saves everything tried on in Tủ đồ with one PUT. */
export async function saveClosetGear(queryClient: QueryClient, patch: GearPatch): Promise<boolean> {
  // A cached snapshot is used without awaiting, so the figure never flashes the old look.
  const cached = queryClient.getQueryData<MascotSnapshot | null>(mascotKey);
  const current = cached ?? (await currentMascot(queryClient));
  if (!current) return false;
  if (!gearChanged(current.loadout, patch)) return true;
  const loadout = applyGear(current.loadout, patch);
  await putLoadout(queryClient, current, { ...current, loadout }, gearBody(current.loadout, loadout));
  return true;
}

const GIFT_FIELDS = {
  top: "top",
  bottom: "bottom",
  hair_acc: "hairAcc",
  hat: "hat",
  earring: "earring",
  glasses: "glasses",
  cheek: "cheek",
  bracelet: "bracelet",
  bag: "bag",
} as const;

/** PUT the pieces from an opened tree box. A top or bottom clears the one-piece outfit. */
export async function wearGiftPieces(
  queryClient: QueryClient,
  pieces: readonly { id: string; slot: string }[],
): Promise<boolean> {
  const current = await currentMascot(queryClient);
  if (!current) return false;
  const loadout = { ...current.loadout };
  for (const piece of pieces) {
    const field = GIFT_FIELDS[piece.slot as keyof typeof GIFT_FIELDS];
    if (field) loadout[field] = piece.id;
  }
  if (loadout.top || loadout.bottom) loadout.outfit = { ...loadout.outfit, id: "" };
  await putLoadout(queryClient, current, { ...current, loadout }, loadoutBody(loadout));
  return true;
}

const SHOP_FIELDS = {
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
} as const;

/**
 * PUT one shop piece onto its slot. A repeat of the same id stays worn.
 * Gender companions (`*_boy`) are the nam drawing of the same piece.
 */
export async function wearShopPiece(
  queryClient: QueryClient,
  itemId: string,
  layer: string,
  gender: "female" | "male" | null | undefined,
): Promise<boolean> {
  const wearId = shopWearId(itemId, gender);
  const current = await currentMascot(queryClient);
  if (!current || !wearId) return false;
  const loadout = { ...current.loadout, roomItems: current.loadout.roomItems.map((item) => ({ ...item })) };
  if (layer === "outfit") {
    loadout.outfit = { ...permanentItem(wearId), source: "shop" };
    loadout.top = "";
    loadout.bottom = "";
  } else if (layer === "room") {
    if (!loadout.roomItems.some((item) => item.id === wearId)) {
      loadout.roomItems = [...loadout.roomItems, { ...permanentItem(wearId), source: "shop" }];
    }
  } else {
    const field = SHOP_FIELDS[layer as keyof typeof SHOP_FIELDS];
    if (!field) return false;
    loadout[field] = wearId;
  }
  const owned = current.ownedItems.filter((item) => item.id !== wearId);
  if (!owned.some((item) => item.id === wearId)) {
    owned.push({ id: wearId, name: itemId, layer, previewOnly: false, source: "shop" });
  }
  await putLoadout(queryClient, current, { ...current, loadout, ownedItems: owned }, shopLoadoutBody(loadout));
  return true;
}
