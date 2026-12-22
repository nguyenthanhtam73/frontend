import type { ApiEnvelope } from "@/lib/api-envelope";

/**
 * Same rule as register on the API (backend#18): trim, strip invisible chars,
 * ASCII-only mailbox with a dotted domain and a letter TLD of at least 2 characters.
 * Accented local parts, zero-width chars, consecutive dots, and edge dots fail.
 */
const LETTER_TLD = /^[a-z]{2,}$/;

/** Strip zero-width / format characters users paste accidentally. */
const INVISIBLE_EMAIL_CHARS =
  /[\u200B-\u200D\u2060\uFEFF\u00AD\u180E\u202A-\u202E\u2066-\u2069]/g;

/** Printable ASCII allowed in the stored address (matches Go ASCII gate after trim). */
const ASCII_MAILBOX = /^[\x21-\x7E]+$/;

/** HTTP statuses treated as register validation failures when the code is not exact. */
const REGISTER_EMAIL_VALIDATION_STATUSES = new Set([400, 422]);

/**
 * POST /auth/register returns 400 with this code for a bad address.
 * This file is the only place that maps that response to the inline hint.
 */
const INVALID_EMAIL_CODE = "invalid_email";

/**
 * 400/422 bodies that mention "email" but are not a format problem.
 * `invalid_input` is "email and password are required".
 */
const REGISTER_EMAIL_NOT_FORMAT_CODES = new Set([
  "invalid_input",
  "email_taken",
  "email_already_registered",
]);

const REGISTER_EMAIL_CONFLICT_HINTS = [
  "already",
  "exists",
  "taken",
  "duplicate",
  "registered",
  "in use",
  "conflict",
  "unique",
  "đã tồn tại",
  "đã đăng ký",
  "đã được",
  "đã có",
];

export type AccountEmailIssue = "empty" | "ascii" | "format";

export function normalizeAccountEmail(value: string): string {
  return value.replace(INVISIBLE_EMAIL_CHARS, "").trim();
}

function hasControlOrWhitespace(email: string): boolean {
  for (let i = 0; i < email.length; i++) {
    const c = email.charCodeAt(i);
    if (c <= 0x1f || c === 0x7f) return true;
    if (c === 0x20 || c === 0x09 || c === 0x0a || c === 0x0d) return true;
  }
  return false;
}

function hasNonAscii(email: string): boolean {
  for (let i = 0; i < email.length; i++) {
    if (email.charCodeAt(i) > 0x7e) return true;
  }
  return false;
}

function localPartInvalid(local: string): boolean {
  if (local.length === 0) return true;
  if (local.startsWith(".") || local.endsWith(".")) return true;
  if (local.includes("..")) return true;
  return false;
}

function domainInvalid(domain: string): boolean {
  if (domain.length === 0) return true;
  if (domain.startsWith(".") || domain.endsWith(".")) return true;
  if (domain.includes("..")) return true;
  const labels = domain.split(".");
  if (labels.some((label) => label.length === 0)) return true;
  return false;
}

function emailStructureValid(email: string): boolean {
  const at = email.indexOf("@");
  if (at <= 0 || at !== email.lastIndexOf("@") || at === email.length - 1) return false;
  const local = email.slice(0, at);
  const domain = email.slice(at + 1);
  if (localPartInvalid(local) || domainInvalid(domain)) return false;
  const dot = domain.lastIndexOf(".");
  if (dot <= 0 || dot >= domain.length - 2) return false;
  return LETTER_TLD.test(domain.slice(dot + 1));
}

export function describeAccountEmailIssue(value: string): AccountEmailIssue | null {
  const raw = value.replace(INVISIBLE_EMAIL_CHARS, "");
  if (raw.trim() === "") return "empty";
  const email = normalizeAccountEmail(value).toLowerCase();
  if (email === "") return "empty";
  if (hasNonAscii(raw.trim()) || hasControlOrWhitespace(email) || !ASCII_MAILBOX.test(email)) {
    return "ascii";
  }
  if (!emailStructureValid(email)) return "format";
  return null;
}

export function isValidAccountEmail(value: string): boolean {
  return describeAccountEmailIssue(value) === null;
}

function readApiError(body: unknown): { code: string; message: string } {
  if (!body || typeof body !== "object") return { code: "", message: "" };
  const err = (body as ApiEnvelope).error;
  const code = typeof err?.code === "string" ? err.code.trim().toLowerCase() : "";
  const message = typeof err?.message === "string" ? err.message.trim().toLowerCase() : "";
  return { code, message };
}

/** True when a register response should show the invalid-email hint. */
export function isRegisterInvalidEmailResponse(status: number, body: unknown): boolean {
  if (status < 400 || status >= 500) return false;
  const { code, message } = readApiError(body);
  if (code === INVALID_EMAIL_CODE) return true;
  if (REGISTER_EMAIL_NOT_FORMAT_CODES.has(code)) return false;
  if (!REGISTER_EMAIL_VALIDATION_STATUSES.has(status)) return false;
  const blob = `${code} ${message}`.trim();
  if (!blob.includes("email")) return false;
  if (REGISTER_EMAIL_CONFLICT_HINTS.some((hint) => blob.includes(hint))) return false;
  return true;
}
