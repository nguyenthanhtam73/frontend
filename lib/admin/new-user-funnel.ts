import type {
  AdminNewUserFunnelStats,
  AdminNewUserFunnelStep,
} from "@/lib/types/admin-new-user-funnel";

export const NEW_USER_FUNNEL_DAY_OPTIONS = [14, 30] as const;
export type NewUserFunnelDays = (typeof NEW_USER_FUNNEL_DAY_OPTIONS)[number];

export const NEW_USER_FUNNEL_SOURCE_ORDER = [
  "facebook",
  "tiktok",
  "threads",
  "other",
  "none",
] as const;

const SOURCE_LABEL_VI: Record<string, string> = {
  facebook: "Facebook",
  tiktok: "TikTok",
  threads: "Threads",
  other: "Khác",
  none: "Không rõ",
};

export function newUserFunnelSourceLabel(source: string): string {
  return SOURCE_LABEL_VI[source] ?? source;
}

/** Percent lost vs the previous step (0–100). Null when retention is unknown. */
export function funnelStepLossPct(step: AdminNewUserFunnelStep): number | null {
  if (step.pct_from_previous == null || Number.isNaN(step.pct_from_previous)) return null;
  return roundOneDecimal(100 - step.pct_from_previous);
}

/** Index of the step with the largest loss vs the previous step; ties keep the earliest step. */
export function biggestFunnelDropStepIndex(steps: AdminNewUserFunnelStep[]): number | null {
  let bestIndex: number | null = null;
  let bestLoss = -1;
  for (let i = 1; i < steps.length; i++) {
    const loss = funnelStepLossPct(steps[i]!);
    if (loss == null) continue;
    if (loss > bestLoss) {
      bestLoss = loss;
      bestIndex = i;
    }
  }
  return bestIndex;
}

export function pctOfSignups(count: number, cohort: number): number | null {
  if (cohort <= 0) return null;
  return roundOneDecimal((count / cohort) * 100);
}

/** One decimal + `%`, using the active locale (Vi: `61,9%`). */
export function formatFunnelPercentOneDecimal(
  formatNumber: (value: number, options?: Intl.NumberFormatOptions) => string,
  value: number,
): string {
  return `${formatNumber(value, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })}%`;
}

export function barWidthPercent(count: number, cohort: number): number {
  if (cohort <= 0 || count <= 0) return 0;
  return Math.max(0, Math.min(100, (count / cohort) * 100));
}

export function isNewUserFunnelEmpty(stats: AdminNewUserFunnelStats): boolean {
  return stats.cohort <= 0;
}

function roundOneDecimal(value: number): number {
  return Math.round(value * 10) / 10;
}

export function parseAdminNewUserFunnel(raw: unknown): AdminNewUserFunnelStats {
  if (typeof raw !== "object" || raw === null) throw new Error("invalid");
  const o = raw as Record<string, unknown>;
  if (typeof o.days !== "number") throw new Error("invalid");
  if (!Array.isArray(o.steps)) throw new Error("invalid");
  const excluded =
    typeof o.excluded === "object" && o.excluded !== null
      ? (o.excluded as Record<string, unknown>)
      : {};
  return {
    days: o.days,
    timezone: String(o.timezone ?? ""),
    as_of: String(o.as_of ?? ""),
    cohort: typeof o.cohort === "number" ? o.cohort : 0,
    excluded: {
      test: typeof excluded.test === "number" ? excluded.test : 0,
      staff: typeof excluded.staff === "number" ? excluded.staff : 0,
    },
    onboarding_skipped: typeof o.onboarding_skipped === "number" ? o.onboarding_skipped : 0,
    matured_for_second:
      typeof o.matured_for_second === "number" ? o.matured_for_second : 0,
    steps: o.steps.map(parseStep),
    by_source: Array.isArray(o.by_source)
      ? o.by_source.map((row) => parseBySource(row))
      : [],
  };
}

function parseStep(raw: unknown): AdminNewUserFunnelStep {
  if (typeof raw !== "object" || raw === null) throw new Error("invalid step");
  const s = raw as Record<string, unknown>;
  const pct = s.pct_from_previous;
  return {
    key: String(s.key ?? ""),
    label_vi: String(s.label_vi ?? ""),
    count: typeof s.count === "number" ? s.count : 0,
    pct_from_previous:
      pct === null || pct === undefined
        ? undefined
        : typeof pct === "number"
          ? pct
          : undefined,
  };
}

function parseBySource(raw: unknown) {
  if (typeof raw !== "object" || raw === null) throw new Error("invalid source row");
  const s = raw as Record<string, unknown>;
  return {
    source: String(s.source ?? ""),
    steps: Array.isArray(s.steps) ? s.steps.map(parseStep) : [],
  };
}