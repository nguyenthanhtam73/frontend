"use client";

import { useCallback, useEffect, useRef, useState, type ChangeEvent } from "react";
import { createPortal } from "react-dom";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";

import { AnalysisMaintenanceNote } from "@/components/check-in/analysis-maintenance-note";
import { useCheckInFeedback } from "@/components/check-in/use-check-in-feedback";
import { BeDaFigure } from "@/components/mascot/be-da-figure";
import type { RoomTreePanel } from "@/components/mascot/game/use-room-tree";
import { resolveCheckInReminderKind, signupDayKey } from "@/lib/activation/check-in-reminder";
import { clearAwaitingFirstCheckIn, hasNeverCheckedIn } from "@/lib/activation/first-check-in";
import { latestSkinCheckQueryKey } from "@/lib/affiliate/latest-skin-check";
import {
  FUNNEL_EVENTS,
  funnelEventForCheckInKind,
  resolveCheckInFunnelKinds,
  trackFunnelEvent,
} from "@/lib/analytics/funnel";
import { FIRST_PARTY_FUNNEL_EVENTS, sendFunnelEvent } from "@/lib/analytics/funnel-events";
import { ApiError, apiPost } from "@/lib/api-client";
import { usageQueryKey } from "@/lib/api/usage";
import { showsAnalysisMaintenance } from "@/lib/check-in/analysis-maintenance";
import { checkInSubmitFailReason } from "@/lib/check-in/check-in-analytics";
import { buildSkinCheckFormData, isSkipModeReady } from "@/lib/check-in/check-in-submit";
import { measurePhotoBlur } from "@/lib/check-in/measure-photo-blur";
import { persistCheckInPending } from "@/lib/check-in/pending-feedback-session";
import { CHECKIN_PHOTO_ACCEPT } from "@/lib/check-in/photo-upload-validation";
import { prepareCheckInPhoto } from "@/lib/check-in/prepare-check-in-photo";
import { softGaugeFeelKey } from "@/lib/check-in/soft-gauge-feel";
import { checkInPhotoErrorText, skinCheckSubmitErrorText } from "@/lib/check-in/submit-error";
import { useStreak } from "@/lib/hooks/use-streak";
import { mascotQueryKey } from "@/lib/api/mascot";
import { mascotAssetUrl } from "@/lib/mascot/asset-url";
import { BEDA_JOURNAL_CONDITION_IDS, bedaJournalProgressQueryKey } from "@/lib/mascot/game/beda-journal";
import { gameDress, type GameLook } from "@/lib/mascot/game/look";
import { treePlantSrc, treePotSrc } from "@/lib/mascot/game/room-tree";
import {
  skinSheetView,
  skinWaterState,
  summarizeSkinResult,
  type SkinResultSummary,
  type SkinWaterState,
} from "@/lib/mascot/game/tree-skin-check";
import { noteCheckInLoi } from "@/lib/mascot/loi-noi";
import type { BeDaView, MascotSnapshot } from "@/lib/mascot/model";
import { routineTodayQueryKey } from "@/lib/routine/today-query";
import { useAuthStore } from "@/lib/stores/auth-store";
import { usePrivacyStore } from "@/lib/stores/privacy-store";
import { useSkillStore } from "@/lib/stores/skill-store";
import { streakDateKey } from "@/lib/streak/history";
import type { CreateSkinCheckResponseDTO } from "@/lib/types/skin-check";
import { usePrivacyHydrated } from "@/lib/use-privacy-hydrated";

const CLOSE_MS = 220;
const SURFACE = "game_tree_sheet";
const GAUGE_LABEL = {
  overall: "coach.gaugeOverall",
  hydration: "coach.gaugeHydration",
  clarity: "coach.gaugeClarity",
  barrier: "coach.gaugeBarrier",
} as const;

type Photo = { file: File; url: string; blurry: boolean };

/**
 * Today's skin check over Phòng bạn bè, so watering never leaves the room.
 * Stays mounted while closed: a check-in still being read keeps its poll.
 */
export function BeDaSkinSheet({
  open,
  locale,
  player,
  look,
  tree,
  onClose,
}: {
  open: boolean;
  locale: string;
  player: BeDaView;
  look: GameLook;
  tree: RoomTreePanel | null;
  onClose: () => void;
}) {
  const t = useTranslations("mascot");
  const checkIn = useTranslations("checkIn");
  const privacy = useTranslations("privacy");
  const queryClient = useQueryClient();
  const feedback = useCheckInFeedback();
  const streak = useStreak();
  const user = useAuthStore((s) => s.user);
  const skillMode = useSkillStore((s) => s.mode);
  const privacyHydrated = usePrivacyHydrated();
  const skipStored = usePrivacyStore((s) => s.skipFaceCapture);
  const [noPhotoChoice, setNoPhotoChoice] = useState<boolean | null>(null);
  const skipMode = noPhotoChoice ?? (privacyHydrated && skipStored);
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [conditions, setConditions] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [tapped, setTapped] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const cameraRef = useRef<HTMLInputElement>(null);
  const libraryRef = useRef<HTMLInputElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const pickRef = useRef(0);
  const sendingRef = useRef(false);
  const mountedRef = useRef(true);
  const closeTimer = useRef(0);
  const refreshRef = useRef<() => void>(() => undefined);
  refreshRef.current = tree?.onRefresh ?? (() => undefined);

  const treeState = tree?.visible ? tree.tree : null;
  const water = skinWaterState(treeState, tree?.watering ?? false);
  const view = skinSheetView(feedback.phase, water);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      window.clearTimeout(closeTimer.current);
    };
  }, []);

  useEffect(() => {
    const url = photo?.url;
    if (!url) return;
    return () => URL.revokeObjectURL(url);
  }, [photo?.url]);

  useEffect(() => {
    if (open) refreshRef.current();
  }, [open]);

  useEffect(() => {
    if (feedback.phase === "completed" || feedback.phase === "failed" || feedback.phase === "timeout") refreshRef.current();
  }, [feedback.phase]);

  const close = useCallback(() => {
    if (leaving) return;
    setLeaving(true);
    closeTimer.current = window.setTimeout(() => {
      if (feedback.phase === "completed" || feedback.phase === "failed") feedback.resetFeedback();
      pickRef.current += 1;
      setPhoto(null);
      setPreparing(false);
      setNoPhotoChoice(null);
      setConditions([]);
      setNote("");
      setError(null);
      setTapped(false);
      setLeaving(false);
      onClose();
    }, CLOSE_MS);
  }, [feedback, leaving, onClose]);

  const closeLatest = useRef(close);
  closeLatest.current = close;

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus({ preventScroll: true });
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      closeLatest.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  async function pickPhoto(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    const pick = ++pickRef.current;
    setError(null);
    setPreparing(true);
    const prepared = await prepareCheckInPhoto(file);
    if (pick !== pickRef.current) return;
    setPreparing(false);
    if ("error" in prepared) {
      setError(checkInPhotoErrorText(prepared.error, checkIn));
      return;
    }
    setNoPhotoChoice(false);
    setPhoto({ file: prepared.file, url: URL.createObjectURL(prepared.file), blurry: false });
    const blur = await measurePhotoBlur(prepared.file);
    if (blur?.blurry) setPhoto((cur) => (cur?.file === prepared.file ? { ...cur, blurry: true } : cur));
  }

  async function submit() {
    if (sendingRef.current) return;
    const files = !skipMode && photo ? [photo.file] : [];
    if (!skipMode && files.length === 0) return;
    if (skipMode && !isSkipModeReady({ conditions, symptoms: [], userNote: note })) {
      setError(checkIn("skipModeNeedTags"));
      return;
    }
    sendingRef.current = true;
    setError(null);
    const neverCheckedIn = hasNeverCheckedIn(streak.data);
    const funnel = { never_checked_in: neverCheckedIn, skip_mode: skipMode, signed_in: true };
    trackFunnelEvent(FUNNEL_EVENTS.checkInSubmitAttempt, { skip_mode: skipMode, signed_in: true, photo_count: files.length });
    sendFunnelEvent(FIRST_PARTY_FUNNEL_EVENTS.checkInSubmitClicked, { ...funnel, photo_count: files.length });
    const kinds = resolveCheckInFunnelKinds({
      neverCheckedIn,
      reminderKind: resolveCheckInReminderKind({
        today: streakDateKey(),
        signupDay: signupDayKey(user?.created_at),
        streak: streak.data,
      }),
    });
    feedback.beginSubmit();
    try {
      const data = await apiPost<CreateSkinCheckResponseDTO>(
        "/api/v1/skin-checks",
        buildSkinCheckFormData({
          skipMode,
          files,
          title: "",
          userNote: skipMode ? note : "",
          environmentNote: "",
          conditions: skipMode ? conditions : [],
          symptoms: [],
          skillMode,
          locale,
        }),
        { toastOnError: false, timeoutMs: 180_000 },
      );
      if (!data) throw new ApiError("network", { code: "empty_response" });
      sendFunnelEvent(FIRST_PARTY_FUNNEL_EVENTS.checkInSubmitSuccess, { ...funnel, photo_count: files.length });
      for (const kind of kinds) trackFunnelEvent(funnelEventForCheckInKind(kind), { surface: SURFACE });
      if (kinds.includes("first")) clearAwaitingFirstCheckIn(user?.id);
      for (const queryKey of [mascotQueryKey, bedaJournalProgressQueryKey, usageQueryKey, latestSkinCheckQueryKey, routineTodayQueryKey]) {
        void queryClient.invalidateQueries({ queryKey });
      }
      noteCheckInLoi(queryClient.getQueryData<MascotSnapshot | null>(mascotQueryKey) ?? null, files.length > 0);
      if (!mountedRef.current) {
        // The room closed mid-send. /check-in resumes the read from here.
        persistCheckInPending({ checkId: data.check.id, startedAt: Date.now() });
        return;
      }
      feedback.onSubmitSuccess(data);
    } catch (err) {
      const reason = err instanceof ApiError && err.code === "empty_response" ? "empty_response" : checkInSubmitFailReason(err);
      trackFunnelEvent(FUNNEL_EVENTS.checkInSubmitFail, { reason });
      sendFunnelEvent(FIRST_PARTY_FUNNEL_EVENTS.checkInSubmitError, {
        ...funnel,
        status: err instanceof ApiError ? (err.status ?? null) : null,
        reason,
      });
      if (!mountedRef.current) return;
      feedback.onSubmitError();
      setError(skinCheckSubmitErrorText(err, skipMode, checkIn));
    } finally {
      sendingRef.current = false;
    }
    // A timed-out POST may still have saved; the pot knows.
    refreshRef.current();
  }

  function pourWater() {
    setTapped(true);
    tree?.onWater();
  }

  if (!open || typeof document === "undefined") return null;

  const summary = view === "result" && feedback.payload ? summarizeSkinResult(feedback.payload) : null;
  const showWater =
    view === "pot" ||
    view === "result" ||
    ((view === "failed" || view === "timeout") && (water === "ready" || water === "watering" || water === "watered"));

  const waterBlock =
    showWater && treeState ? (
      <WaterBlock
        water={water}
        stage={treeState.stage}
        count={t("game.tree.statusLine", { waters: treeState.waters, required: treeState.required })}
        failed={tapped && water === "ready"}
        justWatered={tapped}
        onWater={pourWater}
        onRefresh={() => refreshRef.current()}
      />
    ) : null;

  const host = document.querySelector<HTMLElement>(".beda-game") ?? document.body;

  return createPortal(
    <div className="beda-skin" data-testid="beda-skin-sheet" data-view={view} data-leaving={leaving ? "1" : "0"}>
      <button type="button" className="beda-skin-shade" tabIndex={-1} aria-label={t("game.spaBoardClose")} onClick={close} />
      <section className="beda-skin-card" role="dialog" aria-modal="true" aria-labelledby="beda-skin-title">
        <span className="beda-skin-handle" aria-hidden />
        <header className="beda-skin-head">
          <h2 id="beda-skin-title">{t("game.tree.skin")}</h2>
          <button ref={closeRef} type="button" className="beda-skin-x" data-testid="beda-skin-close" aria-label={t("game.spaBoardClose")} onClick={close}>
            ×
          </button>
        </header>

        <div className="beda-skin-body">
          {view === "capture" ? (
            <>
              <p className="beda-skin-hint">{skipMode ? t("game.skinSheet.noteHint") : t("game.skinSheet.photoHint")}</p>
              {error ? (
                <p className="beda-skin-error" role="alert" data-testid="beda-skin-error">
                  {error}
                </p>
              ) : null}
              {skipMode ? (
                <>
                  <div className="beda-skin-chips">
                    {BEDA_JOURNAL_CONDITION_IDS.map((id) => (
                      <button
                        key={id}
                        type="button"
                        className="beda-skin-chip"
                        data-testid={`beda-skin-condition-${id}`}
                        aria-pressed={conditions.includes(id)}
                        onClick={() =>
                          setConditions((cur) => (cur.includes(id) ? cur.filter((item) => item !== id) : [...cur, id]))
                        }
                      >
                        {checkIn(`conditions.${id}`)}
                      </button>
                    ))}
                  </div>
                  <textarea
                    className="beda-skin-note"
                    data-testid="beda-skin-note"
                    rows={3}
                    maxLength={500}
                    value={note}
                    placeholder={t("game.skinSheet.notePlaceholder")}
                    aria-label={t("game.skinSheet.notePlaceholder")}
                    onChange={(event) => setNote(event.target.value)}
                  />
                </>
              ) : photo ? (
                <figure className="beda-skin-preview">
                  <img src={photo.url} alt={t("game.skinSheet.previewAlt")} data-testid="beda-skin-preview" />
                  {photo.blurry ? (
                    <figcaption role="status">{checkIn("photoBlurWarning")}</figcaption>
                  ) : null}
                </figure>
              ) : (
                <div className="beda-skin-hero" aria-hidden>
                  <div className="beda-skin-mirror">
                    <BeDaFigure view={player} locale={locale} dress={gameDress(look)} crowd className="w-full" />
                  </div>
                  <PotArt stage={treeState?.stage ?? 1} />
                </div>
              )}
            </>
          ) : null}

          {view === "analyzing" ? (
            <div className="beda-skin-wait" data-testid="beda-skin-analyzing" role="status" aria-live="polite">
              <div className="beda-skin-orb">
                <BeDaFigure view={player} locale={locale} dress={gameDress(look)} crowd className="w-full" />
                {Array.from({ length: 3 }, (_, index) => (
                  <span key={`drop-${index}`} className="beda-skin-drop" aria-hidden />
                ))}
                {Array.from({ length: 4 }, (_, index) => (
                  <span key={`spark-${index}`} className="beda-skin-spark" aria-hidden />
                ))}
              </div>
              <p className="beda-skin-status">
                {feedback.phase === "submitting"
                  ? checkIn("feedbackLoading.submittingTitle")
                  : t(`game.skinSheet.status${(feedback.statusStep % 5) + 1}`)}
              </p>
              <div className="beda-skin-progress" aria-hidden>
                <span style={{ width: `${Math.max(8, feedback.fakeProgress)}%` }} />
              </div>
              {feedback.isSlow ? <p className="beda-skin-hint">{t("game.skinSheet.slow")}</p> : null}
              {showsAnalysisMaintenance({
                analysisPending: feedback.payload?.analysis_pending,
                status: feedback.payload?.analysis.status,
              }) ? (
                <AnalysisMaintenanceNote compact body={t("game.skinSheet.maintenanceBody")} />
              ) : null}
            </div>
          ) : null}

          {view === "timeout" ? (
            <div className="beda-skin-message" data-testid="beda-skin-timeout">
              <h3>{t("game.skinSheet.timeoutTitle")}</h3>
              <p>{checkIn("feedbackLoading.timeoutBody")}</p>
            </div>
          ) : null}

          {view === "failed" ? (
            <div className="beda-skin-message" data-testid="beda-skin-failed" role="alert">
              <h3>{t("game.skinSheet.failedTitle")}</h3>
              <p>{feedback.failureMessage || t("game.skinSheet.failedUnknown")}</p>
            </div>
          ) : null}

          {summary ? <ResultSummary summary={summary} /> : null}

          {view === "pot" ? (
            <div className="beda-skin-message" data-testid="beda-skin-pot">
              <h3>{t(`game.skinSheet.${potTitleKey(water)}`)}</h3>
              <p>{t(`game.skinSheet.${potBodyKey(water)}`)}</p>
            </div>
          ) : null}
        </div>

        <footer className="beda-skin-foot">
          {waterBlock}

          {view === "capture" && skipMode ? (
            <>
              <button type="button" className="beda-skin-btn is-main" data-testid="beda-skin-send" onClick={() => void submit()}>
                {t("game.skinSheet.sendNote")}
              </button>
              <button type="button" className="beda-skin-link" data-testid="beda-skin-use-photo" onClick={() => { setNoPhotoChoice(false); setError(null); }}>
                {t("game.skinSheet.usePhoto")}
              </button>
            </>
          ) : null}

          {view === "capture" && !skipMode && photo ? (
            <div className="beda-skin-row">
              <button type="button" className="beda-skin-btn is-soft" data-testid="beda-skin-retake" onClick={() => { pickRef.current += 1; setPhoto(null); setError(null); }}>
                {t("game.skinSheet.retake")}
              </button>
              <button type="button" className="beda-skin-btn is-main" data-testid="beda-skin-send" onClick={() => void submit()}>
                {t("game.skinSheet.confirm")}
              </button>
            </div>
          ) : null}

          {view === "capture" && !skipMode && !photo ? (
            <>
              <button type="button" className="beda-skin-btn is-main" data-testid="beda-skin-camera" disabled={preparing} onClick={() => cameraRef.current?.click()}>
                <CameraIcon />
                {preparing ? t("game.skinSheet.preparing") : t("game.skinSheet.camera")}
              </button>
              <button type="button" className="beda-skin-btn is-soft" data-testid="beda-skin-library" disabled={preparing} onClick={() => libraryRef.current?.click()}>
                {t("game.skinSheet.library")}
              </button>
              <button type="button" className="beda-skin-link" data-testid="beda-skin-no-photo" onClick={() => { setNoPhotoChoice(true); setError(null); }}>
                {t("game.skinSheet.noPhoto")}
              </button>
              <p className="beda-skin-privacy">{privacy("uploadConsent")}</p>
            </>
          ) : null}

          {view === "timeout" ? (
            <button type="button" className="beda-skin-btn is-main" onClick={feedback.retryPolling}>
              {checkIn("feedbackLoading.retryPolling")}
            </button>
          ) : null}

          {view === "failed" && !showWater ? (
            <button type="button" className="beda-skin-btn is-main" data-testid="beda-skin-retry" onClick={feedback.resetFeedback}>
              {checkIn("coach.retry")}
            </button>
          ) : null}

          {view === "result" || view === "pot" ? (
            <button type="button" className={water === "watered" ? "beda-skin-btn is-main" : "beda-skin-link"} data-testid="beda-skin-done" onClick={close}>
              {t("game.skinSheet.back")}
            </button>
          ) : null}
        </footer>

        <input ref={cameraRef} type="file" accept={CHECKIN_PHOTO_ACCEPT} capture="user" hidden data-testid="beda-skin-camera-input" onChange={(event) => void pickPhoto(event)} />
        <input ref={libraryRef} type="file" accept={CHECKIN_PHOTO_ACCEPT} hidden data-testid="beda-skin-library-input" onChange={(event) => void pickPhoto(event)} />
      </section>
    </div>,
    host,
  );
}

function potTitleKey(water: SkinWaterState): "readyTitle" | "wateredTitle" | "bloomedTitle" | "endedTitle" {
  if (water === "watered") return "wateredTitle";
  if (water === "bloomed") return "bloomedTitle";
  if (water === "ended") return "endedTitle";
  return "readyTitle";
}

function potBodyKey(water: SkinWaterState): "readyBody" | "wateredBody" | "bloomedBody" | "endedBody" {
  if (water === "watered") return "wateredBody";
  if (water === "bloomed") return "bloomedBody";
  if (water === "ended") return "endedBody";
  return "readyBody";
}

function ResultSummary({ summary }: { summary: SkinResultSummary }) {
  const t = useTranslations("mascot");
  const checkIn = useTranslations("checkIn");
  return (
    <div className="beda-skin-result" data-testid="beda-skin-result">
      {summary.streakDays != null || summary.evidence !== "ok" ? (
        <p className="beda-skin-tags">
          {summary.streakDays != null ? <span>{t("game.skinSheet.streak", { count: summary.streakDays })}</span> : null}
          {summary.evidence === "skip" ? <span>{checkIn("coach.chipSkip")}</span> : null}
          {summary.evidence === "limited" ? <span>{checkIn("coach.chipLimited")}</span> : null}
        </p>
      ) : null}
      {summary.headline ? (
        <p className="beda-skin-headline" data-testid="beda-skin-headline">
          {summary.headline}
        </p>
      ) : null}
      {summary.gauges.length > 0 ? (
        <ul className="beda-skin-gauges" aria-label={checkIn("coach.softGauges")}>
          {summary.gauges.map((gauge) => {
            const feel = softGaugeFeelKey(gauge.value);
            return (
              <li key={gauge.key} data-feel={feel}>
                <span>{checkIn(GAUGE_LABEL[gauge.key])}</span>
                <b>{checkIn(`coach.${feel}`)}</b>
                <i aria-hidden>
                  <i style={{ width: `${Math.round(Math.min(1, Math.max(0.08, gauge.value)) * 100)}%` }} />
                </i>
              </li>
            );
          })}
        </ul>
      ) : null}
      {summary.todos.length > 0 ? (
        <div className="beda-skin-todos">
          <h3>{checkIn("coach.careSuggestions")}</h3>
          <ul>
            {summary.todos.map((todo, index) => (
              <li key={`${index}-${todo}`}>{todo}</li>
            ))}
          </ul>
        </div>
      ) : null}
      {summary.safety ? <p className="beda-skin-safety">{summary.safety}</p> : null}
      {summary.disclaimer ? <p className="beda-skin-privacy">{summary.disclaimer}</p> : null}
    </div>
  );
}

function WaterBlock({
  water,
  stage,
  count,
  failed,
  justWatered,
  onWater,
  onRefresh,
}: {
  water: SkinWaterState;
  stage: number;
  count: string;
  failed: boolean;
  justWatered: boolean;
  onWater: () => void;
  onRefresh: () => void;
}) {
  const t = useTranslations("mascot");
  if (water === "ready" || water === "watering") {
    return (
      <>
        {failed ? (
          <p className="beda-skin-error" role="alert">
            {t("game.skinSheet.waterFailed")}
          </p>
        ) : null}
        <button type="button" className="beda-skin-btn is-water" data-testid="beda-skin-water" disabled={water === "watering"} onClick={onWater}>
          <span aria-hidden>💧</span>
          {water === "watering" ? t("game.skinSheet.watering") : t("game.skinSheet.waterNow")}
        </button>
      </>
    );
  }
  if (water === "locked") {
    return (
      <button type="button" className="beda-skin-btn is-soft" data-testid="beda-skin-recheck" onClick={onRefresh}>
        {t("game.skinSheet.recheck")}
      </button>
    );
  }
  if (water === "none") return null;
  return (
    <div className="beda-skin-pot" data-testid="beda-skin-pot-card" data-water={water} role="status">
      <PotArt stage={stage} />
      <span>
        <strong>
          {water === "watered"
            ? justWatered
              ? t("game.skinSheet.wateredNow")
              : t("game.tree.done")
            : water === "bloomed"
              ? t("game.tree.bloomed")
              : t("game.tree.ended")}
        </strong>
        <small data-testid="beda-skin-count">{count}</small>
      </span>
    </div>
  );
}

/** Plant and pot share one 200×260 canvas, so they stack in the same box. */
function PotArt({ stage }: { stage: number }) {
  return (
    <span className="beda-skin-pot-art" aria-hidden>
      <img src={mascotAssetUrl(treePlantSrc(stage))} alt="" />
      <img src={mascotAssetUrl(treePotSrc())} alt="" />
    </span>
  );
}

function CameraIcon() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden>
      <path
        d="M4 8h3l1.6-2.4h6.8L17 8h3a1.5 1.5 0 0 1 1.5 1.5v8A1.5 1.5 0 0 1 20 19H4a1.5 1.5 0 0 1-1.5-1.5v-8A1.5 1.5 0 0 1 4 8z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="13" r="3.4" fill="none" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  );
}
