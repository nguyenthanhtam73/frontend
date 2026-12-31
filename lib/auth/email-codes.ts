/**
 * Emailed 6-digit codes: sign in without a password, or reset it.
 * Contract: backend `docs/AUTH-EMAIL-CODES.md`.
 */
import { apiBaseUrl } from "@/lib/api";
import { SIGN_IN_HELP_BY_EMAIL, SUPPORT_EMAIL, SUPPORT_EMAIL_PLACEHOLDER } from "@/lib/config";
import type { AuthUser } from "@/lib/stores/auth-store";

export type CodeFlow = "login" | "reset";

export type AuthMethods = {
  emailCode: boolean;
  passwordReset: boolean;
  codeLength: number;
  codeTtlSeconds: number;
  resendCooldownSeconds: number;
};

export type AuthSession = {
  tokens?: { access_token?: string; refresh_token?: string };
  user?: AuthUser;
};

export type AuthFailure = {
  ok: false;
  /** `error.code` from the API, or `network` / `server` when there is none. */
  code: string;
  /** Seconds to wait, on limit errors. */
  retryAfter: number | null;
};

export type AuthResult<T> = { ok: true; data: T } | AuthFailure;

const METHODS_TIMEOUT_MS = 8_000;

/** Null when the API cannot say (offline, 404, odd body): offer nothing new. */
export async function fetchAuthMethods(): Promise<AuthMethods | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), METHODS_TIMEOUT_MS);
  try {
    const res = await fetch(`${apiBaseUrl}/api/v1/auth/methods`, {
      headers: { Accept: "application/json" },
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { success?: boolean; data?: Record<string, unknown> };
    const data = json.data;
    if (!json.success || !data) return null;
    const positive = (value: unknown, fallback: number) =>
      typeof value === "number" && value > 0 ? value : fallback;
    return {
      emailCode: data.email_code === true,
      passwordReset: data.password_reset === true,
      codeLength: positive(data.code_length, 6),
      codeTtlSeconds: positive(data.code_ttl_seconds, 600),
      resendCooldownSeconds: positive(data.resend_cooldown_seconds, 60),
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function post<T>(path: string, body: Record<string, string>): Promise<AuthResult<T>> {
  let res: Response;
  try {
    res = await fetch(`${apiBaseUrl}/api/v1/auth/${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    return { ok: false, code: "network", retryAfter: null };
  }
  const json = (await res.json().catch(() => ({}))) as {
    success?: boolean;
    data?: T;
    error?: { code?: string; retry_after_seconds?: number };
  };
  if (res.ok && json.success !== false && json.data) return { ok: true, data: json.data };
  return {
    ok: false,
    code: json.error?.code || (res.status === 429 ? "rate_limited" : "server"),
    retryAfter: retryAfterFromAuthError(json.error, res.headers.get("Retry-After")),
  };
}

/** `retry_after_seconds`, then `Retry-After`, then 60s when the mail provider is down. */
export function retryAfterFromAuthError(
  error: { code?: string; retry_after_seconds?: number } | undefined,
  retryAfterHeader: string | null,
): number | null {
  const fromBody = Number(error?.retry_after_seconds);
  if (Number.isFinite(fromBody) && fromBody > 0) return Math.ceil(fromBody);
  const fromHeader = Number(retryAfterHeader);
  if (Number.isFinite(fromHeader) && fromHeader > 0) return Math.ceil(fromHeader);
  if (error?.code === "email_send_failed") return 60;
  return null;
}

export function requestCode(flow: CodeFlow, email: string, locale: string) {
  return post<{ expires_in?: number; resend_after?: number }>(
    flow === "login" ? "email-code/request" : "password-reset/request",
    { email, locale: locale === "en" ? "en" : "vi" },
  );
}

/** Same body shape and response as password login. */
export function loginWithCode(email: string, code: string) {
  return post<AuthSession>("email-code/login", { email, code });
}

export function loginWithPassword(email: string, password: string) {
  return post<AuthSession>("login", { email, password });
}

export function confirmPasswordReset(email: string, code: string, newPassword: string) {
  return post<{ password_reset?: boolean }>("password-reset/confirm", {
    email,
    code,
    new_password: newPassword,
  });
}

/**
 * Digits of a typed, autofilled, or pasted code. A pasted line such as
 * "Mã đăng nhập: 048 213 (10 phút)" yields the code, not every digit in it.
 */
export function extractCode(raw: string, length = 6): string {
  const half = length / 2;
  const whole = new RegExp(`(?<!\\d)(\\d{${half}})[\\s-]?(\\d{${length - half}})(?!\\d)`).exec(raw);
  if (whole) return `${whole[1]}${whole[2]}`;
  return raw.replace(/\D/g, "").slice(0, length);
}

export type PasswordIssue = "short" | "long";

const overMaxBytes = (password: string) => new TextEncoder().encode(password).length > 72;

/** Mirrors the API: 8 characters after trimming, and bcrypt's 72 bytes. */
export function newPasswordIssue(password: string): PasswordIssue | null {
  const trimmed = password.trim();
  if (overMaxBytes(trimmed)) return "long";
  return trimmed.length < 8 ? "short" : null;
}

/**
 * The API answers `invalid_password` for both. It can refuse what passed above,
 * because it trims a slightly different set of characters.
 */
export function rejectedPasswordIssue(password: string): PasswordIssue {
  return overMaxBytes(password) ? "long" : "short";
}

/** `0:42` for the resend countdown. */
export function formatClock(seconds: number): string {
  const safe = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, "0")}`;
}

/** Rounded-up wait in words, for limits that can run for hours. */
export function formatWait(seconds: number, locale: string): string {
  const [value, unit] =
    seconds < 60
      ? [Math.max(1, Math.ceil(seconds)), "second" as const]
      : seconds < 3600
        ? [Math.ceil(seconds / 60), "minute" as const]
        : [Math.ceil(seconds / 3600), "hour" as const];
  return new Intl.NumberFormat(locale === "en" ? "en" : "vi", {
    style: "unit",
    unit,
    unitDisplay: "long",
  }).format(value);
}

/** The address to offer on the sign-in screens, or null to leave email out. */
export function supportEmailAddress(
  enabled = SIGN_IN_HELP_BY_EMAIL,
  address = SUPPORT_EMAIL,
): string | null {
  return enabled && address !== SUPPORT_EMAIL_PLACEHOLDER ? address : null;
}

/*
 * The code step survives a reload: in-app browsers may reload the page while
 * the person is off reading the email.
 */
const PENDING_KEY = "dadiary_email_code";

export type PendingCode = {
  email: string;
  resendAt: number;
  expiresAt: number;
};

export function readPendingCode(flow: CodeFlow): PendingCode | null {
  try {
    const raw = sessionStorage.getItem(`${PENDING_KEY}_${flow}`);
    if (!raw) return null;
    const value = JSON.parse(raw) as Partial<PendingCode>;
    if (typeof value.email !== "string" || !(Number(value.expiresAt) > Date.now())) return null;
    return {
      email: value.email,
      resendAt: Number(value.resendAt) || 0,
      expiresAt: Number(value.expiresAt),
    };
  } catch {
    return null;
  }
}

export function writePendingCode(flow: CodeFlow, value: PendingCode | null): void {
  try {
    if (value) sessionStorage.setItem(`${PENDING_KEY}_${flow}`, JSON.stringify(value));
    else sessionStorage.removeItem(`${PENDING_KEY}_${flow}`);
  } catch {
    /* storage blocked: the step just does not survive a reload */
  }
}
