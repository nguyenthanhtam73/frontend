import type { CheckInFeedbackPhase } from "@/components/check-in/use-check-in-feedback";
import { resolveCoachPhotoEvidence, type CoachPhotoEvidenceKind } from "@/lib/check-in/coach-evidence";
import { toPublicCopy } from "@/lib/check-in/public-copy";
import type { RoomTree } from "@/lib/mascot/game/room-tree";
import type { CreateSkinCheckResponseDTO, SkinCoachScoreGaugesDTO } from "@/lib/types/skin-check";

/** Where the shared pot stands for this member. */
export type SkinWaterState = "none" | "locked" | "ready" | "watering" | "watered" | "bloomed" | "ended";

export function skinWaterState(
  tree: Pick<RoomTree, "canWater" | "reason" | "bloomed" | "waters"> | null,
  watering: boolean,
): SkinWaterState {
  if (!tree) return "none";
  if (watering) return "watering";
  if (tree.reason === "room_ended") return "ended";
  if (tree.reason === "already_watered") return "watered";
  if (tree.bloomed || tree.reason === "bloomed") return "bloomed";
  if (tree.canWater) return "ready";
  if (tree.reason == null && tree.waters > 0) return "watered";
  return "locked";
}

export type SkinSheetView = "capture" | "analyzing" | "timeout" | "failed" | "result" | "pot";

/**
 * A check-in in flight or just finished wins. Otherwise the camera only shows
 * while the pot still waits on a skin check; `pot` is the friendly answer for
 * a member who already checked in or watered.
 */
export function skinSheetView(phase: CheckInFeedbackPhase, water: SkinWaterState): SkinSheetView {
  if (phase === "submitting" || phase === "processing") return "analyzing";
  if (phase === "timeout") return "timeout";
  if (phase === "failed") return "failed";
  if (phase === "completed") return "result";
  return water === "locked" || water === "none" ? "capture" : "pot";
}

export const SKIN_GAUGE_KEYS = ["overall", "hydration", "clarity", "barrier"] as const;

export type SkinGaugeKey = (typeof SKIN_GAUGE_KEYS)[number];

export type SkinResultSummary = {
  headline: string;
  gauges: { key: SkinGaugeKey; value: number }[];
  todos: string[];
  safety: string;
  disclaimer: string;
  streakDays: number | null;
  evidence: CoachPhotoEvidenceKind;
};

const HEADLINE_MAX = 180;
const TODO_MAX = 3;

/** Whole sentences up to `max`; a single long sentence is cut at a word. */
export function clipSentences(text: string, max: number): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  let out = "";
  for (const sentence of clean.match(/[^.!?…]+[.!?…]*\s*/g) ?? []) {
    if ((out + sentence).trim().length > max) break;
    out += sentence;
  }
  if (out.trim()) return out.trim();
  const cut = clean.slice(0, max);
  return `${cut.slice(0, cut.lastIndexOf(" ") > 0 ? cut.lastIndexOf(" ") : max).trimEnd()}…`;
}

function readGauges(gauges: SkinCoachScoreGaugesDTO | undefined): SkinResultSummary["gauges"] {
  const out: SkinResultSummary["gauges"] = [];
  for (const key of SKIN_GAUGE_KEYS) {
    const value = gauges?.[key];
    if (typeof value === "number" && Number.isFinite(value)) out.push({ key, value });
  }
  return out;
}

/** The few lines of a check-in that fit a game sheet. The full read stays in the diary. */
export function summarizeSkinResult(payload: CreateSkinCheckResponseDTO): SkinResultSummary {
  const coach = payload.analysis.coach;
  const clean = (text: string | undefined) => toPublicCopy(text ?? "").trim();
  const care = (coach?.care_suggestions ?? []).map((item) => clean(item.step)).filter(Boolean);
  const todos = care.length > 0 ? care : (coach?.improvements ?? []).map((item) => clean(item.tip)).filter(Boolean);
  const streak = payload.streak?.current_streak;
  return {
    headline: clipSentences(clean(coach?.situation_summary) || clean(coach?.summary_notes), HEADLINE_MAX),
    gauges: readGauges(coach?.skin_score_gauges),
    todos: todos.slice(0, TODO_MAX),
    safety: clean(coach?.safety_reminders?.[0]),
    disclaimer: clean(coach?.medical_disclaimer),
    streakDays: typeof streak === "number" && streak > 0 ? streak : null,
    evidence: resolveCoachPhotoEvidence({
      imageUrls: payload.image_urls,
      photoEvidence: coach?.photo_evidence,
      photoLimited: coach?.photo_limited,
    }).kind,
  };
}
