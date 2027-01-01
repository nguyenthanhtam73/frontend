"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";

import { V3ConcernIcon } from "@/components/onboarding/v3/v3-face-icons";
import { V3SelectedBadge, V3Shell } from "@/components/onboarding/v3/v3-shell";
import { toggleV3Concern } from "@/lib/onboarding/v3/concerns-selection";
import { V3_CONCERN_IDS, V3_MAX_CONCERNS, type V3ConcernId } from "@/lib/onboarding/v3/types";
import { cn } from "@/lib/utils";

const CARD_BG: Record<V3ConcernId, string> = {
  acne: "bg-[#FDE7EC]",
  hyperpigmentation: "bg-[#FFE9DA]",
  large_pores: "bg-[#E3F1FD]",
  dryness: "bg-[#FFF4D6]",
  redness: "bg-[#FDE7EC]",
  oiliness: "bg-[#E3F1FD]",
};

export function V3ConcernsScreen({
  locale,
  value,
  onChange,
  onBack,
  onContinue,
}: {
  locale: string;
  value: V3ConcernId[];
  onChange: (concerns: V3ConcernId[]) => void;
  onBack: () => void;
  onContinue: () => void;
}) {
  const t = useTranslations("onboarding.v3");
  const [shake, setShake] = useState(false);

  return (
    <V3Shell
      step={2}
      showBack
      onBack={onBack}
      locale={locale}
      bubbleText={t("concerns.bubble")}
      title={t("concerns.title")}
      primaryLabel={t("continue")}
      primaryDisabled={value.length === 0}
      onPrimary={onContinue}
    >
      <p
        className="mx-auto mb-2 inline-flex rounded-full bg-white px-4 py-1.5 text-[15px] font-extrabold text-[#0F766E] shadow-sm dark:bg-[#1a2f2c] dark:text-teal-300"
        data-testid="onboarding-v3-concerns-counter"
      >
        {t("concerns.counter", { count: value.length, max: V3_MAX_CONCERNS })}
      </p>
      <div
        className={cn(
          "grid flex-1 grid-cols-2 gap-3 content-center",
          shake && "animate-[v3-shake_0.35s_ease-in-out]",
        )}
        role="group"
        aria-label={t("concerns.title")}
        data-testid="onboarding-v3-concerns-grid"
      >
        {V3_CONCERN_IDS.map((id) => {
          const selected = value.includes(id);
          return (
            <button
              key={id}
              type="button"
              aria-pressed={selected}
              data-testid={`onboarding-v3-concern-${id}`}
              className={cn(
                "relative flex flex-col items-center justify-center gap-1.5 rounded-3xl border-[2.5px] px-2 py-3 shadow-[0_6px_16px_rgba(15,63,59,.07)]",
                CARD_BG[id],
                selected
                  ? "border-[#0F766E] shadow-[0_0_0_4px_rgba(20,184,166,.20)]"
                  : "border-white/90",
              )}
              onClick={() => {
                const { next, rejected } = toggleV3Concern(value, id);
                if (rejected) {
                  setShake(true);
                  window.setTimeout(() => setShake(false), 400);
                  return;
                }
                onChange(next);
              }}
            >
              {selected ? <V3SelectedBadge /> : null}
              <span className="flex h-[68px] w-[68px] items-center justify-center rounded-full bg-white">
                <V3ConcernIcon id={id} />
              </span>
              <span className="text-lg font-extrabold text-[#0F3F3B] dark:text-teal-50">
                {t(`concerns.options.${id}`)}
              </span>
            </button>
          );
        })}
      </div>
    </V3Shell>
  );
}