"use client";

import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";

import { BedaProgressBodySkeleton } from "@/components/mascot/game/beda-room-sheet-skeleton";
import { GameIcon } from "@/components/mascot/game/icons";
import { Feature } from "@/lib/premium/features";
import { useFeatureGate } from "@/lib/premium/use-feature-gate";
import {
  BEDA_PROGRESS_RANGE_OPTIONS,
  bedaProgressContentView,
  bedaProgressQueryKey,
  defaultBeforeAfterPhotos,
  entriesWithPhotos,
  fetchBedaProgressTimeline,
  flattenProgressPhotos,
  formatProgressTrendCopy,
  progressOverallSeries,
} from "@/lib/mascot/game/beda-progress";
import {
  BEDA_SHEET_CACHE,
  bedaSheetAwaitingFirstPayload,
  bedaSheetUserScope,
  readBedaSheetMemoryCache,
  writeBedaSheetMemoryCache,
} from "@/lib/mascot/game/beda-sheet-cache";
import { useAuthStore } from "@/lib/stores/auth-store";
import { formatCheckDate } from "@/lib/progress/format-check-date";
import type { ProgressEntryDTO, ProgressRangeKey, ProgressTimelineDTO } from "@/lib/types/progress";

export type BedaProgressDevPreview =
  | { mode: "populated"; data: ProgressTimelineDTO }
  | { mode: "single"; data: ProgressTimelineDTO }
  | { mode: "empty"; data: ProgressTimelineDTO }
  | { mode: "load_error" };

const FREE_LOCKED: ReadonlySet<ProgressRangeKey> = new Set(["180", "all"]);

function isRangeLocked(range: ProgressRangeKey, premium: boolean): boolean {
  return !premium && FREE_LOCKED.has(range);
}

export function BeDaProgressSheet({
  open,
  locale,
  devPreview,
  onClose,
  onOpenJournal,
}: {
  open: boolean;
  locale: string;
  devPreview?: BedaProgressDevPreview;
  onClose: () => void;
  onOpenJournal: () => void;
}) {
  const t = useTranslations("mascot");
  const progressGate = useFeatureGate(Feature.ProgressFullHistory);
  const [range, setRange] = useState<ProgressRangeKey>("30");
  const [beforeEntryId, setBeforeEntryId] = useState<string | null>(null);
  const [afterEntryId, setAfterEntryId] = useState<string | null>(null);
  const userId = useAuthStore((s) => s.user?.id);
  const sheetScope = bedaSheetUserScope(userId);
  const cacheNs = BEDA_SHEET_CACHE.progressTimeline(range);
  const cachedTimeline = useMemo(
    () => readBedaSheetMemoryCache<ProgressTimelineDTO>(cacheNs, sheetScope),
    [cacheNs, sheetScope],
  );

  const progressQuery = useQuery({
    queryKey: bedaProgressQueryKey(range),
    queryFn: async () => {
      const data = await fetchBedaProgressTimeline(range);
      writeBedaSheetMemoryCache(cacheNs, data, sheetScope);
      return data;
    },
    enabled: open && !devPreview && !!sheetScope,
    staleTime: 60_000,
    retry: false,
    refetchOnWindowFocus: false,
    ...(cachedTimeline ? { initialData: cachedTimeline } : {}),
  });

  const timeline = useMemo((): ProgressTimelineDTO | null => {
    if (!devPreview) return progressQuery.data ?? null;
    if (devPreview.mode === "load_error") return null;
    return devPreview.data;
  }, [devPreview, progressQuery.data]);

  const loadError = devPreview?.mode === "load_error" || progressQuery.isError;
  const awaitingPayload = !devPreview && bedaSheetAwaitingFirstPayload(progressQuery.data, loadError);

  const entries = timeline?.entries ?? [];
  const photoItems = useMemo(() => flattenProgressPhotos(entries), [entries]);
  const photoEntries = useMemo(() => entriesWithPhotos(entries), [entries]);
  const contentView = bedaProgressContentView(photoItems.length);

  useEffect(() => {
    if (!open) return;
    setBeforeEntryId(null);
    setAfterEntryId(null);
  }, [open, range, timeline?.to]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const retryLoad = () => {
    void progressQuery.refetch();
  };

  const handleRangePick = (next: ProgressRangeKey) => {
    if (isRangeLocked(next, progressGate.isPremium)) return;
    setRange(next);
  };

  const sheetView = loadError
    ? "error"
    : awaitingPayload
      ? "loading"
      : contentView === "empty"
        ? "empty"
        : contentView;

  if (!open) return null;

  const defaults = defaultBeforeAfterPhotos(photoItems);
  const beforeEntry =
    photoEntries.find((e) => e.id === (beforeEntryId ?? photoEntries[photoEntries.length - 1]?.id)) ??
    photoEntries[photoEntries.length - 1];
  const afterEntry =
    photoEntries.find((e) => e.id === (afterEntryId ?? photoEntries[0]?.id)) ?? photoEntries[0];
  const beforeUrl = beforeEntry?.image_urls?.[0];
  const afterUrl = afterEntry?.image_urls?.[0];
  const overallSeries = progressOverallSeries(entries);
  const trendLine = formatProgressTrendCopy(t, timeline?.summary?.comparison);

  return (
    <div className="beda-progress-overlay" data-testid="beda-progress-overlay" onClick={onClose}>
      <div
        className="beda-card beda-sheet beda-progress-sheet"
        role="dialog"
        aria-modal="true"
        aria-label={t("game.progressTitle")}
        data-testid="beda-progress-sheet"
        data-progress-view={sheetView}
        onClick={(event) => event.stopPropagation()}
      >
        <span className="beda-sheet-handle" aria-hidden />
        <div className="beda-progress-sheet-top">
          <div className="beda-sheet-head">
            <h2>
              <GameIcon name="care" className="beda-ico-sm" />
              {t("game.progressTitle")}
            </h2>
            <button
              type="button"
              className="beda-sheet-x"
              data-testid="beda-progress-close"
              aria-label={t("game.careClose")}
              onClick={onClose}
            >
              <svg viewBox="0 0 32 32" className="beda-ico-sm" aria-hidden>
                <path d="M9 9l14 14M23 9 9 23" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
              </svg>
            </button>
          </div>
          <p className="beda-progress-subtitle">{t("game.progressSubtitle")}</p>
          {!loadError ? (
            <ProgressRangeTabs
              active={range}
              locked={FREE_LOCKED}
              premium={progressGate.isPremium}
              onPick={handleRangePick}
              t={t}
            />
          ) : null}
        </div>

        <div className="beda-progress-sheet-body">
          {awaitingPayload ? (
            <BedaProgressBodySkeleton />
          ) : loadError ? (
            <div className="beda-progress-error" data-testid="beda-progress-load-error">
              <p>{t("game.progressLoadError")}</p>
            </div>
          ) : contentView === "empty" ? (
            <ProgressEmptyBody
              t={t}
              onOpenJournal={() => {
                onClose();
                onOpenJournal();
              }}
            />
          ) : contentView === "single" && defaults.after ? (
            <ProgressSingleBody
              locale={locale}
              url={defaults.after.url}
              checkDate={defaults.after.checkDate}
              overall={defaults.after.overall}
              t={t}
            />
          ) : contentView === "compare" && beforeUrl && afterUrl && beforeEntry && afterEntry ? (
            <ProgressCompareBody
              locale={locale}
              photoEntries={photoEntries}
              beforeEntry={beforeEntry}
              afterEntry={afterEntry}
              beforeUrl={beforeUrl}
              afterUrl={afterUrl}
              beforeOverall={beforeEntry.gauges?.overall}
              afterOverall={afterEntry.gauges?.overall}
              onBeforePick={setBeforeEntryId}
              onAfterPick={setAfterEntryId}
              streak={timeline?.summary.streak_days ?? 0}
              totalChecks={timeline?.summary.total_checks ?? 0}
              trendLine={trendLine}
              overallSeries={overallSeries}
              t={t}
            />
          ) : (
            <p className="beda-progress-muted">{t("game.progressLoading")}</p>
          )}
        </div>

        <div className="beda-progress-sheet-foot">
          {loadError ? (
            <button
              type="button"
              className="beda-progress-retry"
              data-testid="beda-progress-retry-load"
              onClick={retryLoad}
            >
              {t("game.tryAgain")}
            </button>
          ) : contentView === "single" ? (
            <button
              type="button"
              className="beda-progress-primary"
              data-testid="beda-progress-open-journal"
              onClick={() => {
                onClose();
                onOpenJournal();
              }}
            >
              {t("game.progressSingleCta")}
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function ProgressRangeTabs({
  active,
  locked,
  premium,
  onPick,
  t,
}: {
  active: ProgressRangeKey;
  locked: ReadonlySet<ProgressRangeKey>;
  premium: boolean;
  onPick: (range: ProgressRangeKey) => void;
  t: ReturnType<typeof useTranslations<"mascot">>;
}) {
  return (
    <div className="beda-progress-range" role="tablist" aria-label={t("game.progressRangeLabel")}>
      {BEDA_PROGRESS_RANGE_OPTIONS.map((key) => {
        const isLocked = !premium && locked.has(key);
        const on = active === key;
        return (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={on}
            aria-disabled={isLocked || undefined}
            data-testid={`beda-progress-range-${key}`}
            className={
              on ? "beda-progress-range-tab is-on" : isLocked ? "beda-progress-range-tab is-locked" : "beda-progress-range-tab"
            }
            onClick={() => onPick(key)}
          >
            {isLocked ? <span className="beda-progress-range-lock" aria-hidden>🔒</span> : null}
            {t(`game.progressRange.${key}` as "game.progressRange.30")}
          </button>
        );
      })}
    </div>
  );
}

function ProgressEmptyBody({
  t,
  onOpenJournal,
}: {
  t: ReturnType<typeof useTranslations<"mascot">>;
  onOpenJournal: () => void;
}) {
  return (
    <div className="beda-progress-empty" data-testid="beda-progress-empty">
      <p className="beda-progress-lead">{t("game.progressEmptyLead")}</p>
      <p className="beda-progress-muted">{t("game.progressEmptyBody")}</p>
      <button
        type="button"
        className="beda-progress-primary"
        data-testid="beda-progress-empty-journal"
        onClick={onOpenJournal}
      >
        {t("game.progressEmptyCta")}
      </button>
    </div>
  );
}

function ProgressSingleBody({
  locale,
  url,
  checkDate,
  overall,
  t,
}: {
  locale: string;
  url: string;
  checkDate: string;
  overall?: number;
  t: ReturnType<typeof useTranslations<"mascot">>;
}) {
  return (
    <div className="beda-progress-single" data-testid="beda-progress-single">
      <p className="beda-progress-lead">{t("game.progressSingleLead")}</p>
      <figure className="beda-progress-photo-card">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={url} alt="" className="beda-progress-photo" decoding="async" />
        <figcaption>
          <span>{formatCheckDate(checkDate, locale)}</span>
          {overall != null ? (
            <span className="beda-progress-score">{Math.round(overall * 100)}%</span>
          ) : null}
        </figcaption>
      </figure>
      <p className="beda-progress-muted">{t("game.progressSingleHint")}</p>
    </div>
  );
}

function ProgressCompareBody({
  locale,
  photoEntries,
  beforeEntry,
  afterEntry,
  beforeUrl,
  afterUrl,
  beforeOverall,
  afterOverall,
  onBeforePick,
  onAfterPick,
  streak,
  totalChecks,
  trendLine,
  overallSeries,
  t,
}: {
  locale: string;
  photoEntries: ProgressEntryDTO[];
  beforeEntry: ProgressEntryDTO;
  afterEntry: ProgressEntryDTO;
  beforeUrl: string;
  afterUrl: string;
  beforeOverall?: number;
  afterOverall?: number;
  onBeforePick: (id: string) => void;
  onAfterPick: (id: string) => void;
  streak: number;
  totalChecks: number;
  trendLine: string;
  overallSeries: number[];
  t: ReturnType<typeof useTranslations<"mascot">>;
}) {
  const showMilestonePickers = photoEntries.length >= 2;

  return (
    <div className="beda-progress-compare" data-testid="beda-progress-compare">
      <div className="beda-progress-stats">
        <div className="beda-progress-stat">
          <span className="beda-progress-stat-label">{t("game.progressStreak")}</span>
          <strong>{streak}</strong>
        </div>
        <div className="beda-progress-stat">
          <span className="beda-progress-stat-label">{t("game.progressTotalChecks")}</span>
          <strong>{totalChecks}</strong>
        </div>
      </div>
      <p className="beda-progress-trend">{trendLine}</p>
      {overallSeries.length >= 2 ? (
        <p className="beda-progress-series" data-testid="beda-progress-series">
          {t("game.progressSeriesLabel", {
            first: Math.round(overallSeries[0] * 100),
            last: Math.round(overallSeries[overallSeries.length - 1] * 100),
          })}
        </p>
      ) : null}

      {showMilestonePickers ? (
        <div className="beda-progress-milestones">
          <MilestonePicker
            label={t("game.progressBeforePick")}
            entries={photoEntries}
            selectedId={beforeEntry.id}
            locale={locale}
            onPick={onBeforePick}
          />
          <MilestonePicker
            label={t("game.progressAfterPick")}
            entries={photoEntries}
            selectedId={afterEntry.id}
            locale={locale}
            onPick={onAfterPick}
          />
        </div>
      ) : null}

      <div className="beda-progress-pair">
        <figure className="beda-progress-photo-card">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={beforeUrl} alt="" className="beda-progress-photo" decoding="async" />
          <figcaption>
            <span className="beda-progress-photo-tag">{t("game.progressBefore")}</span>
            <span>{formatCheckDate(beforeEntry.check_date, locale)}</span>
            {beforeOverall != null ? (
              <span className="beda-progress-score">{Math.round(beforeOverall * 100)}%</span>
            ) : null}
          </figcaption>
        </figure>
        <figure className="beda-progress-photo-card is-after">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={afterUrl} alt="" className="beda-progress-photo" decoding="async" />
          <figcaption>
            <span className="beda-progress-photo-tag">{t("game.progressAfter")}</span>
            <span>{formatCheckDate(afterEntry.check_date, locale)}</span>
            {afterOverall != null ? (
              <span className="beda-progress-score">{Math.round(afterOverall * 100)}%</span>
            ) : null}
          </figcaption>
        </figure>
      </div>
      {beforeOverall != null && afterOverall != null ? (
        <p className="beda-progress-delta" data-testid="beda-progress-delta">
          {t("game.progressDelta", {
            d: `${afterOverall - beforeOverall > 0 ? "+" : ""}${Math.round((afterOverall - beforeOverall) * 100)}`,
          })}
        </p>
      ) : null}
    </div>
  );
}

function MilestonePicker({
  label,
  entries,
  selectedId,
  locale,
  onPick,
}: {
  label: string;
  entries: ProgressEntryDTO[];
  selectedId: string;
  locale: string;
  onPick: (id: string) => void;
}) {
  return (
    <label className="beda-progress-milestone">
      <span>{label}</span>
      <select
        className="beda-progress-select"
        value={selectedId}
        onChange={(event) => onPick(event.target.value)}
      >
        {entries.map((entry) => (
          <option key={entry.id} value={entry.id}>
            {formatCheckDate(entry.check_date, locale)}
          </option>
        ))}
      </select>
    </label>
  );
}