/**
 * Client for `/api/v1/auth/handoff*` (nguyenthanhtam73/backend PR #120).
 *
 * Plain fetch on purpose: `apiFetch` retries a 401 with the same body, which
 * here would resend the refresh token it just rotated. Nothing toasts; callers
 * degrade quietly.
 */

import { apiBaseUrl } from "@/lib/api";
import type { ApiEnvelope } from "@/lib/api-envelope";
import {
  clearAccessToken,
  ensureFreshAccessToken,
  getAccessToken,
  getRefreshToken,
  isTokenExpired,
  refreshAccessToken,
  setAuthTokens,
} from "@/lib/auth-token";
import { useAuthStore, type AuthUser } from "@/lib/stores/auth-store";

export type HandoffFailure = "invalid" | "mismatch" | "rate_limited" | "network" | "unavailable";

export type HandoffResult<T> = { ok: true; data: T } | { ok: false; reason: HandoffFailure };

export type HandoffPreview = {
  email_masked: string;
  expires_in: number;
  return_path: string;
  current_account: "none" | "same" | "other";
  same_network: boolean;
};

type Exchange = {
  tokens?: { access_token?: string; refresh_token?: string };
  user?: AuthUser;
  return_path?: string;
};

type Reply<T> = { status: number; code: string; data: T | undefined };

const TIMEOUT_MS = 15_000;
const PROBE_KEY = "dadiary_handoff_probe_v1";

class SessionUnavailable extends Error {}

async function post<T>(path: string, body: unknown, bearer: string | null): Promise<Reply<T>> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`${apiBaseUrl}/api/v1${path}`, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}),
      },
      body: JSON.stringify(body),
      referrerPolicy: "no-referrer",
      signal: controller.signal,
    });
    const json = (await res.json().catch(() => ({}))) as ApiEnvelope<T>;
    return { status: res.status, code: json.error?.code ?? "", data: json.data };
  } finally {
    clearTimeout(timer);
  }
}

function failureOf(reply: Reply<unknown>): HandoffFailure {
  if (reply.code === "handoff_invalid") return "invalid";
  if (reply.code === "handoff_account_mismatch") return "mismatch";
  if (reply.status === 429) return "rate_limited";
  if (reply.status >= 500) return "network";
  return "unavailable";
}

function signedInHere(): boolean {
  return Boolean(getRefreshToken() || getAccessToken());
}

/**
 * The receiving browser's access token, or null when it is signed out. Throws
 * when it has a session that cannot be checked: sending no Bearer then would
 * let the server replace that account without asking.
 */
async function localBearer(): Promise<string | null> {
  if (!signedInHere()) return null;
  const access = await ensureFreshAccessToken(apiBaseUrl);
  if (access && !isTokenExpired(access)) return access;
  if (!signedInHere()) return null;
  throw new SessionUnavailable();
}

async function postWithSession<T>(path: string, body: unknown): Promise<Reply<T>> {
  let bearer = await localBearer();
  const reply = await post<T>(path, body, bearer);
  if (reply.status !== 401 || !bearer) return reply;
  if (await refreshAccessToken(apiBaseUrl)) {
    bearer = getAccessToken();
  } else if (signedInHere()) {
    throw new SessionUnavailable();
  } else {
    bearer = null;
  }
  return post<T>(path, body, bearer);
}

/** True when the API has the handoff routes, so the prompt never offers a dead end. */
export async function probeHandoff(): Promise<boolean> {
  try {
    const cached = sessionStorage.getItem(PROBE_KEY);
    if (cached) return cached === "1";
  } catch {
    // No storage: ask again.
  }
  try {
    const reply = await post("/auth/handoff/preview", { token: "probe" }, null);
    if (reply.status === 429 || reply.status >= 500) return false;
    const ok = reply.code === "handoff_invalid";
    try {
      sessionStorage.setItem(PROBE_KEY, ok ? "1" : "0");
    } catch {
      // Ignore.
    }
    return ok;
  } catch {
    return false;
  }
}

export async function mintHandoff(
  returnPath: string,
): Promise<{ token: string; expiresIn: number } | null> {
  const send = async () => {
    const access = await ensureFreshAccessToken(apiBaseUrl);
    const refresh = getRefreshToken();
    if (!access || !refresh) return null;
    const reply = await post<{ handoff_token?: string; expires_in?: number }>(
      "/auth/handoff",
      { refresh_token: refresh, return_path: returnPath },
      access,
    );
    return { reply, refresh };
  };
  try {
    let sent = await send();
    if (sent?.reply.status === 401) {
      sent = (await refreshAccessToken(apiBaseUrl)) ? await send() : null;
    } else if (sent?.reply.code === "handoff_session_required" && getRefreshToken() !== sent.refresh) {
      // Another request rotated the refresh token while this one was in flight.
      sent = await send();
    }
    const token = sent?.reply.data?.handoff_token;
    if (sent?.reply.status !== 201 || !token) return null;
    return { token, expiresIn: sent.reply.data?.expires_in ?? 120 };
  } catch {
    return null;
  }
}

export async function previewHandoff(token: string): Promise<HandoffResult<HandoffPreview>> {
  try {
    const reply = await postWithSession<HandoffPreview>("/auth/handoff/preview", { token });
    if (reply.status === 200 && reply.data?.email_masked) return { ok: true, data: reply.data };
    return { ok: false, reason: failureOf(reply) };
  } catch {
    return { ok: false, reason: "network" };
  }
}

/**
 * Signs this browser in. Call only after the person confirmed the account.
 * When replacing another account, that one is logged out (its push row and
 * refresh token only) before the new tokens are stored.
 */
export async function acceptHandoff(
  token: string,
  replaceAccount: boolean,
): Promise<HandoffResult<{ returnPath: string | undefined }>> {
  try {
    const reply = await postWithSession<Exchange>("/auth/handoff/exchange", {
      token,
      confirm: true,
      replace_account: replaceAccount,
    });
    const access = reply.data?.tokens?.access_token;
    const refresh = reply.data?.tokens?.refresh_token;
    if (reply.status !== 200 || !access || !refresh) return { ok: false, reason: failureOf(reply) };
    if (replaceAccount && signedInHere()) {
      try {
        await useAuthStore.getState().logout();
      } catch {
        clearAccessToken();
      }
    }
    setAuthTokens(access, refresh);
    if (reply.data?.user) useAuthStore.setState({ user: reply.data.user, loading: false });
    return { ok: true, data: { returnPath: reply.data?.return_path } };
  } catch {
    return { ok: false, reason: "network" };
  }
}
