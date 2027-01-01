"use client";

import { useLocale, useTranslations } from "next-intl";

import { V3Shell } from "@/components/onboarding/v3/v3-shell";

export function V3PreviewPlaceholder({ onBack }: { onBack: () => void }) {
  const locale = useLocale();
  const t = useTranslations("onboarding.v3");

  return (
    <V3Shell
      locale={locale}
      step={4}
      showBack
      onBack={onBack}
      bubbleText={t("preview.placeholderBubble")}
      title={t("preview.placeholderTitle")}
      subtitle={t("preview.placeholderSubtitle")}
      primaryLabel={t("continue")}
      primaryDisabled
      onPrimary={() => undefined}
    >
      <p className="flex flex-1 items-center justify-center px-4 text-center text-[15px] font-semibold text-slate-700">
        {t("preview.placeholderBody")}
      </p>
    </V3Shell>
  );
}