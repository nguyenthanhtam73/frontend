"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";

import { BedaJournalFormSkeleton } from "@/components/mascot/game/beda-room-sheet-skeleton";
import { GameIcon } from "@/components/mascot/game/icons";
import { ApiError, apiPost } from "@/lib/api-client";
import { usageQueryKey } from "@/lib/api/usage";
import { streakQueryKey } from "@/lib/api/streak";
import { latestSkinCheckQueryKey } from "@/lib/affiliate/latest-skin-check";
import {
  BEDA_JOURNAL_CONDITION_IDS,
  BEDA_JOURNAL_SYMPTOM_IDS,
  bedaJournalProgressQueryKey,
  bedaJournalTodayKey,
  buildJournalCheckInFormData,
  emptyBedaJournalDraft,
  fetchBedaJournalTimeline,
  formatJournalTime,
  isJournalCheckedInToday,
  recentJournalHistory,
  shouldShowJournalFormAfterLoad,
  todayJournalEntry,
  validateJournalDraft,
  type BedaJournalDraft,
} from "@/lib/mascot/game/beda-journal";
import {
  BEDA_SHEET_CACHE,
  bedaSheetAwaitingFirstPayload,
  bedaSheetUserScope,
  readBedaSheetMemoryCache,
  writeBedaSheetMemoryCache,
} from "@/lib/mascot/game/beda-sheet-cache";
import { noteCheckInLoi } from "@/lib/mascot/loi-noi";
import { useAuthStore } from "@/lib/stores/auth-store";
import { mascotQueryKey } from "@/lib/mascot/query-key";
import type { MascotSnapshot } from "@/lib/mascot/model";
import { formatCheckDate } from "@/lib/progress/format-check-date";
import { prepareCheckInPhoto, type PrepareCheckInPhotoError } from "@/lib/check-in/prepare-check-in-photo";
import { CHECKIN_PHOTO_MAX_MB } from "@/lib/check-in/photo-upload-validation";
import { toPublicCopy } from "@/lib/check-in/public-copy";
import { routineTodayQueryKey } from "@/lib/routine/today-query";
import { useSkillStore } from "@/lib/stores/skill-store";
import type { ProgressEntryDTO, ProgressTimelineDTO } from "@/lib/types/progress";
import type { CreateSkinCheckResponseDTO } from "@/lib/types/skin-check";

export type BedaJournalDevPreview =
  | {
      mode: "form";
      /** Unit-test hook: fixed symptoms panel + selected chips without live query. */
      symptomsPreview?: { panelOpen: boolean; symptomIds: string[] };
    }
  | { mode: "today"; entries: ProgressEntryDTO[] }
  | { mode: "load_error" };

export function BeDaJournalSheet({
  open,
  locale,
  devPreview,
  onClose,
}: {
  open: boolean;
  locale: string;
  devPreview?: BedaJournalDevPreview;
  onClose: () => void;
}) {
  const t = useTranslations("mascot");
  const queryClient = useQueryClient();
  const skillMode = useSkillStore((s) => s.mode);
  const today = bedaJournalTodayKey();
  const userId = useAuthStore((s) => s.user?.id);
  const sheetScope = bedaSheetUserScope(userId);
  const cachedTimeline = useMemo(
    () => readBedaSheetMemoryCache<ProgressTimelineDTO>(BEDA_SHEET_CACHE.journalProgress, sheetScope),
    [sheetScope],
  );
  const [draft, setDraft] = useState<BedaJournalDraft>(() => {
    if (devPreview?.mode === "form" && devPreview.symptomsPreview) {
      return { ...emptyBedaJournalDraft(), symptoms: [...devPreview.symptomsPreview.symptomIds] };
    }
    return emptyBedaJournalDraft();
  });
  const [symptomsOpen, setSymptomsOpen] = useState(
    () => devPreview?.mode === "form" && devPreview.symptomsPreview?.panelOpen === true,
  );
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [photoPreparing, setPhotoPreparing] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const checkInCopy = useTranslations("checkIn");

  const progressQuery = useQuery({
    queryKey: bedaJournalProgressQueryKey,
    queryFn: async () => {
      const data = await fetchBedaJournalTimeline();
      writeBedaSheetMemoryCache(BEDA_SHEET_CACHE.journalProgress, data, sheetScope);
      return data;
    },
    enabled: open && !devPreview && !!sheetScope,
    staleTime: 60_000,
    retry: false,
    refetchOnWindowFocus: false,
    ...(cachedTimeline ? { initialData: cachedTimeline } : {}),
  });

  const entries = useMemo(() => {
    if (devPreview?.mode === "today") return devPreview.entries;
    if (devPreview?.mode === "form" || devPreview?.mode === "load_error") return [];
    return progressQuery.data?.entries ?? [];
  }, [devPreview, progressQuery.data]);

  const loadError = devPreview?.mode === "load_error" || progressQuery.isError;
  const awaitingPayload = !devPreview && bedaSheetAwaitingFirstPayload(progressQuery.data, loadError);
  const checkedInToday = isJournalCheckedInToday(entries, today);
  const todayEntry = todayJournalEntry(entries, today);
  const history = recentJournalHistory(entries, today, 7);
  const showForm =
    !awaitingPayload && shouldShowJournalFormAfterLoad({ loadError, checkedInToday });
  const validation = validateJournalDraft(draft);
  const canSubmit = validation.ok && !submitting && !photoPreparing;

  useEffect(() => {
    if (!open) return;
    setSubmitError(null);
    if (devPreview?.mode === "form") {
      const preview = devPreview.symptomsPreview;
      if (preview) {
        setDraft({ ...emptyBedaJournalDraft(), symptoms: [...preview.symptomIds] });
        setSymptomsOpen(preview.panelOpen);
      } else {
        setDraft(emptyBedaJournalDraft());
        setSymptomsOpen(false);
      }
      setPhotoError(null);
      setPhotoPreparing(false);
    } else if (!devPreview) {
      setDraft(emptyBedaJournalDraft());
      setPhotoError(null);
      setPhotoPreparing(false);
      setSymptomsOpen(false);
    }
  }, [open, devPreview]);

  const handlePhotoSelected = async (file: File) => {
    setPhotoPreparing(true);
    setPhotoError(null);
    try {
      const prepared = await prepareCheckInPhoto(file);
      if ("error" in prepared) {
        setPhotoError(checkInPhotoErrorMessage(checkInCopy, prepared.error));
        return;
      }
      setDraft((cur) => ({ ...cur, photoFile: prepared.file }));
    } finally {
      setPhotoPreparing(false);
    }
  };

  const toggleCondition = (id: string) => {
    setDraft((cur) => {
      const on = cur.conditions.includes(id);
      return {
        ...cur,
        conditions: on ? cur.conditions.filter((c) => c !== id) : [...cur.conditions, id],
      };
    });
  };

  const toggleSymptom = (id: string) => {
    setDraft((cur) => {
      const on = cur.symptoms.includes(id);
      return {
        ...cur,
        symptoms: on ? cur.symptoms.filter((c) => c !== id) : [...cur.symptoms, id],
      };
    });
  };

  const invalidateAfterCheckIn = useCallback(async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: bedaJournalProgressQueryKey }),
      queryClient.invalidateQueries({ queryKey: mascotQueryKey }),
      queryClient.invalidateQueries({ queryKey: streakQueryKey }),
      queryClient.invalidateQueries({ queryKey: usageQueryKey }),
      queryClient.invalidateQueries({ queryKey: latestSkinCheckQueryKey }),
      queryClient.invalidateQueries({ queryKey: routineTodayQueryKey }),
    ]);
  }, [queryClient]);

  const submit = async () => {
    if (!validation.ok) {
      setSubmitError(
        validation.reason === "need_photo"
          ? t("game.journalNeedPhoto")
          : t("game.journalNeedTags"),
      );
      return;
    }
    setSubmitting(true);
    setSubmitError(null);
    try {
      const fd = buildJournalCheckInFormData({ draft, locale, skillMode });
      const data = await apiPost<CreateSkinCheckResponseDTO>("/api/v1/skin-checks", fd, {
        toastOnError: false,
        timeoutMs: 180_000,
      });
      if (!data) {
        setSubmitError(t("game.journalSubmitError"));
        return;
      }
      const hadPhoto = draft.photoFile != null;
      noteCheckInLoi(
        queryClient.getQueryData<MascotSnapshot | null>(mascotQueryKey) ?? null,
        hadPhoto,
      );
      await invalidateAfterCheckIn();
      setDraft(emptyBedaJournalDraft());
    } catch (err) {
      const msg =
        err instanceof ApiError && err.serverMessage
          ? err.serverMessage
          : t("game.journalSubmitError");
      setSubmitError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const retryLoad = () => {
    void progressQuery.refetch();
  };

  if (!open) return null;

  return (
    <div className="beda-journal-overlay" data-testid="beda-journal-overlay" onClick={onClose}>
      <div
        className="beda-card beda-sheet beda-journal-sheet"
        role="dialog"
        aria-modal="true"
        aria-label={t("game.journalTitle")}
        data-testid="beda-journal-sheet"
        data-journal-view={
          loadError ? "error" : awaitingPayload ? "loading" : showForm ? "form" : checkedInToday ? "today" : "loading"
        }
        onClick={(event) => event.stopPropagation()}
      >
        <span className="beda-sheet-handle" aria-hidden />
        <div className="beda-journal-sheet-top">
          <div className="beda-sheet-head">
            <h2>
              <GameIcon name="care" className="beda-ico-sm" />
              {t("game.journalTitle")}
            </h2>
            <button
              type="button"
              className="beda-sheet-x"
              data-testid="beda-journal-close"
              aria-label={t("game.careClose")}
              onClick={onClose}
            >
              <svg viewBox="0 0 32 32" className="beda-ico-sm" aria-hidden>
                <path d="M9 9l14 14M23 9 9 23" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
              </svg>
            </button>
          </div>
        </div>

        <div className="beda-journal-sheet-body">
          {awaitingPayload ? (
            <BedaJournalFormSkeleton />
          ) : loadError ? (
            <div className="beda-journal-error" data-testid="beda-journal-load-error">
              <p>{t("game.journalLoadError")}</p>
            </div>
          ) : showForm ? (
            <JournalForm
              draft={draft}
              submitError={submitError}
              t={t}
              symptomsOpen={symptomsOpen}
              onToggleSymptomsOpen={() => setSymptomsOpen((v) => !v)}
              photoInputRef={photoInputRef}
              onToggleCondition={toggleCondition}
              onToggleSymptom={toggleSymptom}
              onNoteChange={(userNote) => setDraft((cur) => ({ ...cur, userNote }))}
              photoPreparing={photoPreparing}
              photoError={photoError}
              onPickPhoto={() => photoInputRef.current?.click()}
              onPhotoSelected={(file) => void handlePhotoSelected(file)}
              onClearPhoto={() => {
                setPhotoError(null);
                setDraft((cur) => ({ ...cur, photoFile: null }));
              }}
            />
          ) : todayEntry ? (
            <JournalTodaySummary entry={todayEntry} history={history} locale={locale} t={t} />
          ) : (
            <p className="beda-journal-muted">{t("game.journalLoading")}</p>
          )}
        </div>

        <div className="beda-journal-sheet-foot">
          {loadError ? (
            <button
              type="button"
              className="beda-routine-retry"
              data-testid="beda-journal-retry-load"
              onClick={retryLoad}
            >
              {t("game.tryAgain")}
            </button>
          ) : showForm ? (
            <>
              <p className="beda-journal-foot-hint">{t("game.journalSubmitHint")}</p>
              <button
                type="button"
                className="beda-journal-submit"
                data-testid="beda-journal-submit"
                disabled={!canSubmit}
                onClick={() => void submit()}
              >
                {submitting ? t("game.journalSubmitting") : t("game.journalSubmit")}
              </button>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function JournalForm({
  draft,
  submitError,
  t,
  symptomsOpen,
  onToggleSymptomsOpen,
  photoInputRef,
  onToggleCondition,
  onToggleSymptom,
  onNoteChange,
  onPickPhoto,
  photoPreparing,
  photoError,
  onPhotoSelected,
  onClearPhoto,
}: {
  draft: BedaJournalDraft;
  submitError: string | null;
  t: ReturnType<typeof useTranslations<"mascot">>;
  symptomsOpen: boolean;
  onToggleSymptomsOpen: () => void;
  photoPreparing: boolean;
  photoError: string | null;
  photoInputRef: React.RefObject<HTMLInputElement | null>;
  onToggleCondition: (id: string) => void;
  onToggleSymptom: (id: string) => void;
  onNoteChange: (note: string) => void;
  onPickPhoto: () => void;
  onPhotoSelected: (file: File) => void;
  onClearPhoto: () => void;
}) {
  const checkIn = useTranslations("checkIn");
  const symptomCount = draft.symptoms.length;
  return (
    <div className="beda-journal-form" data-testid="beda-journal-form">
      {submitError ? (
        <p className="beda-journal-inline-error" role="alert" data-testid="beda-journal-submit-error">
          {submitError}
        </p>
      ) : null}
      <p className="beda-journal-section-title">{t("game.journalSectionFeelings")}</p>
      <div className="beda-journal-chips">
        {BEDA_JOURNAL_CONDITION_IDS.map((id) => {
          const on = draft.conditions.includes(id);
          return (
            <button
              key={id}
              type="button"
              className={on ? "beda-journal-chip is-on" : "beda-journal-chip"}
              data-testid={`beda-journal-condition-${id}`}
              aria-pressed={on}
              onClick={() => onToggleCondition(id)}
            >
              {checkIn(`conditions.${id}` as "conditions.dry")}
            </button>
          );
        })}
      </div>
      <div className="beda-journal-symptoms-block">
        <button
          type="button"
          className={
            symptomsOpen || symptomCount > 0
              ? "beda-journal-symptoms-toggle is-open"
              : "beda-journal-symptoms-toggle"
          }
          data-testid="beda-journal-symptoms-toggle"
          aria-expanded={symptomsOpen}
          onClick={onToggleSymptomsOpen}
        >
          <span>{t("game.journalSymptomsToggle")}</span>
          {symptomCount > 0 ? (
            <span className="beda-journal-symptoms-badge" data-testid="beda-journal-symptoms-count">
              {t("game.journalSymptomsSelected", { count: symptomCount })}
            </span>
          ) : (
            <span className="beda-journal-symptoms-add">+ {t("game.journalSymptomsAdd")}</span>
          )}
          <ChevronDown className={symptomsOpen ? "beda-journal-chevron is-up" : "beda-journal-chevron"} />
        </button>
        {symptomsOpen ? (
          <div className="beda-journal-chips beda-journal-chips-secondary" data-testid="beda-journal-symptoms">
            {BEDA_JOURNAL_SYMPTOM_IDS.map((id) => {
              const on = draft.symptoms.includes(id);
              return (
                <button
                  key={id}
                  type="button"
                  className={on ? "beda-journal-chip is-on" : "beda-journal-chip"}
                  data-testid={`beda-journal-symptom-${id}`}
                  aria-pressed={on}
                  onClick={() => onToggleSymptom(id)}
                >
                  {checkIn(`symptoms.${id}` as "symptoms.itching")}
                </button>
              );
            })}
          </div>
        ) : null}
      </div>
      <label className="beda-journal-section-title" htmlFor="beda-journal-note">
        {t("game.journalNoteLabel")}
      </label>
      <textarea
        id="beda-journal-note"
        className="beda-journal-textarea"
        data-testid="beda-journal-note"
        rows={2}
        value={draft.userNote}
        placeholder={t("game.journalNotePlaceholder")}
        onChange={(event) => onNoteChange(event.target.value)}
      />
      <JournalPhotoBlock
        draft={draft}
        t={t}
        photoPreparing={photoPreparing}
        photoError={photoError}
        photoInputRef={photoInputRef}
        onPickPhoto={onPickPhoto}
        onPhotoSelected={onPhotoSelected}
        onClearPhoto={onClearPhoto}
      />
    </div>
  );
}

function ChevronDown({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 20" className={className} aria-hidden>
      <path d="M5 8l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function JournalPhotoBlock({
  draft,
  t,
  photoPreparing,
  photoError,
  photoInputRef,
  onPickPhoto,
  onPhotoSelected,
  onClearPhoto,
}: {
  draft: BedaJournalDraft;
  t: ReturnType<typeof useTranslations<"mascot">>;
  photoPreparing: boolean;
  photoError: string | null;
  photoInputRef: React.RefObject<HTMLInputElement | null>;
  onPickPhoto: () => void;
  onPhotoSelected: (file: File) => void;
  onClearPhoto: () => void;
}) {
  const checkIn = useTranslations("checkIn");
  return (
    <div className="beda-journal-photo-row">
      <input
        ref={photoInputRef}
        type="file"
        accept="image/*"
        className="beda-journal-photo-input"
        data-testid="beda-journal-photo-input"
        disabled={photoPreparing}
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) onPhotoSelected(file);
          event.target.value = "";
        }}
      />
      <button
        type="button"
        className="beda-journal-photo-btn"
        data-testid="beda-journal-photo-btn"
        disabled={photoPreparing}
        onClick={onPickPhoto}
      >
        {photoPreparing ? checkIn("photoPreparing") : t("game.journalAddPhoto")}
      </button>
      {photoError ? (
        <p className="beda-journal-inline-error beda-journal-photo-error" role="alert">
          {photoError}
        </p>
      ) : null}
      {draft.photoFile ? (
        <button type="button" className="beda-journal-photo-clear" onClick={onClearPhoto}>
          {t("game.journalClearPhoto")}
        </button>
      ) : (
        <span className="beda-journal-photo-hint">{t("game.journalPhotoOptional")}</span>
      )}
    </div>
  );
}

function JournalTodaySummary({
  entry,
  history,
  locale,
  t,
}: {
  entry: ProgressEntryDTO;
  history: ProgressEntryDTO[];
  locale: string;
  t: ReturnType<typeof useTranslations<"mascot">>;
}) {
  const checkIn = useTranslations("checkIn");
  const when = formatCheckDate(entry.check_date, locale);
  const time = formatJournalTime(entry.created_at, locale);
  const tags = [...(entry.tags ?? []), ...(entry.symptoms ?? [])];
  const note = entry.user_note?.trim();
  const snippet = entry.snippet ? toPublicCopy(entry.snippet).trim() : "";
  const thumb = entry.image_urls?.[0];
  const labelTag = (raw: string) => {
    const condition = translateTag(checkIn, `conditions.${raw}`);
    if (condition !== `conditions.${raw}`) return condition;
    const symptom = translateTag(checkIn, `symptoms.${raw}`);
    if (symptom !== `symptoms.${raw}`) return symptom;
    return raw;
  };

  return (
    <div className="beda-journal-done" data-testid="beda-journal-today">
      <article className="beda-journal-today-card">
        <header className="beda-journal-today-head">
          <h3>{t("game.journalTodayTitle")}</h3>
          <span>
            {when}
            {time ? ` · ${time}` : ""}
          </span>
        </header>
        {thumb ? (
          <div className="beda-journal-thumb-wrap">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={thumb} alt="" className="beda-journal-thumb" decoding="async" />
          </div>
        ) : null}
        {tags.length > 0 ? (
          <ul className="beda-journal-tag-list">
            {tags.map((tag) => (
              <li key={tag}>{labelTag(tag)}</li>
            ))}
          </ul>
        ) : null}
        {note ? <p className="beda-journal-today-note">{note}</p> : null}
        {snippet ? <p className="beda-journal-today-snippet">{snippet}</p> : null}
        <p className="beda-journal-today-done-hint">{t("game.journalTodayDoneHint")}</p>
      </article>

      {history.length > 0 ? (
        <section className="beda-journal-history" aria-label={t("game.journalHistoryTitle")}>
          <h4>{t("game.journalHistoryTitle")}</h4>
          <ul>
            {history.map((row) => (
              <li key={row.id} className="beda-journal-history-card">
                <span className="beda-journal-history-date">{formatCheckDate(row.check_date, locale)}</span>
                <span className="beda-journal-history-meta">
                  {row.user_note?.trim() ||
                    (row.tags?.[0] ? labelTag(row.tags[0]) : t("game.journalHistoryUntitled"))}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <p className="beda-journal-muted">{t("game.journalHistoryEmpty")}</p>
      )}
    </div>
  );
}

function translateTag(
  checkInMessages: ReturnType<typeof useTranslations<"checkIn">>,
  key: string,
): string {
  try {
    return checkInMessages(key as "conditions.dry");
  } catch {
    return key;
  }
}

function checkInPhotoErrorMessage(
  messages: ReturnType<typeof useTranslations<"checkIn">>,
  code: PrepareCheckInPhotoError,
): string {
  switch (code) {
    case "empty":
      return messages("photoErrorEmpty");
    case "invalid_type":
      return messages("photoErrorInvalidTypeShort");
    case "too_large":
      return messages("photoErrorTooLargeShort", { maxMb: CHECKIN_PHOTO_MAX_MB });
    case "heic_convert_failed":
      return messages("photoErrorHeicConvert");
    default:
      return messages("photoErrorInvalidTypeShort");
  }
}