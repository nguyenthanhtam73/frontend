import { ApiError, apiGet, apiPost } from "@/lib/api-client";
import {
  parseCheckError,
  parseCheckResponse,
  parseQuota,
  type AiCheckResponse,
  type AiError,
  type AiQuota,
} from "@/lib/tools/compatibility/ai";

export const COMPATIBILITY_CHECK_PATH = "/api/v1/tools/check-compatibility";
export const COMPATIBILITY_QUOTA_PATH = `${COMPATIBILITY_CHECK_PATH}/quota`;

/** The server gives the model up to 90s; do not give up before it does. */
const CHECK_TIMEOUT_MS = 120_000;

export type BottleInput = { text: string; image: File | null };

export function buildCheckForm(item1: BottleInput, item2: BottleInput): FormData {
  const form = new FormData();
  for (const [name, item] of [["item1", item1], ["item2", item2]] as const) {
    const value = item.text.trim();
    if (value) form.append(`${name}_text`, value);
    if (item.image) form.append(`${name}_image`, item.image, item.image.name);
  }
  return form;
}

export async function fetchCompatibilityQuota(): Promise<AiQuota> {
  const data = await apiGet<unknown>(COMPATIBILITY_QUOTA_PATH, { toastOnError: false });
  const quota = parseQuota(data);
  if (!quota) throw new ApiError("parse");
  return quota;
}

export async function submitCompatibilityCheck(
  item1: BottleInput,
  item2: BottleInput,
): Promise<AiCheckResponse> {
  const data = await apiPost<unknown>(COMPATIBILITY_CHECK_PATH, buildCheckForm(item1, item2), {
    toastOnError: false,
    timeoutMs: CHECK_TIMEOUT_MS,
  });
  const response = parseCheckResponse(data);
  if (!response) throw new ApiError("parse");
  return response;
}

export function toCompatibilityError(error: unknown): AiError {
  if (!(error instanceof ApiError)) return parseCheckError({ status: null });
  return parseCheckError({
    status: error.status,
    kind: error.kind,
    code: error.code,
    serverMessage: error.serverMessage,
    body: error.payload,
  });
}
