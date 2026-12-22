import { apiGet } from "@/lib/api-client";
import type {
  ProgressEntryDTO,
  ProgressRangeKey,
  ProgressTimelineDTO,
} from "@/lib/types/progress";

/** In-room progress sheet time ranges — same contract as `/progress` (`ProgressRangeKey`). */
export const BEDA_PROGRESS_RANGE_OPTIONS: readonly ProgressRangeKey[] = ["30", "90", "180", "all"];

export function bedaProgressQueryKey(range: ProgressRangeKey): readonly ["progress", "beda-room", ProgressRangeKey] {
  return ["progress", "beda-room", range] as const;
}

export async function fetchBedaProgressTimeline(range: ProgressRangeKey): Promise<ProgressTimelineDTO> {
  return apiGet<ProgressTimelineDTO>(`/api/v1/progress?range=${range}`, {
    toastOnError: false,
  });
}

export type ProgressPhotoItem = {
  entryId: string;
  imageIndex: number;
  url: string;
  checkDate: string;
  overall?: number;
};

/** Flatten entries into individual photos (newest entry first, API order). */
export function flattenProgressPhotos(entries: readonly ProgressEntryDTO[]): ProgressPhotoItem[] {
  const out: ProgressPhotoItem[] = [];
  for (const entry of entries) {
    const urls = entry.image_urls ?? [];
    urls.forEach((url, imageIndex) => {
      out.push({
        entryId: entry.id,
        imageIndex,
        url,
        checkDate: entry.check_date,
        overall: entry.gauges?.overall,
      });
    });
  }
  return out;
}

export function entriesWithPhotos(entries: readonly ProgressEntryDTO[]): ProgressEntryDTO[] {
  return entries.filter((e) => (e.image_urls?.length ?? 0) > 0);
}

/** Default before = oldest photo in range, after = newest (index 0 of each side). */
export function defaultBeforeAfterPhotos(
  items: readonly ProgressPhotoItem[],
): { before: ProgressPhotoItem | null; after: ProgressPhotoItem | null } {
  if (items.length < 2) {
    return { before: items[0] ?? null, after: items[0] ?? null };
  }
  return { before: items[items.length - 1], after: items[0] };
}

export type BedaProgressContentView = "compare" | "single" | "empty";

export function bedaProgressContentView(photoCount: number): BedaProgressContentView {
  if (photoCount >= 2) return "compare";
  if (photoCount === 1) return "single";
  return "empty";
}

/** Sparkline-style overall points from entries that have gauges (oldest → newest). */
export function progressOverallSeries(entries: readonly ProgressEntryDTO[]): number[] {
  const withGauge = entries.filter((e) => e.gauges?.overall != null);
  return withGauge
    .slice()
    .reverse()
    .map((e) => e.gauges!.overall as number);
}

export function formatProgressTrendCopy(
  messages: {
    (key: "game.progressTrendUp", values: { pct: string }): string;
    (key: "game.progressTrendDown", values: { pct: string }): string;
    (key: "game.progressTrendFlat"): string;
    (key: "game.progressTrendNone"): string;
  },
  comparison: ProgressTimelineDTO["summary"]["comparison"] | undefined,
): string {
  if (comparison?.headline_pct == null) return messages("game.progressTrendNone");
  const sign = comparison.headline_pct > 0 ? "+" : "";
  const pct = `${sign}${comparison.headline_pct}%`;
  if (comparison.trend === "up") return messages("game.progressTrendUp", { pct });
  if (comparison.trend === "down") return messages("game.progressTrendDown", { pct });
  return messages("game.progressTrendFlat");
}