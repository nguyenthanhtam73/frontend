import { parseAdminTrafficStats, type TrafficDays } from "@/lib/admin/traffic-stats";
import { ApiError, apiGet } from "@/lib/api-client";
import { getAccessToken } from "@/lib/auth-token";
import type { AdminTrafficStats } from "@/lib/types/admin-traffic";

export function adminTrafficStatsQueryKey(days: TrafficDays) {
  return ["admin", "traffic-stats", days] as const;
}

/** GET /api/v1/admin/traffic-stats?days=7|30 */
export async function fetchAdminTrafficStats(days: TrafficDays): Promise<AdminTrafficStats> {
  if (!getAccessToken()) {
    throw new Error("auth");
  }

  try {
    return parseAdminTrafficStats(
      await apiGet<unknown>(`/api/v1/admin/traffic-stats?days=${days}`, { toastOnError: false }),
    );
  } catch (err) {
    if (err instanceof ApiError) {
      if (err.kind === "unauthorized") throw new Error("auth");
      if (err.kind === "forbidden" || err.status === 403) throw new Error("forbidden");
      if (err.status === 404) throw new Error("not_found");
    }
    throw err;
  }
}
