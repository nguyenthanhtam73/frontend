"use client";

import { useLocale } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

import { V3ConcernsScreen } from "@/components/onboarding/v3/v3-concerns-screen";
import { V3GoalScreen } from "@/components/onboarding/v3/v3-goal-screen";
import { V3PreviewPlaceholder } from "@/components/onboarding/v3/v3-preview-placeholder";
import { V3SkinTypeScreen } from "@/components/onboarding/v3/v3-skin-type-screen";
import { createV3PreviewState, type V3PreviewState } from "@/lib/onboarding/v3/preview-state";
import type { V3ConcernId, V3GoalId, V3SkinTypeId } from "@/lib/onboarding/v3/types";
import { V3_CONCERN_IDS, V3_GOAL_IDS, V3_SKIN_TYPE_IDS } from "@/lib/onboarding/v3/types";

type ScreenId = "goal" | "concerns" | "skin-type" | "placeholder";

function parseScreen(value: string | null): ScreenId {
  if (value === "concerns") return "concerns";
  if (value === "skin-type") return "skin-type";
  if (value === "placeholder") return "placeholder";
  return "goal";
}

function isGoalId(value: string): value is V3GoalId {
  return (V3_GOAL_IDS as readonly string[]).includes(value);
}

function isConcernId(value: string): value is V3ConcernId {
  return (V3_CONCERN_IDS as readonly string[]).includes(value);
}

function isSkinTypeId(value: string): value is V3SkinTypeId {
  return (V3_SKIN_TYPE_IDS as readonly string[]).includes(value);
}

function initialFromPick(screen: ScreenId, pick: string | null): Partial<V3PreviewState> {
  if (!pick) return {};
  if (screen === "goal" && isGoalId(pick)) return { goal: pick };
  if (screen === "skin-type" && isSkinTypeId(pick)) return { skinType: pick };
  if (screen === "concerns") {
    const concerns = pick.split(",").filter(isConcernId);
    return { concerns };
  }
  if (screen === "placeholder") return {};
  return {};
}

export function OnboardingV3Preview() {
  const locale = useLocale();
  const searchParams = useSearchParams();
  const urlScreen = parseScreen(searchParams.get("screen"));
  const pick = searchParams.get("pick");

  const seed = useMemo(() => createV3PreviewState(initialFromPick(urlScreen, pick)), [urlScreen, pick]);
  const [flowScreen, setFlowScreen] = useState<ScreenId>(urlScreen);
  const [answers, setAnswers] = useState<V3PreviewState>(seed);

  useEffect(() => {
    document.body.setAttribute("data-onboarding-v3-preview", "1");
    return () => document.body.removeAttribute("data-onboarding-v3-preview");
  }, []);

  useEffect(() => {
    setFlowScreen(urlScreen);
    setAnswers(seed);
  }, [urlScreen, seed]);

  const goNextAfterSkin = () => setFlowScreen("placeholder");

  if (flowScreen === "goal") {
    return (
      <V3GoalScreen
        locale={locale}
        value={answers.goal}
        onChange={(goal) => setAnswers((prev) => ({ ...prev, goal }))}
        onContinue={() => setFlowScreen("concerns")}
      />
    );
  }

  if (flowScreen === "concerns") {
    return (
      <V3ConcernsScreen
        locale={locale}
        value={answers.concerns}
        onChange={(concerns) => setAnswers((prev) => ({ ...prev, concerns }))}
        onBack={() => setFlowScreen("goal")}
        onContinue={() => setFlowScreen("skin-type")}
      />
    );
  }

  if (flowScreen === "skin-type") {
    return (
      <V3SkinTypeScreen
        locale={locale}
        value={answers.skinType}
        onChange={(skinType) => setAnswers((prev) => ({ ...prev, skinType }))}
        onBack={() => setFlowScreen("concerns")}
        onContinue={goNextAfterSkin}
        onPreferAiGuess={goNextAfterSkin}
      />
    );
  }

  return <V3PreviewPlaceholder onBack={() => setFlowScreen("skin-type")} />;
}