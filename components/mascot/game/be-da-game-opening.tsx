"use client";

import { useId } from "react";
import { useTranslations } from "next-intl";

type Props = {
  /** Wrapper test id (gate wait, draw wait, mascot bridge). */
  testId: string;
  className?: string;
  /** `mascot` message key for the status line (default `game.opening`). */
  messageKey?: "game.opening" | "game.lobbyEntering" | "game.spaEnteringWarm" | "game.spaEntering";
  retry?: boolean;
  onRetry?: () => void;
  retryTestId?: string;
};

/** Shared “Đang mở Bé Da…” shell for the gate, Pixi draw wait, and mascot gender bridge. */
export function BeDaGameOpening({
  testId,
  className = "beda-gate-wait",
  messageKey = "game.opening",
  retry = false,
  onRetry,
  retryTestId = "beda-gate-retry",
}: Props) {
  const t = useTranslations("mascot");
  const glowId = useId().replace(/:/g, "");
  const label = t(messageKey);
  return (
    <div className={className} data-testid={testId} data-retry={retry ? "1" : "0"}>
      <div className="beda-gate-card" data-testid="beda-gate-card">
        <div className="beda-gate-emblem" data-testid="beda-gate-emblem" aria-hidden>
          <svg viewBox="0 0 64 64" className="beda-gate-emblem-svg">
            <defs>
              <radialGradient id={`beda-gate-glow-${glowId}`} cx="40%" cy="32%" r="68%">
                <stop offset="0%" stopColor="#fff8f4" stopOpacity="0.95" />
                <stop offset="55%" stopColor="#ffd8e8" stopOpacity="0.72" />
                <stop offset="100%" stopColor="#f5a8c4" stopOpacity="0.35" />
              </radialGradient>
            </defs>
            <circle cx="32" cy="32" r="26" fill={`url(#beda-gate-glow-${glowId})`} opacity="0.92" />
            <path
              d="M32 14c-6 8-14 14-14 24a14 14 0 0 0 28 0c0-10-8-16-14-24z"
              fill="#fffaf7"
              stroke="#f2b8d0"
              strokeWidth="1.2"
            />
            <circle cx="32" cy="38" r="4.2" fill="#e891b4" opacity="0.55" />
            <path
              d="M20 20l4 4M44 20l-4 4M18 42l5-3M46 42l-5-3"
              stroke="#ffeef6"
              strokeWidth="2"
              strokeLinecap="round"
              opacity="0.9"
            />
          </svg>
        </div>
        <p className="beda-gate-label">{label}</p>
        <div
          className="beda-gate-progress"
          role="progressbar"
          aria-label={label}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <span className="beda-gate-progress-fill" />
        </div>
        <span className="beda-gate-dots" aria-hidden>
          <i />
          <i />
          <i />
        </span>
      </div>
      {retry && onRetry ? (
        <button type="button" className="beda-gate-retry" data-testid={retryTestId} onClick={onRetry}>
          {t("game.tryAgain")}
        </button>
      ) : null}
    </div>
  );
}