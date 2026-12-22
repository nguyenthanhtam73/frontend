"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";

import type { CareStep } from "@/components/mascot/game/be-da-game-view";
import { BedaRoutineFormSkeleton } from "@/components/mascot/game/beda-room-sheet-skeleton";
import { GameIcon } from "@/components/mascot/game/icons";
import {
  isValidQuickPick,
  profileReadyForRoutineCreate,
  quickConcernOptions,
  type QuickSkinPick,
} from "@/lib/mascot/game/beda-routine-create";
import {
  addEditStepFromTitle,
  bedaQuickPickLabels,
  buildBedaManualEditPayload,
  canAddEditStep,
  canDeleteEditStep,
  canMoveEditStep,
  cloneStepsForEdit,
  deleteEditStep,
  moveEditStep,
  renameEditStep,
  validateBedaEditDraft,
  type BedaEditStep,
} from "@/lib/mascot/game/beda-routine-edit";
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
import { ROUTINE_MAX_STEPS_PER_SESSION } from "@/lib/routine/step-limits";
import { routineAffiliateLink } from "@/lib/routine/affiliate-link";
import { resolveStepDetails, skinTypeFromProfile } from "@/lib/routine/step-details";
import { sessionGate, sessionOpen } from "@/lib/routine/session-window";
import type { SkinProfileResponse } from "@/lib/types/profile";
import type { RoutineDTO } from "@/lib/types/routine";
import type { SkinTypeCard } from "@/lib/stores/onboarding-store";
import type { ManualQuickConcern } from "@/lib/onboarding/constants";

export type BedaRoutineManualEditBody = ReturnType<typeof buildBedaManualEditPayload>;

function RoutineEditIcon({ kind }: { kind: "up" | "down" | "close" }) {
  if (kind === "close") {
    return (
      <svg viewBox="0 0 24 24" className="beda-routine-edit-ico" aria-hidden>
        <path
          d="M7 7l10 10M17 7 7 17"
          stroke="currentColor"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className="beda-routine-edit-ico" aria-hidden>
      <path
        d={kind === "up" ? "M6 15l6-7 6 7" : "M6 9l6 7 6-7"}
        stroke="currentColor"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </svg>
  );
}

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
  saveEditLoading,
  saveEditError,
  initiallyEdit = false,
  onClose,
  onToggleStep,
  onFinishSession,
  onCreate,
  onRetryLoad,
  onSaveEdit,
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
  saveEditLoading?: boolean;
  saveEditError?: string | null;
  initiallyEdit?: boolean;
  onClose: () => void;
  onToggleStep: (step: CareStep) => void;
  onFinishSession?: () => void;
  onCreate: (pick?: QuickSkinPick) => void | Promise<void>;
  onRetryLoad?: () => void;
  onSaveEdit?: (body: BedaRoutineManualEditBody) => Promise<boolean>;
}) {
  const t = useTranslations("mascot");
  const tOnb = useTranslations("onboarding");
  const [session, setSession] = useState(() => defaultRoutineSession());
  const [skinType, setSkinType] = useState<SkinTypeCard | null>(null);
  const [concerns, setConcerns] = useState<ManualQuickConcern[]>([]);
  const [editMode, setEditMode] = useState(initiallyEdit);
  const [editDraft, setEditDraft] = useState<BedaEditStep[]>(() => {
    if (!initiallyEdit || !routine) return [];
    return cloneStepsForEdit(sessionSteps(routine, defaultRoutineSession()));
  });
  const [newStepTitle, setNewStepTitle] = useState("");
  const [editHint, setEditHint] = useState<string | null>(null);
  const editSessionRef = useRef(session);

  const resetEditFromRoutine = useCallback(() => {
    if (!routine) {
      setEditDraft([]);
      return;
    }
    setEditDraft(cloneStepsForEdit(sessionSteps(routine, session)));
    setNewStepTitle("");
    setEditHint(null);
  }, [routine, session]);

  useEffect(() => {
    if (!open) return;
    setSession(defaultRoutineSession());
    setEditMode(initiallyEdit);
    const hint = skinTypeHint?.trim();
    if (hint && (MANUAL_QUICK_SKIN_TYPES as readonly string[]).includes(hint)) {
      setSkinType(hint as SkinTypeCard);
    } else {
      setSkinType(null);
    }
    setConcerns([]);
    setNewStepTitle("");
    setEditHint(null);
  }, [open, skinTypeHint, initiallyEdit]);

  useEffect(() => {
    if (!open || !editMode || !routine) return;
    if (editSessionRef.current === session) return;
    editSessionRef.current = session;
    resetEditFromRoutine();
  }, [session, open, editMode, routine, resetEditFromRoutine]);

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
  const otherSteps = useMemo(() => {
    if (!routine) return [];
    return session === "morning" ? routine.evening ?? [] : routine.morning ?? [];
  }, [routine, session]);
  const progress = sessionProgress(editMode ? editDraft : steps);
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

  const editValidation = validateBedaEditDraft(editDraft, otherSteps);
  const canAddMore = canAddEditStep(editDraft);
  const quickPicks = bedaQuickPickLabels(session);

  const enterEditMode = () => {
    if (!routine) return;
    editSessionRef.current = session;
    setEditMode(true);
    setEditDraft(cloneStepsForEdit(sessionSteps(routine, session)));
    setNewStepTitle("");
    setEditHint(null);
  };

  const cancelEdit = () => {
    setEditMode(false);
    setEditHint(null);
    setNewStepTitle("");
  };

  const tryAddStep = (title: string) => {
    const result = addEditStepFromTitle(editDraft, title);
    if (!result.ok) {
      if (result.reason === "empty") setEditHint(t("game.routineEditEmptyTitle"));
      else if (result.reason === "max") {
        setEditHint(t("game.routineEditMaxSteps", { max: ROUTINE_MAX_STEPS_PER_SESSION }));
      }
      return;
    }
    setEditDraft(result.steps);
    setNewStepTitle("");
    setEditHint(null);
  };

  const trySaveEdit = async () => {
    if (!routine || !onSaveEdit) return;
    setEditHint(null);
    if (!editValidation.canSave) {
      if (editValidation.hasEmptyTitles) setEditHint(t("game.routineEditEmptyTitle"));
      else if (editValidation.belowMinTotal) setEditHint(t("game.routineEditMinSteps"));
      return;
    }
    const body = buildBedaManualEditPayload(routine, session, editDraft);
    const ok = await onSaveEdit(body);
    if (ok) {
      setEditMode(false);
      setEditHint(null);
    }
  };

  if (!open) return null;

  return (
    <div className="beda-routine-overlay" data-testid="beda-routine-overlay" onClick={onClose}>
      <div
        className="beda-card beda-sheet beda-routine-sheet"
        role="dialog"
        aria-modal="true"
        aria-label={t("game.routineScheduleTitle")}
        data-testid="beda-routine-sheet"
        data-edit-mode={editMode ? "true" : "false"}
        onClick={(event) => event.stopPropagation()}
      >
        <span className="beda-sheet-handle" aria-hidden />
        <div className="beda-routine-sheet-top">
          <div className="beda-sheet-head">
            <h2>
              {editMode ? (
                <>
                  {t("game.routineScheduleTitle")}
                  <span className="beda-routine-editing-pill" data-testid="beda-routine-editing">
                    {t("game.routineEditing")}
                  </span>
                </>
              ) : (
                t("game.routineScheduleTitle")
              )}
            </h2>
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
                    disabled={editMode}
                    onClick={() => {
                      if (editMode) return;
                      setSession(key);
                    }}
                  >
                    {t(key === "morning" ? "game.routineSessionMorning" : "game.routineSessionEvening")}
                  </button>
                );
              })}
            </div>
          ) : null}
          {hasSteps && !editMode ? (
            <div className="beda-routine-edit-row">
              <p className="beda-routine-progress" data-testid="beda-routine-progress">
                {t("game.routineProgress", progress)}
              </p>
              <button
                type="button"
                className="beda-routine-edit-trigger"
                data-testid="beda-routine-edit-start"
                onClick={enterEditMode}
              >
                {t("game.routineEdit")}
              </button>
            </div>
          ) : null}
          {hasSteps && editMode ? (
            <p
              className="beda-routine-progress beda-routine-progress-below-tabs"
              data-testid="beda-routine-progress"
            >
              {t("game.routineProgress", progress)}
            </p>
          ) : null}
        </div>

        <div className="beda-routine-sheet-body">
          {routineLoading ? <BedaRoutineFormSkeleton /> : null}
          {tickError && !editMode ? (
            <p className="beda-routine-error" role="alert" data-testid="beda-routine-tick-error">
              {tickError}
            </p>
          ) : null}
          {createError ? (
            <p className="beda-routine-error" role="alert" data-testid="beda-routine-create-error">
              {createError}
            </p>
          ) : null}
          {saveEditError && editMode ? (
            <p className="beda-routine-error" role="alert" data-testid="beda-routine-edit-error">
              {saveEditError}
            </p>
          ) : null}
          {editHint ? (
            <p className="beda-routine-error" role="alert" data-testid="beda-routine-edit-hint">
              {editHint}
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

          {hasSteps && !editMode ? (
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

          {hasSteps && editMode ? (
            <section
              className="beda-session beda-routine-edit-session"
              data-testid={`beda-routine-edit-${session}`}
            >
              <ol className="beda-routine-edit-steps">
                {editDraft.map((step, index) => (
                  <li key={step.editKey} className="beda-routine-edit-row-wrap">
                    <input
                      type="text"
                      className="beda-routine-edit-input"
                      value={step.title}
                      data-testid="beda-routine-edit-step-input"
                      aria-label={step.title || t("game.routineEditAddPlaceholder")}
                      onChange={(event) => {
                        setEditDraft(renameEditStep(editDraft, step.editKey, event.target.value));
                        setEditHint(null);
                      }}
                    />
                    <button
                      type="button"
                      className="beda-routine-edit-act"
                      data-testid="beda-routine-edit-up"
                      disabled={!canMoveEditStep(index, editDraft.length, -1)}
                      aria-label={t("game.routineEditMoveUp")}
                      onClick={() => setEditDraft(moveEditStep(editDraft, step.editKey, -1))}
                    >
                      <RoutineEditIcon kind="up" />
                    </button>
                    <button
                      type="button"
                      className="beda-routine-edit-act"
                      data-testid="beda-routine-edit-down"
                      disabled={!canMoveEditStep(index, editDraft.length, 1)}
                      aria-label={t("game.routineEditMoveDown")}
                      onClick={() => setEditDraft(moveEditStep(editDraft, step.editKey, 1))}
                    >
                      <RoutineEditIcon kind="down" />
                    </button>
                    <button
                      type="button"
                      className="beda-routine-edit-act is-danger"
                      data-testid="beda-routine-edit-delete"
                      disabled={!canDeleteEditStep(editDraft, otherSteps)}
                      aria-label={t("game.routineEditRemove")}
                      onClick={() => {
                        const result = deleteEditStep(editDraft, step.editKey, otherSteps);
                        if (!result.ok) {
                          setEditHint(t("game.routineEditMinSteps"));
                          return;
                        }
                        setEditDraft(result.steps);
                        setEditHint(null);
                      }}
                    >
                      <RoutineEditIcon kind="close" />
                    </button>
                  </li>
                ))}
              </ol>

              <div className="beda-routine-edit-add">
                <p className="beda-routine-label">{t("game.routineEditAddPlaceholder")}</p>
                <div className="beda-routine-chips beda-routine-edit-quick">
                  {quickPicks.map((label) => (
                    <button
                      key={label}
                      type="button"
                      className="beda-routine-chip"
                      data-testid="beda-routine-edit-quick"
                      disabled={!canAddMore}
                      onClick={() => tryAddStep(label)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <div className="beda-routine-edit-add-row">
                  <input
                    type="text"
                    className="beda-routine-edit-input"
                    value={newStepTitle}
                    placeholder={t("game.routineEditAddPlaceholder")}
                    data-testid="beda-routine-edit-new-input"
                    disabled={!canAddMore}
                    onChange={(event) => setNewStepTitle(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        event.preventDefault();
                        tryAddStep(newStepTitle);
                      }
                    }}
                  />
                  <button
                    type="button"
                    className="beda-routine-edit-add-btn"
                    data-testid="beda-routine-edit-add"
                    disabled={!canAddMore}
                    onClick={() => tryAddStep(newStepTitle)}
                  >
                    {t("game.routineEditAddStep")}
                  </button>
                </div>
                {!canAddMore ? (
                  <p className="beda-routine-muted beda-routine-edit-limit">
                    {t("game.routineEditMaxSteps", { max: ROUTINE_MAX_STEPS_PER_SESSION })}
                  </p>
                ) : null}
              </div>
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
          ) : hasSteps && editMode ? (
            <div className="beda-routine-edit-foot">
              <button
                type="button"
                className="beda-routine-edit-cancel"
                data-testid="beda-routine-edit-cancel"
                disabled={saveEditLoading}
                onClick={cancelEdit}
              >
                {t("game.routineEditCancel")}
              </button>
              <button
                type="button"
                className="beda-routine-edit-save"
                data-testid="beda-routine-edit-save"
                disabled={saveEditLoading || !editValidation.canSave}
                onClick={() => void trySaveEdit()}
              >
                {saveEditLoading ? t("game.routineLoading") : t("game.routineEditSave")}
              </button>
            </div>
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
          ) : mayCreate && !routineLoading && !profileLoading ? (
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