import { create } from "zustand";

import { getAccessToken } from "@/lib/auth-token";
import {
  JUST_COMPLETED_ONBOARDING_KEY,
  ONBOARDING_GUEST_TRIAL_COOKIE,
  ONBOARDING_GUEST_TRIAL_KEY,
  ONBOARDING_MAX_CONCERNS,
  ONBOARDING_MAX_PHOTOS,
} from "@/lib/onboarding/constants";
import { readDeviceFlag, writeDeviceFlag } from "@/lib/onboarding/device-persist";
import type { OnboardingAiErrorKind } from "@/lib/onboarding/onboarding-ai";
import type { OnboardingSkinAnalyzeDTO } from "@/lib/types/onboarding-ai";
import type { StarterRoutineDTO } from "@/lib/types/starter-routine";

/** Primary skin type (self-reported or confirmed from AI). */
export type SkinTypeCard = "dry" | "oily" | "combo" | "normal" | "sensitive" | "prefer_not";
/** Undertone for product shade hints. */
export type SkinUndertone = "cool" | "warm" | "neutral" | "deep" | "fair" | "prefer_not";
export type BudgetTier = "entry" | "mid" | "flexible";
/** Primary skin goal. */
export type SkinGoal = "glow" | "clear_acne" | "barrier" | "anti_aging" | "unsure";
export type SkillMode = "beginner" | "intermediate" | "advanced";

/**
 * How step-1 skin info was entered — persists while user moves between steps
 * so returning to step 1 keeps manual vs AI context clear.
 */
export type SkinInputMode = "none" | "ai" | "manual_skip" | "manual_fallback";

/** Two-step onboarding: skinProfile → starterRoutine (finish goes to coach-welcome). */
export const ONBOARDING_STEPS = ["skinProfile", "starterRoutine"] as const;

export type OnboardingStepId = (typeof ONBOARDING_STEPS)[number];

export type PhotoItem = {
  file: File;
  preview: string;
};

function revokePhotoPreview(preview: string) {
  if (preview.startsWith("blob:")) {
    URL.revokeObjectURL(preview);
  }
}

export type OnboardingState = {
  skinType: SkinTypeCard | null;
  undertone: SkinUndertone | null;
  budget: BudgetTier | null;
  goal: SkinGoal | null;
  skillMode: SkillMode | null;
  /** Free text split into body_concerns on submit (comma or newline). */
  bodyConcernsText: string;
  currentRoutineText: string;
  /** Tags from AI + user toggles (stable ids from API). */
  aiConcernTags: string[];
  /** Full response from POST /onboarding/analyze-skin */
  aiSnapshot: OnboardingSkinAnalyzeDTO | null;
  photos: PhotoItem[];
  /** Analyzing facial photos with vision API */
  analyzeStatus: "idle" | "loading" | "error";
  analyzeErrorKind: OnboardingAiErrorKind | null;
  /** Tracks manual vs AI path on step 1 (see SkinInputMode). */
  skinInputMode: SkinInputMode;
  /** Built on step 2 — may be edited by user before finish. */
  starterRoutine: StarterRoutineDTO | null;
  starterRoutineUserEdited: boolean;
  /** User confirmed routine on step 2. */
  starterRoutineAccepted: boolean;
  completedAt: string | null;
};

type Store = OnboardingState & {
  setSkinType: (v: SkinTypeCard | null) => void;
  setUndertone: (v: SkinUndertone | null) => void;
  setBudget: (v: BudgetTier | null) => void;
  setGoal: (v: SkinGoal | null) => void;
  setSkillMode: (v: SkillMode | null) => void;
  setBodyConcernsText: (v: string) => void;
  setCurrentRoutineText: (v: string) => void;
  setAiConcernTags: (v: string[]) => void;
  toggleAiConcernTag: (id: string) => void;
  setAiSnapshot: (v: OnboardingSkinAnalyzeDTO | null) => void;
  setPhotos: (items: PhotoItem[]) => void;
  addPhoto: (item: PhotoItem) => void;
  removePhotoAt: (index: number) => void;
  replacePhotoAt: (index: number, item: PhotoItem) => void;
  clearPhotos: () => void;
  setAnalyzeStatus: (s: OnboardingState["analyzeStatus"], err?: OnboardingAiErrorKind | null) => void;
  setSkinInputMode: (mode: SkinInputMode) => void;
  setStarterRoutine: (routine: StarterRoutineDTO | null) => void;
  updateRoutineStep: (period: "morning" | "evening", index: number, text: string) => void;
  removeRoutineStep: (period: "morning" | "evening", index: number) => void;
  addRoutineStep: (period: "morning" | "evening", text?: string) => void;
  moveRoutineStep: (period: "morning" | "evening", index: number, delta: -1 | 1) => void;
  markStarterRoutineAccepted: () => void;
  reset: () => void;
  markComplete: () => void;
  /** Apply AI result to form fields + concern tags */
  applyAiAnalyzeResult: (data: OnboardingSkinAnalyzeDTO) => void;
};

const initial: OnboardingState = {
  skinType: null,
  undertone: null,
  budget: null,
  goal: null,
  skillMode: "beginner",
  bodyConcernsText: "",
  currentRoutineText: "",
  aiConcernTags: [],
  aiSnapshot: null,
  photos: [],
  analyzeStatus: "idle",
  analyzeErrorKind: null,
  skinInputMode: "none",
  starterRoutine: null,
  starterRoutineUserEdited: false,
  starterRoutineAccepted: false,
  completedAt: null,
};

const ONBOARDING_SKIN_INPUT_KEY = "dadiary_onboarding_skin_input";

function persistSkinInputMode(mode: SkinInputMode) {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(ONBOARDING_SKIN_INPUT_KEY, mode);
  } catch {
    /* private mode */
  }
}

/** Restore skin input mode after remount (e.g. back from review → redo flow). */
export function readPersistedSkinInputMode(): SkinInputMode | null {
  if (typeof window === "undefined") return null;
  try {
    const v = sessionStorage.getItem(ONBOARDING_SKIN_INPUT_KEY);
    if (v === "none" || v === "ai" || v === "manual_skip" || v === "manual_fallback") {
      return v;
    }
  } catch {
    /* ignore */
  }
  return null;
}

export function isManualSkinInput(
  mode: SkinInputMode,
  skipFace: boolean,
  hasAiSnapshot: boolean,
): boolean {
  if (hasAiSnapshot) return false;
  return skipFace || mode === "manual_skip" || mode === "manual_fallback";
}

export function isAiFallbackManual(mode: SkinInputMode): boolean {
  return mode === "manual_fallback";
}

const skinSet = new Set<SkinTypeCard>([
  "dry",
  "oily",
  "combo",
  "normal",
  "sensitive",
  "prefer_not",
]);
const undertoneSet = new Set<SkinUndertone>([
  "cool",
  "warm",
  "neutral",
  "deep",
  "fair",
  "prefer_not",
]);
const goalSet = new Set<SkinGoal>(["glow", "clear_acne", "barrier", "anti_aging", "unsure"]);

/** True when a guest has already finished onboarding once on this device. */
export function hasGuestCompletedOnboardingTrial(): boolean {
  if (typeof window === "undefined") return false;
  try {
    if (localStorage.getItem(ONBOARDING_GUEST_TRIAL_KEY) === "true") return true;
  } catch {
    /* ignore */
  }
  return readDeviceFlag(ONBOARDING_GUEST_TRIAL_COOKIE);
}

/** Persist one-time guest trial flag (logged-in users are not limited). */
export function markGuestOnboardingTrialComplete(): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(ONBOARDING_GUEST_TRIAL_KEY, "true");
  } catch {
    /* private mode / quota */
  }
  writeDeviceFlag(ONBOARDING_GUEST_TRIAL_COOKIE, true);
}

/** Clear guest trial markers (settings reset / delete onboarding). */
export function clearGuestOnboardingTrial(): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(ONBOARDING_GUEST_TRIAL_KEY);
  } catch {
    /* ignore */
  }
  writeDeviceFlag(ONBOARDING_GUEST_TRIAL_COOKIE, false);
}

/** Guest = no JWT; logged-in users may repeat onboarding freely. */
export function isGuestOnboardingBlocked(): boolean {
  if (getAccessToken()) return false;
  return hasGuestCompletedOnboardingTrial();
}

/** Mark that the user just finished onboarding (survives one reload of /onboarding). */
export function markJustCompletedOnboarding(): void {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(JUST_COMPLETED_ONBOARDING_KEY, "1");
  } catch {
    /* private mode / quota */
  }
}

/** Peek without clearing — used by /onboarding to redirect to coach-welcome. */
export function hasJustCompletedOnboarding(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return sessionStorage.getItem(JUST_COMPLETED_ONBOARDING_KEY) === "1";
  } catch {
    return false;
  }
}

/** Read and clear — call once when coach-welcome mounts. */
export function consumeJustCompletedOnboarding(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const active = sessionStorage.getItem(JUST_COMPLETED_ONBOARDING_KEY) === "1";
    if (active) sessionStorage.removeItem(JUST_COMPLETED_ONBOARDING_KEY);
    return active;
  } catch {
    return false;
  }
}

export function clearJustCompletedOnboarding(): void {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.removeItem(JUST_COMPLETED_ONBOARDING_KEY);
  } catch {
    /* ignore */
  }
}

export const useOnboardingStore = create<Store>((set) => ({
  ...initial,
  setSkinType: (skinType) => set({ skinType }),
  setUndertone: (undertone) => set({ undertone }),
  setBudget: (budget) => set({ budget }),
  setGoal: (goal) => set({ goal }),
  setSkillMode: (skillMode) => set({ skillMode }),
  setBodyConcernsText: (bodyConcernsText) => set({ bodyConcernsText }),
  setCurrentRoutineText: (currentRoutineText) => set({ currentRoutineText }),
  setAiConcernTags: (aiConcernTags) => set({ aiConcernTags }),
  toggleAiConcernTag: (id) =>
    set((s) => {
      if (s.aiConcernTags.includes(id)) {
        return { aiConcernTags: s.aiConcernTags.filter((x) => x !== id) };
      }
      if (s.aiConcernTags.length >= ONBOARDING_MAX_CONCERNS) return s;
      return { aiConcernTags: [...s.aiConcernTags, id] };
    }),
  setAiSnapshot: (aiSnapshot) => set({ aiSnapshot }),
  setPhotos: (photos) => set({ photos }),
  addPhoto: (item) =>
    set((s) => {
      if (s.photos.length >= ONBOARDING_MAX_PHOTOS) return s;
      return {
        photos: [...s.photos, item],
        aiSnapshot: null,
        analyzeStatus: "idle",
        analyzeErrorKind: null,
        skinInputMode: s.skinInputMode === "ai" ? "none" : s.skinInputMode,
      };
    }),
  replacePhotoAt: (index, item) =>
    set((s) => {
      if (index < 0 || index >= s.photos.length) return s;
      const next = [...s.photos];
      const old = next[index];
      if (old?.preview) revokePhotoPreview(old.preview);
      next[index] = item;
      return {
        photos: next,
        aiSnapshot: null,
        analyzeStatus: "idle",
        analyzeErrorKind: null,
        skinInputMode: s.skinInputMode === "ai" ? "none" : s.skinInputMode,
      };
    }),
  removePhotoAt: (index) =>
    set((s) => {
      const next = [...s.photos];
      const [rm] = next.splice(index, 1);
      if (rm?.preview) revokePhotoPreview(rm.preview);
      const nextMode =
        next.length === 0
          ? "none"
          : s.skinInputMode === "manual_fallback"
            ? "manual_fallback"
            : s.skinInputMode === "ai"
              ? "none"
              : s.skinInputMode;
      return {
        photos: next,
        aiSnapshot: null,
        analyzeStatus: "idle",
        analyzeErrorKind: null,
        skinInputMode: nextMode,
      };
    }),
  clearPhotos: () =>
    set((s) => {
      s.photos.forEach((p) => revokePhotoPreview(p.preview));
      persistSkinInputMode("none");
      return {
        photos: [],
        aiSnapshot: null,
        analyzeStatus: "idle",
        analyzeErrorKind: null,
        skinInputMode: "none",
      };
    }),
  setAnalyzeStatus: (status, err = null) =>
    set({ analyzeStatus: status, analyzeErrorKind: err ?? null }),
  setSkinInputMode: (skinInputMode) => {
    persistSkinInputMode(skinInputMode);
    set({ skinInputMode });
  },
  setStarterRoutine: (starterRoutine) =>
    set({ starterRoutine, starterRoutineUserEdited: false }),
  updateRoutineStep: (period, index, text) =>
    set((s) => {
      const routine = s.starterRoutine;
      if (!routine) return s;
      const steps = [...routine[period]];
      if (index < 0 || index >= steps.length) return s;
      steps[index] = text;
      return {
        starterRoutine: { ...routine, [period]: steps },
        starterRoutineUserEdited: true,
      };
    }),
  removeRoutineStep: (period, index) =>
    set((s) => {
      const routine = s.starterRoutine;
      if (!routine) return s;
      const steps = routine[period].filter((_, i) => i !== index);
      return {
        starterRoutine: { ...routine, [period]: steps },
        starterRoutineUserEdited: true,
      };
    }),
  addRoutineStep: (period, text = "") =>
    set((s) => {
      const routine = s.starterRoutine;
      if (!routine) return s;
      return {
        starterRoutine: { ...routine, [period]: [...routine[period], text] },
        starterRoutineUserEdited: true,
      };
    }),
  moveRoutineStep: (period, index, delta) =>
    set((s) => {
      const routine = s.starterRoutine;
      if (!routine) return s;
      const steps = [...routine[period]];
      const target = index + delta;
      if (index < 0 || index >= steps.length || target < 0 || target >= steps.length) {
        return s;
      }
      [steps[index], steps[target]] = [steps[target], steps[index]];
      return {
        starterRoutine: { ...routine, [period]: steps },
        starterRoutineUserEdited: true,
      };
    }),
  markStarterRoutineAccepted: () => set({ starterRoutineAccepted: true }),
  reset: () =>
    set((s) => {
      for (const p of s.photos) {
        if (p.preview) revokePhotoPreview(p.preview);
      }
      persistSkinInputMode("none");
      return initial;
    }),
  markComplete: () => {
    if (!getAccessToken()) {
      markGuestOnboardingTrialComplete();
    }
    set({ completedAt: new Date().toISOString() });
  },
  applyAiAnalyzeResult: (data) =>
    set((s) => {
      const st = skinSet.has(data.skin_type_guess as SkinTypeCard)
        ? (data.skin_type_guess as SkinTypeCard)
        : null;
      const un = undertoneSet.has(data.undertone_guess as SkinUndertone)
        ? (data.undertone_guess as SkinUndertone)
        : null;
      const gl = goalSet.has(data.suggested_goal as SkinGoal)
        ? (data.suggested_goal as SkinGoal)
        : null;
      persistSkinInputMode("ai");
      return {
        aiSnapshot: data,
        aiConcernTags: [...data.concerns],
        skinType: st ?? s.skinType,
        undertone: un ?? s.undertone,
        goal: gl ?? s.goal,
        analyzeStatus: "idle",
        analyzeErrorKind: null,
        skinInputMode: "ai",
      };
    }),
}));

/** Dev/e2e: inject dense analyze fixture without photo upload (Playwright). */
if (typeof window !== "undefined" && process.env.NODE_ENV !== "production") {
  (
    window as unknown as {
      __DADIARY_E2E__?: {
        applyAiAnalyzeResult: (data: OnboardingSkinAnalyzeDTO) => void;
      };
    }
  ).__DADIARY_E2E__ = {
    applyAiAnalyzeResult: (data) =>
      useOnboardingStore.getState().applyAiAnalyzeResult(data),
  };
}

/** Client-side DaDiary starter routine bullets until API persists SkinProfile. */
export function buildStarterPackBullets(s: OnboardingState): string[] {
  const lines: string[] = [];
  if (s.skillMode === "beginner") {
    lines.push("Nền an toàn: sữa rửa mặt dịu + kem dưỡng ẩm + SPF buổi sáng (kể cả ở nhà gần cửa sổ).");
    lines.push("Mỗi tuần chỉ thêm một hoạt chất mới — thử trước ở một vùng nhỏ rồi mới thoa cả mặt.");
  } else if (s.skillMode === "intermediate") {
    lines.push("Xen kẽ hoạt chất (VD: tẩy da chết nhẹ buổi tối) — luôn kẹp cấp ẩm và làm dịu khi da căng.");
    lines.push("Ghi nhật ký da 5–7 ngày để thấy da phản ứng ra sao, không đổi cùng lúc nhiều sản phẩm.");
  } else if (s.skillMode === "advanced") {
    lines.push("Thoa từng lớp có lý do; nhớ thứ tự khi dùng chất tẩy da chết hoặc chất làm mới da, và da chịu được không.");
    lines.push("So ảnh cùng ánh sáng/góc trước khi kết luận “tiến triển”.");
  }
  if (s.goal && s.goal !== "unsure") {
    lines.push(`Mục tiêu: ${s.goal} — bạn đồng hành AI sẽ ưu tiên giải thích “vì sao” trước “dùng gì”.`);
  }
  return lines.slice(0, 6);
}
