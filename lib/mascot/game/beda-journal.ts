import { ApiError, apiGet } from "@/lib/api-client";
import {
  buildSkinCheckFormData,
  canSubmitCheckIn,
  isSkipModeReady,
} from "@/lib/check-in/check-in-submit";
import { streakDateKey } from "@/lib/streak/history";
import type { ProgressEntryDTO, ProgressTimelineDTO } from "@/lib/types/progress";

/** Matches backend `domain.SkinCondition` — same set as the full check-in form. */
export const BEDA_JOURNAL_CONDITION_IDS = [
  "dry",
  "oily",
  "combo",
  "normal",
  "sensitive",
  "breakout",
  "redness",
  "inflammation",
  "dull",
  "dehydrated",
] as const;

export const BEDA_JOURNAL_SYMPTOM_IDS = [
  "itching",
  "stinging",
  "new_breakouts",
  "post_acne_marks",
] as const;

export type BedaJournalDraft = {
  conditions: string[];
  symptoms: string[];
  userNote: string;
  photoFile: File | null;
};

export const emptyBedaJournalDraft = (): BedaJournalDraft => ({
  conditions: [],
  symptoms: [],
  userNote: "",
  photoFile: null,
});

export const bedaJournalProgressQueryKey = ["progress", "journal", "30"] as const;

export async function fetchBedaJournalTimeline(): Promise<ProgressTimelineDTO> {
  return apiGet<ProgressTimelineDTO>("/api/v1/progress?range=30&limit=8", {
    toastOnError: false,
  });
}

/** Vietnam calendar day for journal streak alignment. */
export function bedaJournalTodayKey(now: Date = new Date()): string {
  return streakDateKey(now);
}

export function todayJournalEntry(
  entries: readonly ProgressEntryDTO[],
  today: string,
): ProgressEntryDTO | null {
  return entries.find((entry) => entry.check_date?.trim() === today) ?? null;
}

export function isJournalCheckedInToday(
  entries: readonly ProgressEntryDTO[],
  today: string,
): boolean {
  return todayJournalEntry(entries, today) != null;
}

/** Recent days excluding today, newest first, capped at `limit`. */
export function recentJournalHistory(
  entries: readonly ProgressEntryDTO[],
  today: string,
  limit = 7,
): ProgressEntryDTO[] {
  const out: ProgressEntryDTO[] = [];
  for (const entry of entries) {
    if (entry.check_date?.trim() === today) continue;
    out.push(entry);
    if (out.length >= limit) break;
  }
  return out;
}

export type JournalDraftValidation =
  | { ok: true }
  | { ok: false; reason: "need_tags" | "need_photo" };

export function validateJournalDraft(draft: BedaJournalDraft): JournalDraftValidation {
  const skipMode = draft.photoFile == null;
  if (skipMode) {
    if (!isSkipModeReady(draft)) return { ok: false, reason: "need_tags" };
    return { ok: true };
  }
  if (!canSubmitCheckIn({ skipMode: false, photoCount: 1, skipModeReady: false })) {
    return { ok: false, reason: "need_photo" };
  }
  return { ok: true };
}

export function buildJournalCheckInFormData(input: {
  draft: BedaJournalDraft;
  locale: string;
  skillMode: string | null;
}): FormData {
  const skipMode = input.draft.photoFile == null;
  return buildSkinCheckFormData({
    skipMode,
    files: input.draft.photoFile ? [input.draft.photoFile] : [],
    title: "",
    userNote: input.draft.userNote,
    environmentNote: "",
    conditions: input.draft.conditions,
    symptoms: input.draft.symptoms,
    skillMode: input.skillMode,
    locale: input.locale,
  });
}

export type JournalLoadErrorKind = "network" | "unauthorized" | "api";

export function classifyJournalLoadError(err: unknown): JournalLoadErrorKind {
  if (err instanceof ApiError) {
    if (err.kind === "unauthorized") return "unauthorized";
    if (err.kind === "network" || err.kind === "timeout" || err.kind === "offline") {
      return "network";
    }
    return "api";
  }
  return "network";
}

/** After a failed fetch, keep showing error — never treat as “not checked in”. */
export function shouldShowJournalFormAfterLoad(input: {
  loadError: boolean;
  checkedInToday: boolean;
}): boolean {
  if (input.loadError) return false;
  return !input.checkedInToday;
}

export function formatJournalTime(createdAt: string, locale: string): string {
  const parsed = Date.parse(createdAt);
  if (!Number.isFinite(parsed)) return "";
  return new Intl.DateTimeFormat(locale.startsWith("vi") ? "vi-VN" : "en-US", {
    timeZone: "Asia/Ho_Chi_Minh",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(parsed));
}

export function journalConditionLabels(
  entry: ProgressEntryDTO,
): { fromTags: string[]; fromSymptoms: string[] } {
  return {
    fromTags: entry.tags ?? [],
    fromSymptoms: entry.symptoms ?? [],
  };
}