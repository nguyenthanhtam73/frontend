/** Request bodies for PUT /api/v1/me/mascot/loadout. */

import { isTreeWearClip } from "@/lib/mascot/game/room-tree";
import type { MascotLoadout } from "@/lib/mascot/model";

export function loadoutBody(loadout: MascotLoadout) {
  const ids = loadout.accessories.map((item) => item.id);
  const clip = ids.find((id) => isTreeWearClip(id));
  const accessories = clip ? [...ids.filter((id) => id !== clip), clip] : ids;
  return {
    body: loadout.body.id,
    hair: loadout.hair.id,
    outfit: loadout.top || loadout.bottom ? "" : loadout.outfit.id,
    top: loadout.top ?? "",
    bottom: loadout.bottom ?? "",
    hair_acc: loadout.hairAcc ?? "",
    hat: loadout.hat ?? "",
    earring: loadout.earring ?? "",
    glasses: loadout.glasses ?? "",
    cheek: loadout.cheek ?? "",
    bracelet: loadout.bracelet ?? "",
    bag: loadout.bag ?? "",
    accessory: clip ?? accessories[0] ?? "",
    accessories,
    room_items: loadout.roomItems.map((item) => item.id),
  };
}

export function shopLoadoutBody(loadout: MascotLoadout) {
  return {
    ...loadoutBody(loadout),
    shoes: loadout.shoes ?? "",
    held: loadout.held ?? "",
    necklace: loadout.necklace ?? "",
    scarf: loadout.scarf ?? "",
    gloves: loadout.gloves ?? "",
    name_frame: loadout.nameFrame ?? "",
    sticker: loadout.sticker ?? "",
    bubble: loadout.bubble ?? "",
    fx: loadout.fx ?? "",
  };
}
