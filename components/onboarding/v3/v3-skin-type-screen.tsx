"use client";

import { Sparkles } from "lucide-react";
import { useTranslations } from "next-intl";

import { V3SkinTypeIcon } from "@/components/onboarding/v3/v3-icons";
import { V3SelectedBadge, V3Shell } from "@/components/onboarding/v3/v3-shell";
import { V3_ONBOARDING_SCROLL_AREA_CLASS } from "@/lib/onboarding/v3/viewport-layout";
import { V3_SKIN_TYPE_IDS, type V3SkinTypeId } from "@/lib/onboarding/v3/types";
import { cn } from "@/lib/utils";

const ROW_BG: Record<Exclude<V3SkinTypeId, "prefer_not">, string> = {
  oily: "bg-[#E3F1FD]",
  dry: "bg-[#FFE9DA]",
  combo: "bg-[#DFF5EC]",
  normal: "bg-[#FFF4D6]",
  sensitive: "bg-[#FDE7EC]",
};

export const V3_PICKABLE_SKIN_TYPES = V3_SKIN_TYPE_IDS.filter((id) => id !== "prefer_not") as Exclude<
  V3SkinTypeId,
  "prefer_not"
>[];

export function V3SkinTypeScreen({
  locale,
  value,
  onChange,
  onBack,
  onContinue,
  onPreferAiGuess,
}: {
  locale: string;
  value: V3SkinTypeId | null;
  onChange: (skinType: V3SkinTypeId) => void;
  onBack: () => void;
  onContinue: () => void;
  onPreferAiGuess: () => void;
}) {
  const t = useTranslations("onboarding.v3");

  const pickPreferNot = () => {
    onChange("prefer_not");
    onPreferAiGuess();
  };

  return (
    <V3Shell
      locale={locale}
      step={3}
      showBack
      onBack={onBack}
      bubbleText={t("skinType.bubble")}
      title={t("skinType.title")}
      subtitle={t("skinType.subtitle")}
      primaryLabel={t("continue")}
      primaryDisabled={value == null || value === "prefer_not"}
      onPrimary={onContinue}
    >
      <div className={cn(V3_ONBOARDING_SCROLL_AREA_CLASS, "onboarding-v3-skin-stack gap-1.5")}>
        <div
          className="onboarding-v3-skin-type-list flex min-h-0 flex-1 flex-col gap-1.5"
          data-testid="onboarding-v3-skin-type-list"
        >
          {V3_PICKABLE_SKIN_TYPES.map((id) => {
            const selected = value === id;
            return (
              <button
                key={id}
                type="button"
                data-testid={`onboarding-v3-skin-${id}`}
                className={cn(
                  "onboarding-v3-skin-row relative flex min-h-[52px] flex-1 items-center gap-2 rounded-[20px] border-[2.5px] px-2.5 py-1.5 text-left shadow-[0_6px_16px_rgba(15,63,59,.06)]",
                  ROW_BG[id],
                  selected
                    ? "border-[#0F766E] shadow-[0_0_0_4px_rgba(20,184,166,.20)]"
                    : "border-white/90",
                )}
                onClick={() => onChange(id)}
              >
                <span className="onboarding-v3-skin-icon flex shrink-0 items-center justify-center rounded-full bg-white">
                  <V3SkinTypeIcon id={id} className="onboarding-v3-skin-icon-img" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="onboarding-v3-skin-name block font-extrabold text-teal-950">
                    {t(`skinType.options.${id}.name`)}
                  </span>
                  <span className="onboarding-v3-skin-hint block font-semibold text-slate-700">
                    {t(`skinType.options.${id}.hint`)}
                  </span>
                </span>
                <span className="relative ml-0.5 flex shrink-0 items-center justify-center">
                  {selected ? (
                    <V3SelectedBadge placement="inline" />
                  ) : (
                    <span
                      className="h-[26px] w-[26px] rounded-full border-2 border-[#C9D3D1] bg-white"
                      aria-hidden
                    />
                  )}
                </span>
              </button>
            );
          })}
        </div>
        <button
          type="button"
          data-testid="onboarding-v3-skin-prefer-ai"
          data-selected={value === "prefer_not" ? "true" : undefined}
          className={cn(
            "onboarding-v3-skin-prefer-ai flex min-h-11 w-full shrink-0 items-center justify-center gap-1.5 rounded-xl px-2 text-[15px] font-extrabold text-[#0F766E] underline underline-offset-2",
            value === "prefer_not" && "ring-2 ring-[#14B8A6]/40",
          )}
          onClick={pickPreferNot}
        >
          <Sparkles className="size-4 shrink-0" aria-hidden />
          {t("skinType.preferAi")}
        </button>
      </div>
    </V3Shell>
  );
}