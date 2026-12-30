import { isIsoDate } from "@/lib/admin/registrations-by-source";
import type { AdminRetentionStats, AdminRetentionWindow } from "@/lib/types/admin-retention";

export const RETENTION_DAYS = [1, 7, 14, 30] as const;
export const RETENTION_WEEKS = 12;
export const RETENTION_MODES = ["exact", "within"] as const;
export type RetentionMode = (typeof RETENTION_MODES)[number];

export type RetentionValue = {
  returned: number;
  eligible: number;
  /** 0 to 100; null while nobody has reached this day. */
  rate: number | null;
  /** Some of the group has reached this day and some has not. */
  partial: boolean;
};

export function retentionValue(
  windows: AdminRetentionWindow[],
  day: number,
  mode: RetentionMode,
): RetentionValue {
  const window = windows.find((w) => w.day === day);
  const eligible = window?.eligible ?? 0;
  if (!window || eligible === 0) return { returned: 0, eligible: 0, rate: null, partial: false };
  return {
    returned: mode === "exact" ? window.returned : window.returned_within,
    eligible,
    rate: mode === "exact" ? window.rate_pct : window.within_rate_pct,
    partial: !window.complete,
  };
}

/** Heatmap shade, 0 (nobody) to 5. The steps are finer at the low end, where rates sit. */
export function heatLevel(rate: number): 0 | 1 | 2 | 3 | 4 | 5 {
  if (rate <= 0) return 0;
  if (rate < 10) return 1;
  if (rate < 20) return 2;
  if (rate < 35) return 3;
  if (rate < 60) return 4;
  return 5;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

const isCount = (value: unknown) => typeof value === "number";
const isRate = (value: unknown) => value === null || typeof value === "number";

function isWindows(value: unknown): boolean {
  if (!Array.isArray(value)) return false;
  const complete = value.every(
    (w) =>
      isRecord(w) &&
      isCount(w.day) &&
      isCount(w.eligible) &&
      isCount(w.returned) &&
      isCount(w.returned_within) &&
      isRate(w.rate_pct) &&
      isRate(w.within_rate_pct) &&
      typeof w.complete === "boolean",
  );
  return complete && RETENTION_DAYS.every((day) => value.some((w) => w.day === day));
}

function isGroup(value: unknown): value is Record<string, unknown> {
  return isRecord(value) && isCount(value.accounts) && isWindows(value.windows);
}

/**
 * Rejects a response the section cannot draw, so a backend mismatch shows its
 * error state instead of throwing during render and taking the page down.
 */
export function parseAdminRetentionStats(value: unknown): AdminRetentionStats {
  const valid =
    isRecord(value) &&
    typeof value.as_of === "string" &&
    !Number.isNaN(Date.parse(value.as_of)) &&
    isRecord(value.accounts) &&
    isCount(value.accounts.included) &&
    isWindows(value.overall) &&
    Array.isArray(value.by_source) &&
    value.by_source.every((row) => isGroup(row) && typeof row.source_group === "string") &&
    Array.isArray(value.weekly_cohorts) &&
    value.weekly_cohorts.every(
      (row) =>
        isGroup(row) &&
        typeof row.week_start === "string" &&
        isIsoDate(row.week_start) &&
        typeof row.week_end === "string" &&
        isIsoDate(row.week_end),
    );
  if (!valid) throw new Error("invalid_response");
  return value as AdminRetentionStats;
}
