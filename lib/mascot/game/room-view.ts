import type { GameDress } from "@/lib/mascot/game/look";
import { isSceneryLayer, mascotStack } from "@/lib/mascot/layers";
import { moodLayer, type BeDaView } from "@/lib/mascot/model";

/**
 * Two views of the same Bé Da. The private room on /be-da tells the whole
 * missed-day story. The friends room, the lobby, the shop, and the corner
 * figures on other pages stay cosy: neglect becomes a standing sleepy Bé Da
 * with zzz and at most light messy hair.
 */
const NEGLECT = new Set([
  "sad_pillow",
  "pouty_arms_crossed",
  "back_turned",
  "note_on_mirror",
  "pot_on_head_corner",
  "suitcase_leaving",
  "waiting_door_sign",
]);

export function roomNeglect(view: BeDaView): boolean {
  return NEGLECT.has(moodLayer(view.mood));
}

export function gameRoomView(view: BeDaView): BeDaView {
  const neglect = roomNeglect(view);
  return {
    ...view,
    mood: neglect ? "sleepy" : view.mood,
    lineKey: neglect ? "sleepy" : view.lineKey,
    useServerLine: neglect ? false : view.useServerLine,
    // The room draws its own furniture, so home stickers (moon, plant, pillow) stay off.
    loadout: { ...view.loadout, roomItems: [] },
    flies: false,
    sign: "comeBack",
    disheveled: view.disheveled > 1 ? 1 : view.disheveled,
  };
}

export const ROOM_STAGES = [
  "normal",
  "sleepy",
  "sad_pillow",
  "pouty_arms_crossed",
  "back_turned",
  "note_on_mirror",
  "pot_on_head_corner",
  "suitcase_leaving",
  "waiting_door_sign",
  "waiting_door_abandoned",
  "hug_return",
] as const;

export type RoomStage = (typeof ROOM_STAGES)[number];

/** Null on a day with nothing missed: she walks the room as her everyday self. */
export function roomStage(view: BeDaView): RoomStage | null {
  const mood = moodLayer(view.mood);
  if (mood === "normal") return view.missedDays >= 1 ? "normal" : null;
  if (mood === "waiting_door_sign" && view.sign === "abandoned") return "waiting_door_abandoned";
  return (ROOM_STAGES as readonly string[]).includes(mood) ? (mood as RoomStage) : null;
}

/** The private room's view: every stage as the server's missed days say, minus home stickers. */
export function privateRoomView(view: BeDaView): BeDaView {
  return { ...view, loadout: { ...view.loadout, roomItems: [] } };
}

/** These draw her sitting, so the walk carries her whole instead of stepping the legs. */
const SEATED = new Set<RoomStage>([
  "sad_pillow",
  "note_on_mirror",
  "waiting_door_sign",
  "waiting_door_abandoned",
]);

export function roomStageSeated(stage: RoomStage): boolean {
  return SEATED.has(stage);
}

/**
 * How far each stage's art reaches left and right of her centre, in units of
 * the 220-wide figure. Her hair alone reaches 76. The walk keeps this much
 * room to each wall so a door, sign, or mirror never leaves the screen.
 */
const HAIR_REACH = 76;

const STAGE_REACH: Partial<Record<RoomStage, { left?: number; right?: number }>> = {
  sleepy: { right: 100 },
  note_on_mirror: { right: 104 },
  pot_on_head_corner: { right: 102 },
  suitcase_leaving: { left: 84 },
  waiting_door_sign: { left: 104, right: 102 },
  waiting_door_abandoned: { left: 104, right: 102 },
};

export function roomStageReach(stage: RoomStage | null): { left: number; right: number } | null {
  if (!stage) return null;
  return { left: HAIR_REACH, right: HAIR_REACH, ...STAGE_REACH[stage] };
}

/** Every file the staged figure draws. Glow plates stay off, as for the walking figure. */
export function roomStageArt(view: BeDaView, dress: GameDress, locale: string): string[] {
  const layers = mascotStack(view, { dress, locale }).filter(
    (layer) => !layer.slot.startsWith("glow") && layer.slot !== "fx-eyelids" && layer.slot !== "fx-yawn",
  );
  return [...layers.filter((l) => !isSceneryLayer(l.slot)), ...layers.filter((l) => isSceneryLayer(l.slot))].map(
    (layer) => layer.src,
  );
}
