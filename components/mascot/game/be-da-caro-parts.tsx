"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";

import { BeDaFigure } from "@/components/mascot/be-da-figure";
import { companionView, type CompanionGender } from "@/lib/mascot/game/companion";
import { gameDress, type GameLook } from "@/lib/mascot/game/look";

/** A head-and-shoulders Bé Da in the look the server sent. */
export function CaroAvatar({
  locale,
  gender,
  look,
  className,
}: {
  locale: string;
  gender: CompanionGender;
  look: GameLook;
  className?: string;
}) {
  return (
    <span className={className ? `beda-caro-avatar ${className}` : "beda-caro-avatar"} data-gender={gender} aria-hidden>
      <BeDaFigure view={companionView(gender)} locale={locale} dress={gameDress(look)} imageLoading="lazy" crowd />
    </span>
  );
}

export function CoinIcon({ className = "beda-caro-coin" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden>
      <circle cx="12" cy="12" r="10.5" fill="#F5C242" stroke="#B88121" strokeWidth="1.6" />
      <circle cx="12" cy="12" r="6.8" fill="#FFD96B" stroke="#D99A2B" strokeWidth="1.2" />
      <rect x="9.4" y="9.4" width="5.2" height="5.2" rx="1" fill="#C98F22" stroke="#9A6A12" strokeWidth="1" />
      <path d="M6 8 q2 -3.5 5.5 -4" stroke="#FFF3C4" strokeWidth="1.6" strokeLinecap="round" fill="none" />
    </svg>
  );
}

export function CrownIcon({ className = "beda-caro-crown" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 18" aria-hidden>
      <path
        d="M2 15 L1 4 L7 9 L12 1 L17 9 L23 4 L22 15 Z"
        fill="#F5C242"
        stroke="#9A6A12"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <path d="M3 15.5 H21" stroke="#9A6A12" strokeWidth="2" strokeLinecap="round" />
      <circle cx="12" cy="10.6" r="1.7" fill="#F0655C" />
    </svg>
  );
}

export function CaroChallengeButton({ onClick }: { onClick: () => void }) {
  const t = useTranslations("mascot");
  return (
    <button type="button" className="beda-caro-challenge" data-testid="beda-caro-challenge" onClick={onClick}>
      <CoinIcon />
      {t("game.caro.action")}
    </button>
  );
}

/** The golden crown a Boss win holds in the lobby until the day ends. */
export function CaroCrownBadge() {
  const t = useTranslations("mascot");
  return (
    <span className="beda-caro-crown-badge" data-testid="beda-caro-crown" title={t("game.caro.crown")}>
      <CrownIcon />
    </span>
  );
}

/** Ticks while `until` is ahead. Returns milliseconds left, never below 0. */
export function useCountdown(until: number | null, stepMs = 250): number {
  const [clock, setClock] = useState(() => ({ until, now: Date.now() }));
  // A new deadline needs a fresh clock before it is painted, or it shows extra seconds.
  if (clock.until !== until) setClock({ until, now: Date.now() });
  useEffect(() => {
    if (until == null) return;
    const timer = setInterval(() => {
      const now = Date.now();
      setClock({ until, now });
      if (now >= until) clearInterval(timer);
    }, stepMs);
    return () => clearInterval(timer);
  }, [until, stepMs]);
  return until == null ? 0 : Math.max(0, until - clock.now);
}
