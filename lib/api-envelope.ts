/** Standard Go API JSON envelopes (`pkg/response`). */

export type ApiEnvelope<T = unknown> = {
  success?: boolean;
  data?: T;
  error?: { code?: string; message?: string };
};

/** Prefer server `error.message` so login shows real causes (bad credentials, etc.). `code` is for code paths, not people. */
export function getApiErrorMessage(body: unknown, fallback: string): string {
  if (!body || typeof body !== "object") return fallback;
  const err = (body as ApiEnvelope).error;
  const msg = typeof err?.message === "string" ? err.message.trim() : "";
  if (msg) return msg;
  return fallback;
}
