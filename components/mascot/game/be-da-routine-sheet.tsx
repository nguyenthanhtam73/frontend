"use client";

import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";

import type { CareStep } from "@/components/mascot/game/be-da-game-view";
import { GameIcon } from "@/components/mascot/game/icons";
import {
  isValidQuickPick,
  profileReadyForRoutineCreate,
  quickConcernOptions,
  type QuickSkinPick,
} from "@/lib/mascot/game/beda-routine-create";
import {
  routineSheetLoadFailed,
  routineSheetMayCreate,
} from "@/lib/mascot/game/beda-routine-sheet-ui";
import {
  defaultRoutineSession,
  routineHasSteps,
  sessionProgress,
  sessionSteps,
} from "@/lib/mascot/game/beda-routine-ui";
import { MANUAL_QUICK_SKIN_TYPES } from "@/lib/onboarding/constants";
import { routineAffiliateLink } from "@/lib/routine/affiliate-link";
import { resolveStepDetails, skinTypeFromProfile } from "@/lib/routine/step-details";
import { sessionGate, sessionOpen } from "@/lib/routine/session-window";
import type { SkinProfileResponse } from "@/lib/types/profile";
import type { RoutineDTO } from "@/lib/types/routine";
import type { SkinTypeCard } from "@/lib/stores/onboarding-store";
import type { ManualQuickConcern } from "@/lib/onboarding/constants";

export function BeDaRoutineSheet({
  open,
  locale,
  routine,
  routineLoading,
  routineLoadError,
  profile,
  profileLoading,
  profileLoadError,
  tickError,
  pendingStepIds,
  createLoading,
  createError,
  skinTypeHint,
  onClose,
  onToggleStep,
  onFinishSession,
  onCreate,
  onRetryLoad,
}: {
  open: boolean;
  locale: string;
  routine: RoutineDTO | null | undefined;
  routineLoading?: boolean;
  routineLoadError?: boolean;
  profile: SkinProfileResponse | null | undefined;
  profileLoading?: boolean;
  profileLoadError?: boolean;
  tickError?: string | null;
  pendingStepIds?: ReadonlySet<string>;
  createLoading?: boolean;
  createError?: string | null;
  skinTypeHint?: string | null;
  onClose: () => void;
  onToggleStep: (step: CareStep) => void;
  onFinishSession?: () => void;
  onCreate: (pick?: QuickSkinPick) => void | Promise<void>;
  onRetryLoad?: () => void;
}) {
  const t = useTranslations("mascot");
  const tOnb = useTranslations("onboarding");
  const [session, setSession] = useState(() => defaultRoutineSession());
  const [skinType, setSkinType] = useState<SkinTypeCard | null>(null);
  const [concerns, setConcerns] = useState<ManualQuickConcern[]>([]);

  useEffect(() => {
    if (!open) return;
    setSession(defaultRoutineSession());
    const hint = skinTypeHint?.trim();
    if (hint && (MANUAL_QUICK_SKIN_TYPES as readonly string[]).includes(hint)) {
      setSkinType(hint as SkinTypeCard);
    } else {
      setSkinType(null);
    }
    setConcerns([]);
  }, [open, skinTypeHint]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const hasSteps = routineHasSteps(routine ?? null);
  const steps = useMemo(() => sessionSteps(routine ?? null, session), [routine, session]);
  const progress = sessionProgress(steps);
  const skinTypeForCopy = skinTypeFromProfile(profile) ?? skinType ?? undefined;

  const gate = sessionGate(session);
  const sessionClosed = gate.phase !== "open";
  const sessionNote =
    gate.phase === "early" ? t("game.sessionEarly") : gate.phase === "late" ? t("game.sessionLate") : "";

  const loadFailed = routineSheetLoadFailed({
    routineLoadError,
    profileLoadError,
    routineLoading,
    profileLoading,
  });
  const mayCreate = routineSheetMayCreate({
    routineLoadError,
    profileLoadError,
    routineLoading,
    profileLoading,
  });

  const loadsPending = Boolean(routineLoading || profileLoading);
  const needsProfilePicker =
    !loadsPending && !loadFailed && !hasSteps && !profileReadyForRoutineCreate(profile);

  const showEmptyInvite = !loadsPending && !loadFailed && !hasSteps && !needsProfilePicker;

  if (!open) return null;

  return (
    <div className="beda-routine-overlay" data-testid="beda-routine-overlay" onClick={onClose}>
      <div
        className="beda-card beda-sheet beda-routine-sheet"
        role="dialog"
        aria-modal="true"
        aria-label={t("game.routineScheduleTitle")}
        data-testid="beda-routine-sheet"
        onClick={(event) => event.stopPropagation()}
      >
        <span className="beda-sheet-handle" aria-hidden />
        <div className="beda-routine-sheet-top">
          <div className="beda-sheet-head">
            <h2>{t("game.routineScheduleTitle")}</h2>
            <button
              type="button"
              className="beda-sheet-x"
              data-testid="beda-routine-close"
              aria-label={t("game.careClose")}
              onClick={onClose}
            >
              <svg viewBox="0 0 32 32" className="beda-ico-sm" aria-hidden>
                <path d="M9 9l14 14M23 9 9 23" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
              </svg>
            </button>
          </div>
          {hasSteps ? (
            <div className="beda-routine-switch" role="tablist" aria-label={t("game.routineScheduleTitle")}>
              {(["morning", "evening"] as const).map((key) => {
                const on = session === key;
                return (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={on}
                    className={on ? "beda-routine-switch-btn is-on" : "beda-routine-switch-btn"}
                    data-testid={`beda-routine-tab-${key}`}
                    onClick={() => setSession(key)}
                  >
                    {t(key === "morning" ? "game.routineSessionMorning" : "game.routineSessionEvening")}
                  </button>
                );
              })}
            </div>
          ) : null}
          {hasSteps ? (
            <p className="beda-routine-progress" data-testid="beda-routine-progress">
              {t("game.routineProgress", progress)}
            </p>
          ) : null}
        </div>

        <div className="beda-routine-sheet-body">
          {routineLoading ? <p className="beda-routine-muted">{t("game.routineLoading")}</p> : null}
          {tickError ? (
            <p className="beda-routine-error" role="alert" data-testid="beda-routine-tick-error">
              {tickError}
            </p>
          ) : null}
          {createError ? (
            <p className="beda-routine-error" role="alert" data-testid="beda-routine-create-error">
              {createError}
            </p>
          ) : null}

          {loadFailed ? (
            <div className="beda-routine-load-error" data-testid="beda-routine-load-error">
              <p className="beda-routine-error" role="alert">
                {t("game.routineLoadError")}
              </p>
            </div>
          ) : null}

          {showEmptyInvite ? (
            <div className="beda-routine-empty" data-testid="beda-routine-empty">
              <p>{t("game.routineEmptyInvite")}</p>
            </div>
          ) : null}

          {mayCreate && needsProfilePicker ? (
            <div className="beda-routine-profile" data-testid="beda-routine-profile-pick">
              <p className="beda-routine-muted">{t("game.routineProfileIntro")}</p>
              <p className="beda-routine-label">{t("game.routineSkinTypeTitle")}</p>
              <div className="beda-routine-chips">
                {MANUAL_QUICK_SKIN_TYPES.map((key) => {
                  const on = skinType === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      className={on ? "beda-routine-chip is-on" : "beda-routine-chip"}
                      data-testid={`beda-routine-skin-${key}`}
                      aria-pressed={on}
                      onClick={() => setSkinType(key)}
                    >
                      {tOnb(`skinType.${key}` as "skinType.oily")}
                    </button>
                  );
                })}
              </div>
              <p className="beda-routine-label">{t("game.routineConcernsTitle")}</p>
              <div className="beda-routine-chips">
                {quickConcernOptions().map((key) => {
                  const on = concerns.includes(key);
                  return (
                    <button
                      key={key}
                      type="button"
                      className={on ? "beda-routine-chip is-on" : "beda-routine-chip"}
                      data-testid={`beda-routine-concern-${key}`}
                      aria-pressed={on}
                      onClick={() => {
                        setConcerns((cur) =>
                          on ? cur.filter((item) => item !== key) : [...cur, key],
                        );
                      }}
                    >
                      {tOnb(`aiConcerns.${key}` as "aiConcerns.acne")}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          {hasSteps ? (
            <section
              className={sessionClosed ? "beda-session is-closed" : "beda-session"}
              data-testid={`beda-routine-session-${session}`}
              data-phase={gate.phase}
            >
              {sessionNote ? <p className="beda-session-note beda-routine-session-note">{sessionNote}</p> : null}
              {steps.length === 0 ? <p className="beda-step-empty">{t("game.stepsEmpty")}</p> : null}
              <ol className="beda-routine-steps">
                {steps.map((step) => {
                  const careStep: CareStep = { ...step, section: session };
                  const pending = pendingStepIds?.has(step.id);
                  const details = resolveStepDetails(step, {
                    period: session,
                    skinType: skinTypeForCopy,
                    locale,
                  });
                  const link = routineAffiliateLink(step);
                  return (
                    <li key={step.id}>
                      <button
                        type="button"
                        className={
                          step.completed
                            ? "beda-quest-row beda-step is-done"
                            : pending
                              ? "beda-quest-row beda-step is-pending"
                              : "beda-quest-row beda-step"
                        }
                        data-testid="beda-routine-step"
                        data-section={session}
                        data-done={step.completed ? "true" : "false"}
                        disabled={sessionClosed || pending}
                        onClick={() => {
                          if (sessionClosed || pending) return;
                          onToggleStep(careStep);
                        }}
                      >
                        <span className="beda-check">
                          {step.completed ? <GameIcon name="check" className="beda-ico-sm" /> : null}
                        </span>
                        <span className="beda-routine-step-text">
                          <span className="beda-routine-step-title">{step.title}</span>
                          {details?.why ? (
                            <span className="beda-routine-step-why">{details.why}</span>
                          ) : null}
                        </span>
                      </button>
                      {link ? (
                        <a
                          className="beda-quest-link"
                          href={link}
                          target="_blank"
                          rel="sponsored noopener"
                          data-testid="beda-routine-aff"
                        >
                          {step.product_name?.trim() || t("game.productLink")}
                        </a>
                      ) : null}
                    </li>
                  );
                })}
              </ol>
            </section>
          ) : null}
        </div>

        <div className="beda-routine-sheet-foot">
          {loadFailed ? (
            <button
              type="button"
              className="beda-routine-retry"
              data-testid="beda-routine-retry-load"
              onClick={() => onRetryLoad?.()}
            >
              {t("game.tryAgain")}
            </button>
          ) : hasSteps ? (
            <button
              type="button"
              className="beda-step-all"
              data-testid="beda-routine-finish"
              disabled={
                sessionClosed ||
                steps.length === 0 ||
                steps.every((step) => step.completed)
              }
              onClick={() => onFinishSession?.()}
            >
              {t("game.allDone")}
            </button>
          ) : mayCreate ? (
            <button
              type="button"
              className="beda-routine-create"
              data-testid="beda-routine-create"
              disabled={
                createLoading ||
                profileLoading ||
                routineLoading ||
                (needsProfilePicker &&
                  !isValidQuickPick({ skinType: skinType!, concerns }))
              }
              onClick={() => {
                if (needsProfilePicker && skinType && concerns.length > 0) {
                  void onCreate({ skinType, concerns });
                  return;
                }
                void onCreate();
              }}
            >
              {createLoading ? t("game.routineCreating") : t("game.createCare")}
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}

/** Exposed for tests — whether the evening tab is tickable now. */
export function routineSessionOpen(section: "morning" | "evening", now = new Date()) {
  return sessionOpen(section, now);
}