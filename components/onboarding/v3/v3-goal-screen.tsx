"use client";

import { useTranslations } from "next-intl";

import { V3GoalIcon } from "@/components/onboarding/v3/v3-icons";
import { V3SelectedBadge, V3Shell } from "@/components/onboarding/v3/v3-shell";
import { V3_GOAL_IDS, type V3GoalId } from "@/lib/onboarding/v3/types";
import { cn } from "@/lib/utils";

const CARD_BG: Record<V3GoalId, string> = {
  glow: "bg-[#FFF4D6]",
  clear_acne: "bg-[#FDE7EC]",
  even_tone: "bg-[#EEE9FD]",
  barrier: "bg-[#DFF5EC]",
};

export function V3GoalScreen({
  locale,
  value,
  onChange,
  onContinue,
}: {
  locale: string;
  value: V3GoalId | null;
  onChange: (goal: V3GoalId) => void;
  onContinue: () => void;
}) {
  const t = useTranslations("onboarding.v3");

  return (
    <V3Shell
      locale={locale}
      step={1}
      showBack={false}
      bubbleText={t("goal.bubble")}
      title={t("goal.title")}
      subtitle={t("goal.subtitle")}
      primaryLabel={t("continue")}
      primaryDisabled={value == null}
      onPrimary={onContinue}
    >
      <div
        className="grid h-full min-h-0 flex-1 grid-cols-2 grid-rows-2 gap-3.5"
        role="listbox"
        aria-label={t("goal.title")}
        data-testid="onboarding-v3-goal-grid"
      >
        {V3_GOAL_IDS.map((id) => {
          const selected = value === id;
          return (
            <button
              key={id}
              type="button"
              role="option"
              aria-selected={selected}
              data-testid={`onboarding-v3-goal-${id}`}
              className={cn(
                "relative flex h-full min-h-0 flex-col items-center justify-center gap-2 rounded-3xl border-[2.5px] p-3 shadow-[0_8px_20px_rgba(15,63,59,.08)] transition",
                CARD_BG[id],
                selected
                  ? "border-[#0F766E] shadow-[0_0_0_4px_rgba(20,184,166,.20)]"
                  : "border-white/90",
              )}
              onClick={() => onChange(id)}
            >
              {selected ? <V3SelectedBadge /> : null}
              <span className="flex h-[92px] w-[92px] items-center justify-center rounded-full bg-white shadow-inner">
                <V3GoalIcon id={id} className="h-[72px] w-[72px]" />
              </span>
              <span
                className={cn(
                  "text-[21px] font-extrabold leading-tight text-teal-950",
                  selected && "text-[#0F5F58]",
                )}
              >
                {t(`goal.options.${id}`)}
              </span>
            </button>
          );
        })}
      </div>
    </V3Shell>
  );
}