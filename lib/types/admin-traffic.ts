/** `GET /api/v1/admin/traffic-stats` (nguyenthanhtam73/backend PR #116). */
export type AdminTrafficTotals = {
  visits: number;
  signups: number;
  guide_views: number;
  tool_uses_free: number;
  tool_uses_ai: number;
  signup_cta_clicks: number;
};

export type AdminTrafficSource = {
  source_group: string;
  visits: number;
  signups: number;
};

export type AdminTrafficPage = {
  landing_path: string;
  visits: number;
  signups: number;
};

export type AdminTrafficPair = {
  ingredient_a: string;
  ingredient_b: string;
  free: number;
  ai: number;
  total: number;
};

export type AdminTrafficStats = {
  /** Vietnam civil days, today included. */
  from: string;
  to: string;
  totals: AdminTrafficTotals;
  by_source: AdminTrafficSource[];
  top_landing_pages: AdminTrafficPage[];
  top_ingredient_pairs: AdminTrafficPair[];
  as_of: string;
};
