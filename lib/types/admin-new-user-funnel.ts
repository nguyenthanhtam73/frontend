/** GET /api/v1/admin/stats/new-user-funnel?days=14|30 */
export type AdminNewUserFunnelStep = {
  key: string;
  label_vi: string;
  count: number;
  pct_from_previous?: number | null;
};

export type AdminNewUserFunnelBySource = {
  source: string;
  steps: AdminNewUserFunnelStep[];
};

export type AdminNewUserFunnelStats = {
  days: number;
  timezone: string;
  as_of: string;
  cohort: number;
  excluded: { test: number; staff: number };
  onboarding_skipped: number;
  matured_for_second: number;
  steps: AdminNewUserFunnelStep[];
  by_source: AdminNewUserFunnelBySource[];
};