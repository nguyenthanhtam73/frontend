import type { ApiEnvelope } from "@/lib/api-envelope";

import {
  isRegisterInvalidEmailResponse,
} from "@/lib/auth/email-format";

export type RegisterFormMessages = {
  generic: string;
  invalidEmail: string;
  invalidEmailAscii: string;
  invalidPassword: string;
  missingFields: string;
};

export type RegisterFieldErrors = {
  email?: string;
  password?: string;
  form?: string;
};

function readApiError(body: unknown): { code: string; message: string } {
  if (!body || typeof body !== "object") return { code: "", message: "" };
  const err = (body as ApiEnvelope).error;
  const code = typeof err?.code === "string" ? err.code.trim().toLowerCase() : "";
  const message = typeof err?.message === "string" ? err.message.trim() : "";
  return { code, message };
}

/** Maps register API failures to inline field hints — no raw English error codes. */
export function mapRegisterApiErrors(
  status: number,
  body: unknown,
  messages: RegisterFormMessages,
): RegisterFieldErrors {
  if (isRegisterInvalidEmailResponse(status, body)) {
    return { email: messages.invalidEmail };
  }

  const { code, message } = readApiError(body);
  const blob = `${code} ${message}`.toLowerCase();

  if (code === "invalid_input") {
    if (blob.includes("password") && !blob.includes("email and password")) {
      return { password: messages.invalidPassword };
    }
    if (blob.includes("email") && blob.includes("password")) {
      return { form: messages.missingFields };
    }
    if (blob.includes("email")) {
      return { email: messages.invalidEmail };
    }
    if (blob.includes("password")) {
      return { password: messages.invalidPassword };
    }
    return { form: messages.generic };
  }

  if (message && !code) {
    return { form: message };
  }

  if (message && code) {
    // Prefer server copy when it already looks user-facing (e.g. Vietnamese), without appending code.
    if (/[^\x00-\x7F]/.test(message)) {
      return { form: message };
    }
    return { form: messages.generic };
  }

  return { form: messages.generic };
}