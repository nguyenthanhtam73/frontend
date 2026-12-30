/** `GET /api/v1/admin/retention-stats` (nguyenthanhtam73/backend PR #119). */
export type AdminRetentionWindow = {
  day: number;
  /** Accounts whose day `day` is over. Denominator of both rates. */
  eligible: number;
  /** Active on exactly that day. */
  returned: number;
  /** 0 to 100 with one decimal; null when `eligible` is 0. */
  rate_pct: number | null;
  /** Active on any day from 1 to `day`. */
  returned_within: number;
  within_rate_pct: number | null;
  /** False while part of the group is still too new for this window. */
  complete: boolean;
};

export type AdminRetentionSource = {
  source_group: string;
  accounts: number;
  windows: AdminRetentionWindow[];
};

export type AdminRetentionCohort = {
  /** Monday and Sunday of the signup week, Vietnam days. */
  week_start: string;
  week_end: string;
  accounts: number;
  windows: AdminRetentionWindow[];
};

export type AdminRetentionStats = {
  as_of: string;
  accounts: { included: number };
  /** All accounts, all time. */
  overall: AdminRetentionWindow[];
  by_source: AdminRetentionSource[];
  /** Newest first; weeks without signups are omitted. */
  weekly_cohorts: AdminRetentionCohort[];
};
