import { parseAdminRetentionStats, RETENTION_WEEKS } from "@/lib/admin/retention-stats";
import { ApiError, apiGet } from "@/lib/api-client";
import { getAccessToken } from "@/lib/auth-token";
import type { AdminRetentionStats } from "@/lib/types/admin-retention";

export function adminRetentionStatsQueryKey() {
  return ["admin", "retention-stats", RETENTION_WEEKS] as const;
}

/** GET /api/v1/admin/retention-stats?weeks=12 */
export async function fetchAdminRetentionStats(): Promise<AdminRetentionStats> {
  if (!getAccessToken()) {
    throw new Error("auth");
  }

  try {
    return parseAdminRetentionStats(
      await apiGet<unknown>(`/api/v1/admin/retention-stats?weeks=${RETENTION_WEEKS}`, {
        toastOnError: false,
      }),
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
