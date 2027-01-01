"use client";

import { Sparkles } from "lucide-react";
import { useTranslations } from "next-intl";

import { V3SkinTypeIcon } from "@/components/onboarding/v3/v3-icons";
import { V3SelectedBadge, V3Shell } from "@/components/onboarding/v3/v3-shell";
import { V3_SKIN_TYPE_IDS, type V3SkinTypeId } from "@/lib/onboarding/v3/types";
import { cn } from "@/lib/utils";

const ROW_BG: Record<Exclude<V3SkinTypeId, "prefer_not">, string> = {
  oily: "bg-[#E3F1FD]",
  dry: "bg-[#FFE9DA]",
  combo: "bg-[#DFF5EC]",
  normal: "bg-[#FFF4D6]",
  sensitive: "bg-[#FDE7EC]",
};

const PICKABLE_TYPES = V3_SKIN_TYPE_IDS.filter((id) => id !== "prefer_not") as Exclude<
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
      <div className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-hidden" data-testid="onboarding-v3-skin-type-list">
        {PICKABLE_TYPES.map((id) => {
          const selected = value === id;
          return (
            <button
              key={id}
              type="button"
              data-testid={`onboarding-v3-skin-${id}`}
              className={cn(
                "relative flex min-h-16 shrink-0 items-center gap-3 rounded-[22px] border-[2.5px] px-3 py-2 text-left shadow-[0_6px_16px_rgba(15,63,59,.06)]",
                ROW_BG[id],
                selected
                  ? "border-[#0F766E] shadow-[0_0_0_4px_rgba(20,184,166,.20)]"
                  : "border-white/90",
              )}
              onClick={() => onChange(id)}
            >
              {selected ? <V3SelectedBadge /> : null}
              <span className="flex h-[62px] w-[62px] shrink-0 items-center justify-center rounded-full bg-white">
                <V3SkinTypeIcon id={id} className="h-[52px] w-[52px]" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-lg font-extrabold text-teal-950">
                  {t(`skinType.options.${id}.name`)}
                </span>
                <span className="block text-[15px] font-semibold text-slate-700">
                  {t(`skinType.options.${id}.hint`)}
                </span>
              </span>
              <span
                className={cn(
                  "ml-1 h-[26px] w-[26px] shrink-0 rounded-full border-2 border-[#C9D3D1] bg-white",
                  selected && "border-transparent bg-transparent",
                )}
                aria-hidden
              />
            </button>
          );
        })}
      </div>
      <button
        type="button"
        data-testid="onboarding-v3-skin-prefer-ai"
        data-selected={value === "prefer_not" ? "true" : undefined}
        className={cn(
          "mt-2 flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl px-3 text-[15px] font-extrabold text-[#0F766E] underline underline-offset-2",
          value === "prefer_not" && "ring-2 ring-[#14B8A6]/40",
        )}
        onClick={pickPreferNot}
      >
        <Sparkles className="size-4 shrink-0" aria-hidden />
        {t("skinType.preferAi")}
      </button>
    </V3Shell>
  );
}