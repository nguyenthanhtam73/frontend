"use client";

import { RoutineEditorSkeleton } from "./routine-editor-skeleton";
import { Moon, Sun } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { RoutineCategory, RoutineStepDTO } from "@/lib/types/routine";
import { UpsellBanner } from "@/components/premium/upsell-banner";
import { ToastBanner } from "@/components/ui/toast-banner";
import { Button } from "@/components/ui/button";
import { Feature } from "@/lib/premium/features";
import { useFeatureGate } from "@/lib/premium/use-feature-gate";
import { useSkinProfileQuery } from "@/lib/hooks/use-skin-profile";
import { useWardrobeQuery } from "@/lib/hooks/use-wardrobe";
import { mapCabinetProducts, skinTypeFromProfile } from "@/lib/routine/step-details";
import { useOnboardingStore, type SkillMode } from "@/lib/stores/onboarding-store";
import { useSkillStore } from "@/lib/stores/skill-store";
import { cn } from "@/lib/utils";

import { Banner } from "./parts/banner";
import { AISuggestCard } from "./parts/ai-suggest-card";
import { CheckInContextCard } from "./parts/check-in-context-card";
import { FirstSaveBanner } from "./parts/first-save-banner";
import { HistoryStrip } from "./parts/history-strip";
import { NotesCard } from "./parts/notes-card";
import { RoutineStatusPanel } from "./parts/routine-status-panel";
import { RoutineToolsFold } from "./parts/routine-tools-fold";
import { SaveBar, useSaveFlash } from "./parts/save-bar";
import { SectionCard, type SectionLabels } from "./parts/section-card";
import { SkillModeBar } from "./parts/skill-mode-bar";
import { SuggestionPreview } from "./parts/suggestion-preview";
import { ValidationPanel, getVisibleValidationIssues } from "./parts/validation-panel";
import { AiSuggestLoading } from "./ai-suggest-loading";
import {
  countCompletion,
  localId,
  resolveRoutineSource,
  routineSaveUnsavedHint,
  validateRoutine,
} from "./routine-helpers";
import { useRoutine } from "./use-routine";
import { useRoutineSuggest, type SuggestError } from "./use-routine-suggest";
import { useDirtyBeforeUnload } from "./hooks/use-dirty-beforeunload";
import { useNavigationBlock } from "@/lib/hooks/use-navigation-block";
import { routineDayKey, sessionGate, type SessionPhase } from "@/lib/routine/session-window";
import { isSessionComplete, poseForStep, streakDotBonus } from "@/lib/mascot/pose";
import { useBeDaPoseStore } from "@/lib/mascot/pose-store";
import { useMascotFeature } from "@/lib/hooks/use-mascot-feature";
import { hasAnyCompleted } from "./parts/history-stats";

/**
 * Routine Management — main client component.
 *
 * The editor is intentionally thin: it composes parts/ and wires them to a
 * data hook (`useRoutine`). All network code, autosave, and validation live
 * outside this file so the layout reads like a recipe.
 *
 * Mobile-first principles applied here:
 *   - Fixed save bar on phones (safe-area inset); in-flow card on desktop
 *   - Touch targets ≥ 44px, comfortable spacing
 *   - Extra bottom padding so the save bar never covers AM/PM steps
 *
 * Beginner-mode contract (matches the requirement "rất đơn giản"):
 *   - Hides categories, per-step notes, drag-drop, and reorder arrows
 *   - Hides the day-level Notes card
 *   - Still shows why + how_to + dose under each step (expanded); Advanced may collapse
 *   - Skill bar hint switches to a calmer copy
 */
export function RoutineEditor() {
  const t = useTranslations("routine");
  const tPremium = useTranslations("premium");
  const tNetError = useTranslations("netError");
  const locale = useLocale();

  const skillMode = useSkillStore((s) => s.mode);
  const setSkillMode = useSkillStore((s) => s.setMode);
  const onboardingSkill = useOnboardingStore((s) => s.skillMode);
  const onboardingSkin = useOnboardingStore((s) => s.skinType);
  const skinProfile = useSkinProfileQuery();
  const wardrobe = useWardrobeQuery();

  const skinType = useMemo(
    () => skinTypeFromProfile(skinProfile.data) || onboardingSkin || undefined,
    [skinProfile.data, onboardingSkin],
  );
  const detailsExpandedDefault = skillMode !== "advanced";

  const messages = useMemo(
    () => ({
      needAuth: t("needAuth"),
      saveError: t("saveError"),
      saveSuccess: t("saveSuccess"),
      autoSaved: t("autoSaved"),
      autoSavedDirty: t("autoSavedDirty"),
      tickSaveError: t("tickSaveError"),
    }),
    [t],
  );

  const r = useRoutine(messages, locale);
  const cabinetByStepId = useMemo(
    () => mapCabinetProducts(r.routine.morning, r.routine.evening, wardrobe.products),
    [r.routine.morning, r.routine.evening, wardrobe.products],
  );
  const suggest = useRoutineSuggest(locale, skillMode ?? null);
  const [suggestToastDismissed, setSuggestToastDismissed] = useState(false);

  useDirtyBeforeUnload(r.dirty);
  useNavigationBlock({
    id: "routine-editor",
    active: r.dirty,
    message: t("leaveConfirm"),
  });

  useEffect(() => {
    if (skillMode) return;
    const fromRoutine = r.routine.skillMode;
    const validRoutine: SkillMode | null =
      fromRoutine === "beginner" ||
      fromRoutine === "intermediate" ||
      fromRoutine === "advanced"
        ? fromRoutine
        : null;
    setSkillMode(onboardingSkill || validRoutine || "beginner");
  }, [skillMode, onboardingSkill, r.routine.skillMode, setSkillMode]);
  const { setSkillModeRef } = r;

  const suggestGate = useFeatureGate(Feature.AIRoutineSuggestion);
  const editGate = useFeatureGate(Feature.EditRoutine);
  const suggestDisabled = suggestGate.locked;
  const editLocked = editGate.locked;

  const editLimit = editGate.hasMeter ? editGate.limit : 0;
  const suggestLimit = suggestGate.hasMeter ? suggestGate.limit : 0;

  const editQuotaLabel =
    editGate.isPremium || editGate.isLoading || !editGate.hasMeter
      ? undefined
      : t("quotaManualEdit", {
          used: editGate.used,
          limit: editLimit,
        });

  const saveBarQuotaHint = useMemo(() => {
    if (editGate.isPremium && suggestGate.isPremium) return null;
    const parts: string[] = [];
    if (!editGate.isPremium && !editGate.isLoading && editGate.hasMeter) {
      parts.push(t("quotaSaveBarRemaining", { remaining: editGate.remaining }));
    }
    if (!suggestGate.isPremium && !suggestGate.isLoading && suggestGate.hasMeter) {
      parts.push(
        t("quotaSaveBarSuggest", {
          remaining: suggestGate.remaining,
          limit: suggestLimit,
        }),
      );
    }
    return parts.length > 0 ? parts.join(" · ") : null;
  }, [
    editGate.isPremium,
    editGate.isLoading,
    editGate.hasMeter,
    editGate.remaining,
    suggestGate.isPremium,
    suggestGate.isLoading,
    suggestGate.hasMeter,
    suggestGate.remaining,
    suggestLimit,
    t,
  ]);

  const suggestQuotaLabel = suggestGate.isPremium
    ? t("premiumUnlimited")
    : !suggestGate.isLoading && suggestGate.hasMeter
      ? t("quotaSuggest", {
          used: suggestGate.used,
          limit: suggestLimit,
        })
      : undefined;

  const suggestUpsellRef = useRef<HTMLDivElement>(null);
  const editUpsellRef = useRef<HTMLDivElement>(null);

  function resolveEditExceeded() {
    return editLimit > 0
      ? t("quotaEditExceeded", { limit: editLimit })
      : tPremium("quotaEditBodyUnknown");
  }

  function resolveSuggestExceeded() {
    return suggestLimit > 0
      ? t("quotaSuggestExceeded", { limit: suggestLimit })
      : tPremium("quotaSuggestBody");
  }

  function resolveSaveErrorMessage(code: string | null | undefined) {
    if (code === "quota_exceeded") {
      return resolveEditExceeded();
    }
    if (code === "premium_required") return tNetError("premiumRequired");
    return code ?? "";
  }

  function resolveSuggestError(err: SuggestError | null): string | null {
    if (!err) return null;
    switch (err.code) {
      case "need_auth":
        return t("needAuth");
      case "network":
        return t("aiSuggestNetwork");
      case "timeout":
        return t("aiSuggestTimeout");
      case "expired":
        return t("aiSuggestExpired");
      case "quota_exceeded":
        return resolveSuggestExceeded();
      case "premium_required":
        return tPremium("quotaSuggestBody");
      case "ai_failed":
        return t("aiSuggestFailed");
      default:
        return t("aiSuggestError");
    }
  }

  function resolveSuggestToastMessage(): string | null {
    if (!suggest.toast) return null;
    switch (suggest.toast.variant) {
      case "completed":
        return t("aiSuggestToastCompleted");
      case "cancelled":
        return t("aiSuggestToastCancelled");
      case "resumed":
        return t("aiSuggestToastResumed");
      case "failed":
        return resolveSuggestError(suggest.error);
      default:
        return null;
    }
  }

  function handleSuggestRetry() {
    if (suggestDisabled) {
      engageSuggestQuota();
      return;
    }
    suggest.clearToast();
    setSuggestToastDismissed(false);
    suggest.dismissError();
    void suggest.requestSuggestion();
  }

  const suggestToastMessage = resolveSuggestToastMessage();
  const showSuggestToast =
    suggest.toast != null && suggestToastMessage != null && !suggestToastDismissed;

  useEffect(() => {
    if (!suggest.toast) {
      setSuggestToastDismissed(false);
      return;
    }
    setSuggestToastDismissed(false);

    const variant = suggest.toast.variant;
    // Failed toasts stay until user dismisses or taps Retry (no auto-hide).
    if (variant === "failed") return;

    const ms =
      variant === "resumed" ? 3000 : variant === "completed" || variant === "cancelled" ? 4000 : null;
    if (ms == null) return;

    const timer = window.setTimeout(() => {
      suggest.clearToast();
      setSuggestToastDismissed(true);
    }, ms);
    return () => window.clearTimeout(timer);
  }, [suggest.toast, suggest.clearToast]);

  // Keep the data hook informed of the current skill mode without making it
  // a dependency of the autosave loop (refs > recreating callbacks).
  // We destructure `setSkillModeRef` because `r` is a fresh object every render
  // — depending on it directly would trigger this effect every commit.
  useEffect(() => {
    setSkillModeRef(skillMode ?? null);
  }, [skillMode, setSkillModeRef]);

  const beginnerSimple = skillMode === "beginner";

  const editorTopRef = useRef<HTMLDivElement>(null);
  const editorGridRef = useRef<HTMLDivElement>(null);
  const historySectionRef = useRef<HTMLDivElement>(null);
  const [validationEngaged, setValidationEngaged] = useState(false);
  const [saveAttempted, setSaveAttempted] = useState(false);
  const [editQuotaEngaged, setEditQuotaEngaged] = useState(false);
  const [suggestQuotaEngaged, setSuggestQuotaEngaged] = useState(false);
  const [applyHintsToast, setApplyHintsToast] = useState<string | null>(null);
  const engageValidation = useCallback(() => setValidationEngaged(true), []);
  const engageEditQuota = useCallback(() => {
    setEditQuotaEngaged(true);
    requestAnimationFrame(() => {
      editUpsellRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
  }, []);
  const engageSuggestQuota = useCallback(() => {
    setSuggestQuotaEngaged(true);
    requestAnimationFrame(() => {
      suggestUpsellRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
  }, []);

  const handleSkillChange = useCallback(
    (mode: SkillMode) => {
      setSkillMode(mode);
      r.persistSkillMode(mode);
    },
    [setSkillMode, r.persistSkillMode],
  );

  const validationLabels = useMemo(
    () => ({
      noStepsBlocker: t("validateNoSteps"),
      noStepsBlockerBeginner: t("validateNoStepsBeginner"),
      noTitleBlocker: t("validateNoTitle"),
      noTitleBlockerBeginner: t("validateNoTitleBeginner"),
      amSpfWarning: t("validateSpfMissing"),
      amSpfWarningBeginner: t("validateSpfMissingBeginner"),
    }),
    [t],
  );
  const validation = useMemo(
    () => validateRoutine(r.routine, validationLabels, { beginnerSimple }),
    [r.routine, validationLabels, beginnerSimple],
  );

  const visibleValidationIssues = useMemo(
    () =>
      getVisibleValidationIssues(validation.issues, {
        beginnerSimple,
        engaged: validationEngaged,
        saveAttempted,
      }),
    [validation.issues, beginnerSimple, validationEngaged, saveAttempted],
  );

  const savedFlash = useSaveFlash(r.saveSuccessTick);

  const completion = useMemo(() => countCompletion(r.routine), [r.routine]);

  const sourceInfo = useMemo(
    () => resolveRoutineSource(r.routine, r.history),
    [r.routine, r.history],
  );

  const sourceLabels = useMemo(
    () => ({
      savedToday: t("sourceSavedToday"),
      savedTodayHint: t("sourceSavedTodayHint"),
      carriedFrom: (date: string) => t("sourceCarriedFrom", { date }),
      carriedSubtitle: t("sourceCarriedSubtitle"),
      carriedHint: t("sourceCarriedHint"),
      onboardingSeed: t("sourceOnboardingSeed"),
      onboardingSubtitle: t("sourceOnboardingSubtitle"),
      onboardingHint: t("sourceOnboardingHint"),
      onboardingEditLink: t("sourceOnboardingEditLink"),
      aiSuggested: t("aiSuggestedBadge"),
      aiHint: t("sourceAiHint"),
      infoToggle: t("sourceInfoToggle"),
    }),
    [t],
  );

  // Today (Vietnam calendar) — recompute each render so midnight VN stays correct.
  const todayISO = routineDayKey();
  const { enabled: mascotOn } = useMascotFeature();
  const morningDone = isSessionComplete(r.routine.morning);
  const eveningDone = isSessionComplete(r.routine.evening);
  useEffect(() => {
    if (!mascotOn) return;
    useBeDaPoseStore.getState().setSessionHappy(morningDone || eveningDone);
  }, [mascotOn, morningDone, eveningDone]);
  const todayEntry = r.history?.entries?.find((entry) => entry.routine_date === todayISO);
  const streakBonus = mascotOn
    ? streakDotBonus(morningDone || eveningDone, todayEntry ? hasAnyCompleted(todayEntry) : false)
    : 0;

  function onRoutineToggle(section: "morning" | "evening", id: string) {
    if (sessionGate(section).phase !== "open") return;
    if (!mascotOn) {
      r.toggleComplete(section, id);
      return;
    }
    const steps = r.routine[section];
    const step = steps.find((item) => item.id === id);
    if (!step) return;
    const turningOn = !step.completed;
    const next = steps.map((item) =>
      item.id === id ? { ...item, completed: !item.completed } : item,
    );
    r.toggleComplete(section, id);
    if (turningOn && isSessionComplete(next)) {
      useBeDaPoseStore.getState().clearStepPose();
      useBeDaPoseStore.getState().setSessionHappy(true);
      return;
    }
    if (turningOn) useBeDaPoseStore.getState().showStepPose(poseForStep(step));
  }

  const clock = new Date();
  const morningGate = sessionGate("morning", clock);
  const eveningGate = sessionGate("evening", clock);
  const sessionNote = (phase: SessionPhase) =>
    phase === "early" ? t("sessionEarly") : phase === "late" ? t("sessionLate") : undefined;

  const hasEditorContent = useMemo(
    () =>
      r.routine.morning.length > 0 ||
      r.routine.evening.length > 0 ||
      !!r.routine.notes.trim(),
    [r.routine],
  );

  const handleMiniStreakDay = useCallback(
    (date: string) => {
      const entry = r.history?.entries?.find((e) => e.routine_date === date);
      if (!entry) return;
      if (date === todayISO) {
        editorGridRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
        return;
      }
      r.applyHistoryAsTodayDraft(entry);
      engageValidation();
      editorGridRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    },
    [r.history, r.applyHistoryAsTodayDraft, todayISO, engageValidation],
  );

  function sectionTickError(section: "morning" | "evening") {
    if (!r.tickError?.sections.includes(section)) return null;
    return resolveSaveErrorMessage(r.tickError.text);
  }

  if (!r.loaded) {
    if (r.status !== "error") return <RoutineEditorSkeleton />;
    return (
      <div
        role="alert"
        data-testid="routine-load-error"
        className="space-y-3 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-6 text-center"
      >
        <p className="text-pretty text-sm leading-relaxed text-destructive">{t("loadError")}</p>
        <Button
          type="button"
          variant="outline"
          className="min-h-11"
          data-testid="routine-load-retry"
          onClick={() => void r.reload()}
        >
          {t("loadRetry")}
        </Button>
      </div>
    );
  }

  const showSaveBar =
    r.saving ||
    savedFlash ||
    ((r.dirty || !r.routine.saved) && hasEditorContent);

  return (
    <div
      ref={editorTopRef}
      className={cn(
        "space-y-4 sm:space-y-5 lg:pb-0",
        showSaveBar
          ? "pb-[max(11rem,calc(env(safe-area-inset-bottom,0px)+9rem))]"
          : "pb-8",
      )}
    >
      <SkillModeBar
        value={skillMode}
        onChange={handleSkillChange}
        labels={{
          beginner: t("modeBeginner"),
          intermediate: t("modeIntermediate"),
          advanced: t("modeAdvanced"),
        }}
        hint={beginnerSimple ? t("modeBeginnerHint") : t("modeHint")}
        ariaLabel={t("modeAriaLabel")}
        compact={!r.fresh}
      />

      {!r.routine.saved && hasEditorContent ? (
        <FirstSaveBanner message={t("firstSaveTickBanner")} />
      ) : null}

      {!r.fresh ? (
        <RoutineStatusPanel
          sourceInfo={sourceInfo}
          sourceLabels={sourceLabels}
          autoSaving={r.autoSaving}
          completed={completion.completed}
          total={completion.total}
          progressPct={completion.pct}
          statusLabels={{
            autosaving: t("autoSaving"),
          }}
          history={r.history}
          todayISO={todayISO}
          miniLabels={{
            streak: (n) => t("historyStreak", { n }),
            streakUnit: t("historyStreakUnit"),
            today: t("historyToday"),
            yesterday: t("historyYesterday"),
            openHistory: t("miniStreakOpenHistory"),
          }}
          onSelectDay={handleMiniStreakDay}
          onOpenHistory={() =>
            historySectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
          }
          {...(mascotOn
            ? { todayDot: morningDone || eveningDone, streakBonus }
            : {})}
        />
      ) : null}

      {applyHintsToast ? (
        <ToastBanner
          kind="ok"
          message={applyHintsToast}
          onDismiss={() => setApplyHintsToast(null)}
          dismissLabel={t("dismiss")}
          className="shadow-sm"
        />
      ) : null}

      {showSuggestToast ? (
        <ToastBanner
          kind={suggest.toast!.kind}
          message={suggestToastMessage!}
          onDismiss={() => {
            suggest.clearToast();
            setSuggestToastDismissed(true);
          }}
          dismissLabel={t("dismiss")}
          actionLabel={
            suggest.toast!.variant === "failed" && suggest.canRetry
              ? t("aiRetry")
              : undefined
          }
          onAction={
            suggest.toast!.variant === "failed" && suggest.canRetry
              ? handleSuggestRetry
              : undefined
          }
          className="shadow-sm"
        />
      ) : null}

      {r.fresh ? (
        <p className="text-pretty text-sm leading-relaxed text-muted-foreground">
          {beginnerSimple ? t("emptyHeroBeginnerBody") : t("emptyHeroBody")}
        </p>
      ) : null}

      <ValidationPanel
        issues={visibleValidationIssues}
        beginnerSimple={beginnerSimple}
        labels={{
          addMorning: t("validateAddMorning"),
          addEvening: t("validateAddEvening"),
          addSpf: t("validateAddSpf"),
          blockerLabel: t("validateBlockerLabel"),
          warningLabel: t("validateWarningLabel"),
        }}
        onAddMorning={() => {
          engageValidation();
          r.addStep("morning");
        }}
        onAddEvening={() => {
          engageValidation();
          r.addStep("evening");
        }}
        onAddSpf={() => {
          engageValidation();
          r.addStep("morning", {
            id: localId(),
            title: t("categories.spf"),
            category: "spf",
            completed: false,
          });
        }}
      />

      <div ref={editorGridRef} className="grid grid-cols-1 gap-4 sm:gap-5 lg:grid-cols-2 lg:gap-4">
        <SectionCard
          section="morning"
          title={t("morningTitle")}
          desc={t("morningDesc")}
          icon={<Sun className="size-4 text-amber-500" aria-hidden />}
          steps={r.routine.morning}
          beginnerSimple={beginnerSimple}
          detailsExpandedDefault={detailsExpandedDefault}
          skinType={skinType}
          locale={locale}
          cabinetByStepId={cabinetByStepId}
          accent="am"
          highlightEmptyTitles={validation.hasEmptyTitles && validationEngaged}
          sectionAlert={
            validation.missingSpf && !beginnerSimple && validationEngaged
              ? {
                  message: t("validateSpfSection"),
                  actionLabel: t("validateAddSpf"),
                  onAction: () => {
                    engageValidation();
                    r.addStep("morning", {
                      id: localId(),
                      title: t("categories.spf"),
                      category: "spf",
                      completed: false,
                    });
                  },
                }
              : null
          }
          onAdd={() => {
            engageValidation();
            r.addStep("morning");
          }}
          onRemove={(id) => {
            engageValidation();
            r.removeStep("morning", id);
          }}
          onMove={(id, delta) => {
            engageValidation();
            r.moveStep("morning", id, delta);
          }}
          onReorder={(from, to) => {
            engageValidation();
            r.reorder("morning", from, to);
          }}
          onUpdate={(id, patch) => {
            engageValidation();
            r.updateStep("morning", id, patch);
          }}
          onToggle={(id) => onRoutineToggle("morning", id)}
          labels={editorLabels(t)}
          editLocked={editLocked}
          tickPhase={morningGate.phase}
          tickClosedLabel={sessionNote(morningGate.phase)}
          tickError={sectionTickError("morning")}
          onEditLockedAttempt={engageEditQuota}
        />
        <SectionCard
          section="evening"
          title={t("eveningTitle")}
          desc={t("eveningDesc")}
          icon={<Moon className="size-4 text-indigo-500" aria-hidden />}
          steps={r.routine.evening}
          beginnerSimple={beginnerSimple}
          detailsExpandedDefault={detailsExpandedDefault}
          skinType={skinType}
          locale={locale}
          cabinetByStepId={cabinetByStepId}
          accent="pm"
          highlightEmptyTitles={validation.hasEmptyTitles && validationEngaged}
          onAdd={() => {
            engageValidation();
            r.addStep("evening");
          }}
          onRemove={(id) => {
            engageValidation();
            r.removeStep("evening", id);
          }}
          onMove={(id, delta) => {
            engageValidation();
            r.moveStep("evening", id, delta);
          }}
          onReorder={(from, to) => {
            engageValidation();
            r.reorder("evening", from, to);
          }}
          onUpdate={(id, patch) => {
            engageValidation();
            r.updateStep("evening", id, patch);
          }}
          onToggle={(id) => onRoutineToggle("evening", id)}
          labels={editorLabels(t)}
          editLocked={editLocked}
          tickPhase={eveningGate.phase}
          tickClosedLabel={sessionNote(eveningGate.phase)}
          tickError={sectionTickError("evening")}
          onEditLockedAttempt={engageEditQuota}
        />
      </div>

      {!beginnerSimple ? (
        <NotesCard
          value={r.routine.notes}
          onChange={(notes) => {
            engageValidation();
            r.setNotes(notes);
          }}
          readOnly={editLocked}
          onLockedAttempt={engageEditQuota}
          labels={{ title: t("notesTitle"), placeholder: t("notesPlaceholder") }}
        />
      ) : null}

      <RoutineToolsFold title={t("toolsFoldTitle")} hint={t("toolsFoldHint")}>
        <CheckInContextCard
          editLocked={editLocked}
          beginnerSimple={beginnerSimple}
          hasEditorContent={hasEditorContent}
          onApplyHints={(morning, evening) => {
            r.applySuggestedSteps(morning, evening);
            engageValidation();
          }}
          onApplySuccess={() => {
            setApplyHintsToast(t("checkInContext.applySuccess"));
            window.setTimeout(() => setApplyHintsToast(null), 3500);
            editorGridRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
          }}
        />

        <AISuggestCard
          suggesting={suggest.suggesting}
          busy={suggest.suggestBusy}
          hasSuggestion={!!suggest.suggestion}
          focusNote={suggest.focusNote}
          onFocusChange={suggest.setFocusNote}
          onSuggest={() => {
            if (suggest.suggestBusy) return;
            if (suggest.error && suggest.canRetry) {
              handleSuggestRetry();
              return;
            }
            if (suggestDisabled) {
              engageSuggestQuota();
              return;
            }
            void suggest.requestSuggestion();
          }}
          disabled={suggestDisabled || suggest.suggestBusy}
          quotaLabel={suggestQuotaLabel}
          manualEditQuotaLabel={editQuotaLabel}
          manualEditLocked={editLocked}
          onManualEditQuotaClick={engageEditQuota}
          error={resolveSuggestError(suggest.error)}
          onDismissError={suggest.dismissError}
          onRetry={suggest.canRetry ? handleSuggestRetry : undefined}
          labels={{
            title: t("aiSuggestTitle"),
            body: t("aiSuggestBody"),
            cta: t("aiSuggestCta"),
            retry: t("aiRetry"),
            loading: t("aiSuggesting"),
            focusLabel: t("aiFocusLabel"),
            focusPlaceholder: t("aiFocusPlaceholder"),
            closeError: t("dismiss"),
          }}
        />

        {suggestDisabled ? (
          <div ref={suggestUpsellRef}>
            <UpsellBanner
              id="upsell-ai-routine-suggestion"
              feature={Feature.AIRoutineSuggestion}
              compact={!suggestQuotaEngaged}
              onDismiss={
                suggestQuotaEngaged ? () => setSuggestQuotaEngaged(false) : undefined
              }
            />
          </div>
        ) : null}

        {suggest.suggesting ? (
          <AiSuggestLoading
            variant="loading"
            title={t("aiSuggestLoadingTitle")}
            subtitle={t("aiSuggestLoadingSubtitle")}
            progress={suggest.fakeProgress}
            progressLabel={t("aiSuggestProgress")}
            cancelLabel={t("aiSuggestCancel")}
            cancellingLabel={t("aiSuggestCancelling")}
            onCancel={() => void suggest.cancelSuggestion()}
            showCancel
            cancelling={suggest.cancelling}
          />
        ) : null}

        {suggest.showErrorPanel ? (
          <AiSuggestLoading
            variant="error"
            title={t("aiSuggestErrorTitle")}
            subtitle={t("aiSuggestFailed")}
            errorMessage={resolveSuggestError(suggest.error) ?? undefined}
            progress={suggest.fakeProgress}
            progressLabel={t("aiSuggestProgress")}
            cancelLabel={t("aiSuggestCancel")}
            retryLabel={t("aiRetry")}
            onRetry={suggest.canRetry ? handleSuggestRetry : undefined}
            showCancel={false}
          />
        ) : null}

        {suggest.suggestion ? (
          <SuggestionPreview
            suggestion={suggest.suggestion}
            retrying={suggest.suggesting}
            onApply={() => {
              const morning = beginnerSimple
                ? suggest.suggestion!.morning.map((s) => ({
                    ...s,
                    category: "other",
                    notes: "",
                  }))
                : suggest.suggestion!.morning;
              const evening = beginnerSimple
                ? suggest.suggestion!.evening.map((s) => ({
                    ...s,
                    category: "other",
                    notes: "",
                  }))
                : suggest.suggestion!.evening;
              r.applySuggestedSteps(morning, evening);
              engageValidation();
              editorGridRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
            }}
            onRetry={() => {
              if (suggestDisabled) {
                engageSuggestQuota();
                return;
              }
              handleSuggestRetry();
            }}
            onDismiss={suggest.dismiss}
            labels={{
              title: t("aiPreviewTitle"),
              hint: t("aiPreviewHint"),
              apply: t("aiApply"),
              retry: t("aiRetry"),
              retrying: t("aiSuggesting"),
              dismiss: t("aiDismiss"),
              morning: t("morningTitle"),
              evening: t("eveningTitle"),
              encouragement: t("aiEncouragement"),
              rationale: t("aiRationale"),
              week: t("aiWeekNotes"),
              safety: t("aiSafety"),
              closing: t("aiClosing"),
            }}
            categoryLabels={editorLabels(t).categories}
          />
        ) : null}
      </RoutineToolsFold>

      <div ref={historySectionRef}>
        <HistoryStrip
        history={r.history}
        todayISO={todayISO}
        dismissSheetTick={r.saveSuccessTick}
        editAllowed={!editLocked}
        onEditLockedAttempt={engageEditQuota}
        onEditDay={(entry) => {
          if (entry.routine_date === todayISO) {
            editorGridRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
            return;
          }
          r.applyHistoryAsTodayDraft(entry);
          engageValidation();
          editorGridRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
        }}
        onSelectToday={() =>
          editorTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
        }
        labels={{
          title: t("historyTitle"),
          hint: t("historyHint"),
          empty: t("historyEmpty"),
          streak: (n: number) => t("historyStreak", { n }),
          streakUnit: t("historyStreakUnit"),
          avg: t("historyCompletionAvg"),
          bestStreak: t("historyBestStreak"),
          bestStreakUnit: t("historyBestStreakUnit"),
          chartTitle: t("historyChartTitle"),
          trendImproving: t("historyTrendImproving"),
          trendDeclining: t("historyTrendDeclining"),
          trendSteady: t("historyTrendSteady"),
          weeklyAvg: t("historyWeeklyAvg"),
          weekLabel: (n: number) => t("historyWeekLabel", { n }),
          range14: t("historyRange14"),
          range30: t("historyRange30"),
          rangeLabel: t("historyRangeLabel"),
          noSave: t("historyNoSave"),
          today: t("historyToday"),
          yesterday: t("historyYesterday"),
          done: (done: number, total: number) => t("historyDone", { done, total }),
          tapHint: t("historyTapHint"),
          detailAm: t("historyAm"),
          detailPm: t("historyPm"),
          detailEmpty: t("historyDetailEmpty"),
          detailTitle: (date: string) => t("historyDetailTitle", { date }),
          detailClose: t("historyDetailClose"),
          detailPct: (pct: number) => t("historyDetailPct", { pct }),
          detailNotes: t("historyDetailNotes"),
          detailEdit: t("historyDetailEdit"),
          detailEditToday: t("historyDetailEditToday"),
          viewingPast: t("historyViewingPast"),
          viewingToday: t("historyViewingToday"),
          sheetSwipeHint: t("historySheetSwipeHint"),
          editLocked: t("historyEditLocked"),
        }}
        />
      </div>

      {r.saveMsg ? (
        <Banner
          kind={r.saveMsg.kind}
          message={resolveSaveErrorMessage(r.saveMsg.text) || r.saveMsg.text}
          onClose={r.dismissSaveMsg}
          closeLabel={t("dismiss")}
        />
      ) : null}

      {editLocked ? (
        <div ref={editUpsellRef}>
          <UpsellBanner
            id="upsell-edit-routine"
            feature={Feature.EditRoutine}
            compact={!editQuotaEngaged}
            onDismiss={editQuotaEngaged ? () => setEditQuotaEngaged(false) : undefined}
          />
        </div>
      ) : null}

      {showSaveBar ? (
      <SaveBar
        saving={r.saving}
        autoSaving={r.autoSaving}
        canSave={validation.canSave && !editLocked}
        hasUnsaved={r.dirty || !r.routine.saved}
        autosaveDirty={r.dirty}
        warningHint={
          beginnerSimple ? null : (validation.warnings[0] ?? null)
        }
        savedFlash={savedFlash}
        stickyDesktop={!editLocked}
        onReset={() => {
          setSaveAttempted(false);
          setValidationEngaged(false);
          setEditQuotaEngaged(false);
          void r.reload();
        }}
        onSave={() => {
          setSaveAttempted(true);
          engageValidation();
          if (editLocked) {
            engageEditQuota();
            return;
          }
          void r.save(skillMode);
        }}
        labels={{
          save: t("save"),
          saving: t("saving"),
          reset: t("reset"),
          autosaving: t("autoSaving"),
          autosavingDirty: t("autosavingDirty"),
          saved: t("saveSuccess"),
          unsavedHint: routineSaveUnsavedHint(r.routine.saved, {
            saveToday: t("saveTodayHint"),
            structural: t("unsavedHint"),
          }),
          quotaHint: saveBarQuotaHint,
        }}
      />
      ) : null}
    </div>
  );
}

// ---- label helpers ------------------------------------------------------

type TFn = ReturnType<typeof useTranslations<"routine">>;

function catLabels(t: TFn): Record<RoutineCategory, string> {
  return {
    cleanser: t("categories.cleanser"),
    toner: t("categories.toner"),
    serum: t("categories.serum"),
    treatment: t("categories.treatment"),
    moisturizer: t("categories.moisturizer"),
    spf: t("categories.spf"),
    eye: t("categories.eye"),
    mask: t("categories.mask"),
    other: t("categories.other"),
  };
}

function editorLabels(t: TFn): SectionLabels {
  return {
    add: t("stepAdd"),
    remove: t("stepRemove"),
    moveUp: t("stepMoveUp"),
    moveDown: t("stepMoveDown"),
    completeOn: t("stepCompleteOn"),
    completeOff: t("stepCompleteOff"),
    completeLocked: t("stepCompleteLocked"),
    category: t("stepCategory"),
    notesLabel: t("stepNotesLabel"),
    notesPlaceholder: t("stepNotesPlaceholder"),
    placeholder: t("stepPlaceholder"),
    emptyAddMorning: t("emptyAddMorning"),
    emptyAddEvening: t("emptyAddEvening"),
    emptySectionHint: t("emptySectionHint"),
    emptySectionBeginnerHint: t("emptySectionBeginnerHint"),
    categories: catLabels(t),
    details: {
      howTo: t("stepHowToLabel"),
      dose: t("stepDoseLabel"),
      why: t("stepWhyLabel"),
      cabinet: t("stepCabinetLabel"),
      show: t("stepDetailsShow"),
      hide: t("stepDetailsHide"),
    },
  };
}

// Re-export the type so consumers (e.g. tests) can import it from this module.
export type { RoutineStepDTO };
