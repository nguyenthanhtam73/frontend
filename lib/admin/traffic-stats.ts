import { isIsoDate } from "@/lib/admin/registrations-by-source";
import { ingredientCopy } from "@/lib/tools/compatibility/copy";
import { INGREDIENT_IDS, type IngredientId } from "@/lib/tools/compatibility/pairs";
import type { AdminTrafficStats } from "@/lib/types/admin-traffic";

export const TRAFFIC_DAY_OPTIONS = [7, 30] as const;
export type TrafficDays = (typeof TRAFFIC_DAY_OPTIONS)[number];

export const TRAFFIC_SOURCE_GROUPS = [
  "google",
  "other_search",
  "social",
  "direct",
  "other",
  "unknown",
] as const;
export type TrafficSourceGroup = (typeof TRAFFIC_SOURCE_GROUPS)[number];

export function isTrafficSourceGroup(value: string): value is TrafficSourceGroup {
  return (TRAFFIC_SOURCE_GROUPS as readonly string[]).includes(value);
}

/**
 * Signups per visit. Null for `unknown`, which counts accounts that never had a
 * visit recorded (the Android app, older clients), and when there are no visits.
 */
export function signupRate(row: {
  source_group: string;
  visits: number;
  signups: number;
}): number | null {
  if (row.source_group === "unknown" || row.visits <= 0) return null;
  return row.signups / row.visits;
}

export function ingredientLabel(id: string, locale: string): string {
  return (INGREDIENT_IDS as readonly string[]).includes(id)
    ? ingredientCopy(id as IngredientId, locale).short
    : id;
}

export function isTrafficEmpty(stats: AdminTrafficStats): boolean {
  return (
    Object.values(stats.totals).every((count) => count === 0) &&
    stats.top_landing_pages.length === 0 &&
    stats.top_ingredient_pairs.length === 0
  );
}

type Shape = Record<string, "string" | "number">;

function matches(value: unknown, shape: Shape): boolean {
  if (typeof value !== "object" || value === null) return false;
  const record = value as Record<string, unknown>;
  return Object.entries(shape).every(([key, type]) => typeof record[key] === type);
}

function isListOf(value: unknown, shape: Shape): boolean {
  return Array.isArray(value) && value.every((row) => matches(row, shape));
}

/**
 * Rejects a response the section cannot draw, so a backend mismatch shows its
 * error state instead of throwing during render and taking the page down.
 */
export function parseAdminTrafficStats(value: unknown): AdminTrafficStats {
  const stats = value as AdminTrafficStats;
  const valid =
    matches(stats, { from: "string", to: "string", as_of: "string" }) &&
    isIsoDate(stats.from) &&
    isIsoDate(stats.to) &&
    !Number.isNaN(Date.parse(stats.as_of)) &&
    matches(stats.totals, {
      visits: "number",
      signups: "number",
      guide_views: "number",
      tool_uses_free: "number",
      tool_uses_ai: "number",
      signup_cta_clicks: "number",
    }) &&
    isListOf(stats.by_source, { source_group: "string", visits: "number", signups: "number" }) &&
    isListOf(stats.top_landing_pages, {
      landing_path: "string",
      visits: "number",
      signups: "number",
    }) &&
    isListOf(stats.top_ingredient_pairs, {
      ingredient_a: "string",
      ingredient_b: "string",
      free: "number",
      ai: "number",
      total: "number",
    });
  if (!valid) throw new Error("invalid_response");
  return stats;
}
