/**
 * AI companions (Bé Da residents and the room buddy). The server marks them
 * with `is_bot` / `kind: "ai"` and dresses them; humans never carry these.
 */
import { GAME_HEADBAND, type GameLook } from "@/lib/mascot/game/look";

export const AI_PERSONAS = ["be_may", "be_cam", "be_tra", "be_suong"] as const;
export type AiPersona = (typeof AI_PERSONAS)[number];

/** Persona names are proper nouns, the same in both locales. */
export const AI_PERSONA_NAMES: Record<AiPersona, string> = {
  be_may: "Bé Mây",
  be_cam: "Bé Cam",
  be_tra: "Bé Trà",
  be_suong: "Bé Sương",
};

/** Picker portraits only. In the room the server's current outfit is drawn. */
export const AI_PERSONA_PORTRAITS: Record<AiPersona, GameLook> = {
  be_may: { outfit: "outfit_ao_len", hair: "hair_sleep_buns", clip: "accessory_flower_clip" },
  be_cam: { outfit: "outfit_hoodie", hair: "hair_high_pony", clip: "accessory_ribbon_bow" },
  be_tra: { outfit: "outfit_ao_thun_yem", hair: "hair_short_bob", clip: "accessory_flower_clip" },
  be_suong: { outfit: "outfit_pajamas", hair: "hair_twin_tails", clip: GAME_HEADBAND },
};

export type CompanionFields = {
  isBot?: true;
  kind?: "ai";
  persona?: string;
};

export function readCompanion(row: Record<string, unknown>): CompanionFields {
  if (row.is_bot !== true && row.kind !== "ai") return {};
  const persona = typeof row.persona === "string" ? row.persona.slice(0, 32) : "";
  return { isBot: true, kind: "ai", ...(persona ? { persona } : {}) };
}

/** A companion's speech bubble. The server sends short fixed Vietnamese lines. */
export function readSpeech(value: unknown): string {
  return typeof value === "string" ? value.trim().slice(0, 120) : "";
}
