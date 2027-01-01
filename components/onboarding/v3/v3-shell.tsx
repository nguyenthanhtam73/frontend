"use client";

import { ChevronLeft } from "lucide-react";
import { useTranslations } from "next-intl";

import { BeDaFigure } from "@/components/mascot/be-da-figure";
import { resolveBeDaView, defaultSnapshot, parseMascot } from "@/lib/mascot/model";
import { cn } from "@/lib/utils";

function guideBeDaView(locale: string) {
  return resolveBeDaView({
    snapshot: parseMascot({
      mood: "happy",
      missed_days: 0,
      loadout: {
        body: "body_chibi",
        hair: "hair_sleep_buns",
        outfit: "outfit_cozy_pajamas",
      },
    }),
    missedDays: 0,
    sessionHappy: true,
    locale,
  });
}

export function V3Shell({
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
  locale,
}: {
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
  locale: string;
}) {
  const t = useTranslations("onboarding.v3");
  const progress = Math.round((step / totalSteps) * 100);
  const beDa = guideBeDaView(locale);

  return (
    <div
      className="onboarding-v3-shell flex h-[100dvh] w-full flex-col overflow-hidden px-5 pb-[18px] pt-3 text-[#0F3F3B] dark:text-[#E8F5F2]"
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
        <div className="w-11 shrink-0">
          {showBack ? (
            <button
              type="button"
              aria-label={t("back")}
              data-testid="onboarding-v3-back"
              className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white shadow-[0_4px_14px_rgba(15,95,88,.12)] dark:bg-[#1a2f2c]"
              onClick={onBack}
            >
              <ChevronLeft className="size-5 text-[#0F5F58]" strokeWidth={2.5} />
            </button>
          ) : null}
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/brand/dadiary-logo.svg"
          alt="DaDiary"
          width={34}
          height={34}
          className="h-[34px] w-[34px] shrink-0 rounded-lg"
        />
        <div className="relative mx-1 h-2 min-w-0 flex-1 rounded-full bg-white/90 p-px dark:bg-white/10">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#0F766E] to-[#14B8A6]"
            style={{ width: `${progress}%` }}
            data-testid="onboarding-v3-progress"
          />
          <div className="pointer-events-none absolute inset-[3px] rounded-full border border-[#DCEBE8]/80 dark:border-[#DCEBE8]/30" />
        </div>
        <span className="shrink-0 text-sm font-extrabold text-[#0F766E] dark:text-teal-300">
          {step}/{totalSteps}
        </span>
      </header>

      <div className="mt-2 flex shrink-0 items-end gap-2">
        <p className="h-[76px] w-[76px] shrink-0" aria-hidden>
          <BeDaFigure view={beDa} locale={locale} className="h-[76px] w-[76px]" imageLoading="eager" />
        </p>
        <div className="relative min-w-0 flex-1 rounded-[18px] border-[1.5px] border-[#D7EFE9] bg-white px-4 py-2.5 text-base font-extrabold leading-snug text-[#0F5F58] shadow-[0_6px_18px_rgba(15,95,88,.08)] dark:border-teal-800 dark:bg-[#1a2f2c] dark:text-teal-50">
          <span
            className="absolute -left-1.5 bottom-4 h-3 w-3 rotate-45 border-b-[1.5px] border-l-[1.5px] border-[#D7EFE9] bg-white dark:border-teal-800 dark:bg-[#1a2f2c]"
            aria-hidden
          />
          <p data-testid="onboarding-v3-bubble">{bubbleText}</p>
        </div>
      </div>

      <div className="mt-3 flex min-h-0 flex-1 flex-col items-center text-center">
        <h1 className="text-[26px] font-extrabold leading-tight text-[#0F3F3B] dark:text-teal-50">
          {title}
        </h1>
        {subtitle ? (
          <p className="mt-1 text-[15px] font-semibold text-[#5B7A76] dark:text-teal-200/80">{subtitle}</p>
        ) : null}
        <div className="mt-3 flex w-full min-h-0 flex-1 flex-col">{children}</div>
      </div>

      <button
        type="button"
        data-testid="onboarding-v3-primary"
        disabled={primaryDisabled}
        onClick={onPrimary}
        className={cn(
          "mt-2 h-14 w-full shrink-0 rounded-[20px] text-lg font-extrabold text-white shadow-[0_10px_24px_rgba(15,118,110,.28)] transition",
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

export function V3SelectedBadge() {
  return (
    <span
      className="absolute -right-1 -top-1 flex h-7 w-7 items-center justify-center rounded-full bg-[#0F766E] text-white shadow-[0_0_0_3px_white]"
      aria-hidden
    >
      <svg viewBox="0 0 16 16" className="h-4 w-4" fill="none">
        <path d="M3 8.5 L6.5 12 L13 4" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  );
}