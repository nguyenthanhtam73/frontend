import { buildStepsFromHints } from "@/components/check-in/routine-hint-parser";
import { localId } from "@/components/routine/routine-helpers";
import { apiPost } from "@/lib/api-client";
import { getAccessToken } from "@/lib/auth-token";
import {
  MANUAL_QUICK_CONCERNS,
  ONBOARDING_DEFAULT_BUDGET,
  type ManualQuickConcern,
} from "@/lib/onboarding/constants";
import { buildDefaultStarterRoutine } from "@/lib/onboarding/guest-starter";
import type { OnboardingFinishBody } from "@/lib/onboarding/finish-body";
import { postOnboardingComplete } from "@/lib/onboarding/finish-request";
import { inferSkinTypeFromConcerns } from "@/lib/onboarding/infer-skin-type";
import { parseOnboardingSnapshot, parseSnapshotStarter } from "@/lib/onboarding/snapshot";
import type { SkinProfileResponse } from "@/lib/types/profile";
import type { RoutineDTO } from "@/lib/types/routine";
import type { StarterRoutineDTO } from "@/lib/types/starter-routine";
import type { OnboardingState, SkinGoal, SkinTypeCard } from "@/lib/stores/onboarding-store";

export type QuickSkinPick = {
  skinType: SkinTypeCard;
  concerns: ManualQuickConcern[];
};

export type CreateGameRoutineResult =
  | { ok: true; routine: RoutineDTO }
  | { ok: false; code: "need_auth" | "need_profile" | "api" | "pending"; message: string };

function stepsFromStarter(starter: StarterRoutineDTO): { morning: RoutineDTO["morning"]; evening: RoutineDTO["evening"] } {
  const toSteps = (lines: string[]) =>
    buildStepsFromHints(lines.map((line) => line.trim()).filter(Boolean)).map((step) => ({
      ...step,
      id: localId(),
      completed: false,
    }));
  return {
    morning: toSteps(starter.morning ?? []),
    evening: toSteps(starter.evening ?? []),
  };
}

function profileOnboardingState(profile: SkinProfileResponse): OnboardingState {
  const snap = parseOnboardingSnapshot(profile.onboarding_snapshot);
  const skinType = (profile.skin_type?.trim() || snap?.skin_type?.trim() || null) as SkinTypeCard | null;
  const concerns = profile.concerns?.length ? profile.concerns : snap?.body_concerns ?? [];
  const goal = (snap?.goal?.trim() || "glow") as SkinGoal;
  const skillMode = (profile.skill_level?.trim() || snap?.skill_level?.trim() || "beginner") as OnboardingState["skillMode"];
  const analysis = snap?.skin_analysis;
  const aiSnapshot =
    analysis && typeof analysis === "object"
      ? (analysis as OnboardingState["aiSnapshot"])
      : null;
  return {
    skinType,
    undertone: (snap?.undertone as OnboardingState["undertone"]) ?? "prefer_not",
    budget: ONBOARDING_DEFAULT_BUDGET,
    goal,
    skillMode,
    aiConcernTags: Array.isArray(concerns) ? concerns : [],
    bodyConcernsText: "",
    currentRoutineText: "",
    photos: [],
    analyzeStatus: "idle",
    analyzeErrorKind: null,
    skinInputMode: "manual_skip",
    starterRoutine: null,
    starterRoutineUserEdited: false,
    starterRoutineAccepted: false,
    completedAt: null,
    aiSnapshot,
  };
}

function buildFinishBodyFromQuick(pick: QuickSkinPick, locale: string): OnboardingFinishBody {
  const body_concerns = [...pick.concerns];
  const skin_type = pick.skinType ?? inferSkinTypeFromConcerns(body_concerns, "glow");
  return {
    skin_type,
    undertone: "prefer_not",
    contexts: [],
    budget: ONBOARDING_DEFAULT_BUDGET,
    goal: "glow",
    skill_level: "beginner",
    body_concerns,
    current_routine: "",
    locale,
    photos_skipped: true,
  };
}

async function persistRoutineFromStarter(
  starter: StarterRoutineDTO,
  prior?: RoutineDTO | null,
): Promise<RoutineDTO | null> {
  const { morning, evening } = stepsFromStarter(starter);
  if (morning.length === 0 && evening.length === 0) return null;
  const body = {
    morning: morning.map((step) => ({
      id: step.id,
      title: step.title,
      category: step.category ?? "other",
      notes: step.notes ?? "",
      completed: false,
    })),
    evening: evening.map((step) => ({
      id: step.id,
      title: step.title,
      category: step.category ?? "other",
      notes: step.notes ?? "",
      completed: false,
    })),
    notes: prior?.notes ?? "",
    source: "onboarding_starter",
    skill_mode: prior?.skill_mode ?? "beginner",
    save_kind: "manual_edit" as const,
  };
  return apiPost<RoutineDTO>("/api/v1/routines", body, { toastOnError: false });
}

export function isValidQuickPick(pick: QuickSkinPick): boolean {
  return Boolean(pick.skinType) && pick.concerns.length > 0;
}

export async function createGameRoutine(opts: {
  locale: string;
  profile: SkinProfileResponse | null | undefined;
  priorRoutine?: RoutineDTO | null;
  quickPick?: QuickSkinPick;
}): Promise<CreateGameRoutineResult> {
  const token = getAccessToken();
  if (!token) {
    return { ok: false, code: "need_auth", message: "need_auth" };
  }

  const snapshotStarter = opts.profile ? parseSnapshotStarter(opts.profile.onboarding_snapshot) : null;
  if (snapshotStarter && (snapshotStarter.morning?.length || snapshotStarter.evening?.length)) {
    const saved = await persistRoutineFromStarter(snapshotStarter, opts.priorRoutine);
    if (saved) return { ok: true, routine: saved };
    return { ok: false, code: "api", message: "save_failed" };
  }

  if (opts.profile?.id && (opts.profile.skin_type?.trim() || parseOnboardingSnapshot(opts.profile.onboarding_snapshot)?.skin_type)) {
    const state = profileOnboardingState(opts.profile);
    const starter = buildDefaultStarterRoutine(state, opts.locale);
    const saved = await persistRoutineFromStarter(starter, opts.priorRoutine);
    if (saved) return { ok: true, routine: saved };
    return { ok: false, code: "api", message: "save_failed" };
  }

  if (!opts.quickPick || !isValidQuickPick(opts.quickPick)) {
    return { ok: false, code: "need_profile", message: "need_profile" };
  }

  try {
    const finishBody = buildFinishBodyFromQuick(opts.quickPick, opts.locale);
    const completed = await postOnboardingComplete(finishBody, [], true, token);
    if (completed.starterRoutinePending) {
      return { ok: false, code: "pending", message: "pending" };
    }
    const saved = await persistRoutineFromStarter(completed.starterRoutine, opts.priorRoutine);
    if (saved) return { ok: true, routine: saved };
    return { ok: false, code: "api", message: "save_failed" };
  } catch {
    return { ok: false, code: "api", message: "complete_failed" };
  }
}

export function quickConcernOptions(): readonly ManualQuickConcern[] {
  return MANUAL_QUICK_CONCERNS;
}

export function profileReadyForRoutineCreate(profile: SkinProfileResponse | null | undefined): boolean {
  if (!profile?.id) return false;
  if (profile.skin_type?.trim()) return true;
  const snap = parseOnboardingSnapshot(profile.onboarding_snapshot);
  return Boolean(snap?.skin_type?.trim());
}