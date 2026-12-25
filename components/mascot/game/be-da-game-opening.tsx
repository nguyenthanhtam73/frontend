"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { useTranslations } from "next-intl";

import { BEDA_LOADING_ART, BEDA_LOADING_VIEWBOX } from "@/lib/mascot/game/loading-art";
import { createBeDaLoadingSession, fillLoadingBar, joinLoadingBar } from "@/lib/mascot/game/loading-progress";
import { readLastMascotGender } from "@/lib/mascot/game/mascot-gender-cache";
import type { BeDaGender } from "@/lib/mascot/model";

export type BeDaLoadingMessage =
  | "game.opening"
  | "game.lobbyEntering"
  | "game.spaEnteringWarm"
  | "game.spaEntering";

export const BEDA_LOADING_FADE_MS = 320;
export const BEDA_LOADING_TIP_MS = 4500;
export const BEDA_LOADING_TIPS = [
  "spf",
  "gentle",
  "water",
  "sleep",
  "cleanse",
  "consistent",
  "wave",
  "walk",
] as const;

/** First tip per destination, so the server and the client print the same line. */
const FIRST_TIP: Record<BeDaLoadingMessage, number> = {
  "game.opening": 0,
  "game.lobbyEntering": 6,
  "game.spaEnteringWarm": 5,
  "game.spaEntering": 5,
};

/** x/y in percent of the screen, size in px. Fixed so nothing jumps between renders. */
const SPARKS = [
  { x: 8, y: 10, size: 16, delay: 0, kind: "star" },
  { x: 22, y: 22, size: 46, delay: 1.4, kind: "bokeh" },
  { x: 38, y: 7, size: 8, delay: 0.7, kind: "dot" },
  { x: 63, y: 13, size: 12, delay: 2.1, kind: "star" },
  { x: 86, y: 26, size: 62, delay: 0.4, kind: "bokeh" },
  { x: 93, y: 45, size: 14, delay: 1.1, kind: "star" },
  { x: 6, y: 42, size: 10, delay: 1.8, kind: "dot" },
  { x: 14, y: 62, size: 70, delay: 2.6, kind: "bokeh" },
  { x: 81, y: 64, size: 9, delay: 0.2, kind: "dot" },
  { x: 90, y: 78, size: 40, delay: 1.6, kind: "bokeh" },
  { x: 10, y: 83, size: 13, delay: 0.9, kind: "star" },
  { x: 73, y: 90, size: 11, delay: 2.4, kind: "star" },
  { x: 31, y: 92, size: 7, delay: 1.3, kind: "dot" },
  { x: 74, y: 38, size: 8, delay: 3, kind: "dot" },
  { x: 25, y: 35, size: 11, delay: 2.8, kind: "star" },
] as const;

type Props = {
  testId: string;
  /** `mascot` message key for the status line (default `game.opening`). */
  messageKey?: BeDaLoadingMessage;
  /** Turning this off fades the screen out, then removes it. */
  open?: boolean;
  /**
   * Which Bé Da to draw. `null` means the account's gender is still unknown, so
   * both appear. Leave unset before the account loads to use the last one seen here.
   */
  gender?: BeDaGender | null;
  /** In-game callers sit inside stacking contexts and must escape to `<body>`. */
  portal?: boolean;
  /** Draws over another loading screen that is already up. */
  topmost?: boolean;
  retry?: boolean;
  onRetry?: () => void;
  retryTestId?: string;
};

/** Full-screen loading screen shared by every Bé Da scene change. */
export function BeDaGameOpening({ open = true, ...props }: Props) {
  const mounted = useLingering(open, BEDA_LOADING_FADE_MS);
  if (!mounted) return null;
  return <LoadingScreen {...props} leaving={!open} />;
}

function useLingering(open: boolean, ms: number): boolean {
  const [lingering, setLingering] = useState(open);
  if (open && !lingering) setLingering(true);
  useEffect(() => {
    if (open || !lingering) return;
    const timer = window.setTimeout(() => setLingering(false), ms);
    return () => window.clearTimeout(timer);
  }, [open, lingering, ms]);
  return open || lingering;
}

const subscribeNever = () => () => {};

function LoadingScreen({
  testId,
  messageKey = "game.opening",
  gender,
  portal = false,
  topmost = false,
  retry = false,
  onRetry,
  retryTestId = "beda-gate-retry",
  leaving,
}: Omit<Props, "open"> & { leaving: boolean }) {
  const t = useTranslations("mascot");
  const label = t(messageKey);
  const rootRef = useRef<HTMLDivElement>(null);
  const inBrowser = useSyncExternalStore(subscribeNever, () => true, () => false);
  const lastSeen = useSyncExternalStore(
    subscribeNever,
    () => readLastMascotGender(window.localStorage),
    () => undefined,
  );
  const shown = gender === undefined ? lastSeen : gender;
  const [tipStep, setTipStep] = useState(0);
  useEffect(() => {
    const timer = window.setInterval(() => setTipStep((step) => step + 1), BEDA_LOADING_TIP_MS);
    return () => window.clearInterval(timer);
  }, []);
  const tip = BEDA_LOADING_TIPS[(FIRST_TIP[messageKey] + tipStep) % BEDA_LOADING_TIPS.length]!;
  useLoadingProgress(rootRef, leaving);

  const screen = (
    <div
      ref={rootRef}
      className={["beda-loading", leaving ? "is-leaving" : "", topmost ? "is-topmost" : ""].filter(Boolean).join(" ")}
      data-testid={testId}
      data-retry={retry ? "1" : "0"}
      data-leaving={leaving ? "1" : "0"}
      aria-hidden={leaving || undefined}
      // Portaled screens still bubble to the room in React. A tap here is not a tap on the floor.
      onClick={(event) => event.stopPropagation()}
    >
      <div className="beda-loading-backdrop" aria-hidden>
        <i className="beda-loading-moon" />
        {SPARKS.map((spark) => (
          <i
            key={`${spark.x}-${spark.y}`}
            className={`beda-loading-spark is-${spark.kind}`}
            style={{
              left: `${spark.x}%`,
              top: `${spark.y}%`,
              width: spark.size,
              height: spark.size,
              animationDelay: `${spark.delay}s`,
            }}
          />
        ))}
        <i className="beda-loading-hill is-back" />
        <i className="beda-loading-hill is-front" />
      </div>
      <div className="beda-loading-body">
        <p className="beda-loading-brand">
          <BrandGlyph />
          DaDiary
        </p>
        <div className="beda-loading-stage" data-testid="beda-loading-mascot" data-gender={shown === null ? "both" : shown} aria-hidden>
          <span className="beda-loading-halo" />
          <div className="beda-loading-cast">
            {shown === undefined ? null : (shown === null ? (["female", "male"] as const) : [shown]).map((who) => (
              <Mascot key={who} gender={who} />
            ))}
          </div>
        </div>
        <p className="beda-loading-label" role="status">
          {label}
        </p>
        <div className="beda-loading-bar" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100}>
          <span className="beda-loading-fill" />
        </div>
        <p className="beda-loading-tip" data-testid="beda-loading-tip" data-tip={tip}>
          <strong>{t("game.loadingTipLabel")}</strong> {t(`game.loadingTips.${tip}`)}
        </p>
        {retry && onRetry ? (
          <button type="button" className="beda-loading-retry" data-testid={retryTestId} onClick={onRetry}>
            {t("game.tryAgain")}
          </button>
        ) : null}
      </div>
    </div>
  );

  return portal && inBrowser ? createPortal(screen, document.body) : screen;
}

function Mascot({ gender }: { gender: BeDaGender }) {
  const id = `bdl${useId().replace(/[^a-zA-Z0-9]/g, "")}-`;
  return (
    <span className="beda-loading-friend">
      <span className="beda-loading-shadow" />
      <svg
        className="beda-loading-figure"
        viewBox={BEDA_LOADING_VIEWBOX}
        // Same root default as the source files. Without it open strokes fill black.
        fill="none"
        data-gender={gender}
        focusable="false"
        dangerouslySetInnerHTML={{ __html: BEDA_LOADING_ART[gender].replaceAll("{id}", id) }}
      />
    </span>
  );
}

function BrandGlyph() {
  return (
    <svg viewBox="0 0 32 32" aria-hidden>
      <rect x="1" y="1" width="30" height="30" rx="9" fill="#9DD7D4" />
      <path
        d="M11 21V13a3 3 0 0 1 3-3h4a3 3 0 0 1 3 3v1.5M21 17.5V19a3 3 0 0 1-3 3h-4"
        fill="none"
        stroke="#fff"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="22" cy="14" r="1.6" fill="#fff" />
    </svg>
  );
}

const loadingSession = createBeDaLoadingSession();

/** Keeps the bar moving forward across screens, and fills it when the wait is over. */
function useLoadingProgress(ref: { readonly current: HTMLDivElement | null }, leaving: boolean) {
  useLayoutEffect(() => {
    if (!ref.current) return;
    joinLoadingBar(loadingSession, ref.current, performance.now());
    return () => loadingSession.leave(performance.now());
  }, [ref]);
  useLayoutEffect(() => (leaving ? undefined : loadingSession.hold()), [leaving]);
  // Passive, so every screen mounted in the same commit is already counted.
  useEffect(() => {
    if (!leaving) return;
    return loadingSession.whenFinished(() => {
      if (ref.current) fillLoadingBar(ref.current);
    });
  }, [leaving, ref]);
}
