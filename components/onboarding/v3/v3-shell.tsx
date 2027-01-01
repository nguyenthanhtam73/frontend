"use client";

import { ChevronLeft } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo } from "react";

import { BeDaFigure } from "@/components/mascot/be-da-figure";
import { defaultSnapshot, resolveBeDaView } from "@/lib/mascot/model";
import { cn } from "@/lib/utils";

/** Approved mockup is light-only — keep palette fixed even when `html` has `.dark`. */
export function V3ShellBedaBust({ locale }: { locale: string }) {
  const view = useMemo(
    () =>
      resolveBeDaView({
        snapshot: defaultSnapshot(),
        missedDays: 0,
        sessionHappy: true,
        locale,
      }),
    [locale],
  );

  return (
    <div
      className="onboarding-v3-beda-frame relative h-16 w-16 shrink-0 overflow-hidden rounded-full bg-white shadow-[0_4px_14px_rgba(15,95,88,.1)] ring-2 ring-white/80"
      data-testid="onboarding-v3-beda"
      aria-hidden
    >
      <BeDaFigure
        view={view}
        locale={locale}
        draw="character"
        blink
        interactive={false}
        celebrate={false}
        glowCelebrate={false}
        dress={null}
        className="pointer-events-none absolute left-1/2 top-[58%] w-[9.75rem] max-w-none -translate-x-1/2 -translate-y-1/2 [&_[data-slot=fx-yawn]]:hidden"
      />
    </div>
  );
}

export function V3Shell({
  locale,
  step,
  totalSteps = 5,
  showBack,
  onBack,
  bubbleText,
  title,
  subtitle,
  children,
  primaryLabel,
  primaryDisabled,
  onPrimary,
}: {
  locale: string;
  step: number;
  totalSteps?: number;
  showBack: boolean;
  onBack?: () => void;
  bubbleText: string;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  primaryLabel: string;
  primaryDisabled: boolean;
  onPrimary: () => void;
}) {
  const t = useTranslations("onboarding.v3");
  const progress = Math.round((step / totalSteps) * 100);

  return (
    <div
      className="onboarding-v3-shell fixed inset-0 z-40 flex w-full flex-col overflow-hidden px-5 pb-[18px] pt-3 text-[#0F3F3B]"
      data-testid="onboarding-v3-shell"
    >
      <div
        className="pointer-events-none fixed inset-0 -z-10"
        style={{
          background:
            "radial-gradient(120% 80% at 100% 0%, rgba(253,239,242,.85) 0%, transparent 55%), radial-gradient(90% 70% at 0% 100%, rgba(230,247,242,.9) 0%, transparent 50%), linear-gradient(165deg, #E6F7F2 0%, #F8FBFA 45%, #FDEFF2 100%)",
        }}
        aria-hidden
      />
      <header className="flex h-11 shrink-0 items-center gap-2">
        {showBack ? (
          <button
            type="button"
            aria-label={t("back")}
            data-testid="onboarding-v3-back"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white shadow-[0_4px_14px_rgba(15,95,88,.12)]"
            onClick={onBack}
          >
            <ChevronLeft className="size-5 text-[#0F5F58]" strokeWidth={2.5} />
          </button>
        ) : null}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/brand/dadiary-logo.svg"
          alt="DaDiary"
          width={34}
          height={34}
          className="h-[34px] w-[34px] shrink-0 rounded-lg"
        />
        <div className="relative mx-1 h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-white/90">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#0F766E] to-[#14B8A6]"
            style={{ width: `${progress}%` }}
            data-testid="onboarding-v3-progress"
          />
        </div>
        <span className="shrink-0 text-sm font-extrabold text-[#0F766E]">
          {step}/{totalSteps}
        </span>
      </header>

      <div className="mt-2 flex shrink-0 items-end gap-2">
        <V3ShellBedaBust locale={locale} />
        <div className="onboarding-v3-bubble-wrap relative min-w-0 flex-1 rounded-[18px] border-[1.5px] border-[#D7EFE9] bg-white px-4 py-2.5 text-base font-extrabold leading-snug text-[#0F5F58] shadow-[0_6px_18px_rgba(15,95,88,.08)]">
          <span
            className="absolute -left-1.5 bottom-4 h-3 w-3 rotate-45 border-b-[1.5px] border-l-[1.5px] border-[#D7EFE9] bg-white"
            aria-hidden
          />
          <p data-testid="onboarding-v3-bubble">{bubbleText}</p>
        </div>
      </div>

      <div className="mt-3 flex min-h-0 flex-1 flex-col items-center text-center">
        <h1 className="onboarding-v3-title text-[26px] font-extrabold leading-tight text-[#0F3F3B]">{title}</h1>
        {subtitle ? (
          <p className="onboarding-v3-subtitle mt-1 text-[15px] font-semibold text-[#5B7A76]">{subtitle}</p>
        ) : null}
        <div className="mt-3 flex w-full min-h-0 flex-1 flex-col">{children}</div>
      </div>

      <button
        type="button"
        data-testid="onboarding-v3-primary"
        disabled={primaryDisabled}
        onClick={onPrimary}
        className={cn(
          "onboarding-v3-primary mt-2 h-14 w-full shrink-0 rounded-[20px] text-lg font-extrabold text-white shadow-[0_10px_24px_rgba(15,118,110,.28)] transition",
          primaryDisabled
            ? "cursor-not-allowed bg-gradient-to-r from-[#0F766E]/35 to-[#14B8A6]/35 opacity-70"
            : "bg-gradient-to-r from-[#0F766E] to-[#14B8A6] active:scale-[0.99]",
        )}
      >
        {primaryLabel}
      </button>
    </div>
  );
}

export function V3SelectedBadge({ placement = "card" }: { placement?: "card" | "inline" }) {
  const mark = (
    <svg viewBox="0 0 16 16" className="h-4 w-4" fill="none">
      <path d="M3 8.5 L6.5 12 L13 4" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );

  if (placement === "inline") {
    return (
      <span
        className="flex h-[26px] w-[26px] items-center justify-center rounded-full bg-[#0F766E] text-white ring-2 ring-white"
        aria-hidden
      >
        {mark}
      </span>
    );
  }

  return (
    <span
      className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-[#0F766E] text-white ring-2 ring-white"
      aria-hidden
    >
      {mark}
    </span>
  );
}