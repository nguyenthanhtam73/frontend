import {
  parseAdminNewUserFunnel,
  type NewUserFunnelDays,
} from "@/lib/admin/new-user-funnel";
import { ApiError, apiGet } from "@/lib/api-client";
import { getAccessToken } from "@/lib/auth-token";
import type { AdminNewUserFunnelStats } from "@/lib/types/admin-new-user-funnel";

export function adminNewUserFunnelQueryKey(days: NewUserFunnelDays) {
  return ["admin", "new-user-funnel", days] as const;
}

/** GET /api/v1/admin/stats/new-user-funnel?days=14|30 */
export async function fetchAdminNewUserFunnel(
  days: NewUserFunnelDays,
): Promise<AdminNewUserFunnelStats> {
  if (!getAccessToken()) throw new Error("auth");
  try {
    return parseAdminNewUserFunnel(
      await apiGet<unknown>(
        `/api/v1/admin/stats/new-user-funnel?days=${days}`,
        { toastOnError: false },
      ),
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