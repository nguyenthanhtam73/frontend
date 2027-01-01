"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";

import { V3ConcernIcon } from "@/components/onboarding/v3/v3-icons";
import { V3SelectedBadge, V3Shell } from "@/components/onboarding/v3/v3-shell";
import { toggleV3Concern } from "@/lib/onboarding/v3/concerns-selection";
import { V3_ONBOARDING_SCROLL_AREA_CLASS } from "@/lib/onboarding/v3/viewport-layout";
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
      locale={locale}
      step={2}
      showBack
      onBack={onBack}
      bubbleText={t("concerns.bubble")}
      title={t("concerns.title")}
      primaryLabel={t("continue")}
      primaryDisabled={value.length === 0}
      onPrimary={onContinue}
    >
      <div className={cn(V3_ONBOARDING_SCROLL_AREA_CLASS, "onboarding-v3-concerns-scroll gap-2")}>
        <p
          className="mx-auto inline-flex shrink-0 rounded-full bg-white px-4 py-1.5 text-[15px] font-extrabold text-[#0F766E] shadow-sm"
          data-testid="onboarding-v3-concerns-counter"
        >
          {t("concerns.counter", { count: value.length, max: V3_MAX_CONCERNS })}
        </p>
        <div
          className={cn(
            "onboarding-v3-concerns-grid grid min-h-[min(100%,15.5rem)] flex-1 grid-cols-2 grid-rows-3 gap-3",
            shake && "animate-[v3-shake_0.35s_ease-in-out]",
          )}
          style={{ height: "100%" }}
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
                "onboarding-v3-concern-card relative flex h-full min-h-0 flex-col items-center justify-center gap-1.5 rounded-3xl border-[2.5px] px-2 py-2 shadow-[0_6px_16px_rgba(15,63,59,.07)]",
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
              <span className="onboarding-v3-concern-icon-wrap flex items-center justify-center rounded-full bg-white">
                <V3ConcernIcon id={id} className="onboarding-v3-concern-icon" />
              </span>
              <span className="onboarding-v3-concern-label font-extrabold text-teal-950">
                {t(`concerns.options.${id}`)}
              </span>
            </button>
          );
        })}
        </div>
      </div>
    </V3Shell>
  );
}