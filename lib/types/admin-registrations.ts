/** GET /api/v1/admin/stats/registrations-by-source — daily signup counts. */
export type AdminRegistrationSourceDay = {
  /** Civil date YYYY-MM-DD in the response timezone. */
  date: string;
  tiktok: number;
  /** Signups with utm_source=tiktok and utm_medium=organic, no click id. Omitted on older API builds. */
  tiktok_organic?: number;
  facebook: number;
  /** Signups with utm_source=facebook and utm_medium=organic, no click id. */
  facebook_organic?: number;
  /** Signups with utm_source=threads, no click id. */
  threads?: number;
  other: number;
  none: number;
};

/**
 * Aggregate counts only. Days with no signups are omitted.
 * No emails, user ids, click ids, or raw utm values.
 */
export type AdminRegistrationsBySource = {
  timezone: string;
  since: string;
  days: AdminRegistrationSourceDay[];
};