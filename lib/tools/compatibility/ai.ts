/**
 * Shapes and formatting for the AI two-bottle check
 * (`/api/v1/tools/check-compatibility`). Pure, so it is testable without a DOM.
 */

import { compatibilityToolCopy, toolLocale } from "./copy";
import { doctorRow, doctorSectionTitle, type CompatibilityLevel, type CompatibilityResult, type RoutineTime } from "./engine";

export const AI_TEXT_MAX = 120;

export type ToolTab = "actives" | "ai";

export function readToolTab(search: string): ToolTab {
  return new URLSearchParams(search).get("tab") === "ai" ? "ai" : "actives";
}

/** The default tab has no `?tab=`, so shared pair links stay clean. */
export function withToolTab(search: string, tab: ToolTab): string {
  const params = new URLSearchParams(search);
  if (tab === "ai") params.set("tab", "ai");
  else params.delete("tab");
  const query = params.toString();
  return query ? `?${query}` : "";
}

export type AiQuotaTier = "free" | "premium" | "admin";

export type AiQuota = {
  tier: AiQuotaTier;
  limit: number;
  used: number;
  remaining: number;
  window_hours: number;
  next_available_at: string | null;
};

export type AiVerdict = "ok" | "am_pm" | "alternate" | "avoid";

export type AiAnalysis = {
  item1_name: string;
  item2_name: string;
  detected_actives: { item1: string[]; item2: string[] };
  verdict: AiVerdict;
  headline: string;
  why: string;
  order_steps: { label: string; steps: string[] }[];
  who_should_avoid: string[];
  vietnam_weather_note: string;
  irritation_tips: string[];
};

export type AiCheckResponse =
  | { valid: true; analysis: AiAnalysis; quota: AiQuota | null }
  | { valid: false; message: string; quota: AiQuota | null };

export type AiErrorKind =
  | "quota"
  | "ip_limit"
  | "session"
  | "missing_item"
  | "text_too_long"
  | "bad_image"
  | "image_too_large"
  | "ai_unavailable"
  | "not_configured"
  | "offline"
  | "timeout"
  | "unknown";

export type AiError = {
  kind: AiErrorKind;
  /** Server text (Vietnamese), when there is one. */
  message: string | null;
  nextAvailableAt: string | null;
  quota: AiQuota | null;
};

const LEVEL_BY_VERDICT: Record<AiVerdict, CompatibilityLevel> = {
  ok: "ok",
  am_pm: "split",
  alternate: "alternate",
  avoid: "avoid",
};

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function textList(value: unknown): string[] {
  return Array.isArray(value) ? value.map(text).filter(Boolean) : [];
}

export function parseQuota(value: unknown): AiQuota | null {
  const raw = record(value);
  if (!raw) return null;
  const { tier, limit, used, remaining, window_hours: windowHours } = raw;
  if (tier !== "free" && tier !== "premium" && tier !== "admin") return null;
  if (typeof limit !== "number" || typeof remaining !== "number") return null;
  return {
    tier,
    limit,
    used: typeof used === "number" ? used : Math.max(limit - remaining, 0),
    remaining: Math.max(remaining, 0),
    window_hours: typeof windowHours === "number" ? windowHours : tier === "admin" ? 24 : 168,
    next_available_at: text(raw.next_available_at) || null,
  };
}

/** `data` of a 200 answer. Returns null when the body is not the agreed shape. */
export function parseCheckResponse(value: unknown): AiCheckResponse | null {
  const raw = record(value);
  if (!raw || typeof raw.is_valid_cosmetics !== "boolean") return null;
  const quota = parseQuota(raw.quota);
  if (!raw.is_valid_cosmetics) {
    return { valid: false, message: text(raw.message), quota };
  }

  const verdict = raw.verdict;
  if (typeof verdict !== "string" || !Object.hasOwn(LEVEL_BY_VERDICT, verdict)) return null;
  const actives = record(raw.detected_actives);
  const steps = Array.isArray(raw.order_steps) ? raw.order_steps : [];
  return {
    valid: true,
    quota,
    analysis: {
      item1_name: text(raw.item1_name),
      item2_name: text(raw.item2_name),
      detected_actives: { item1: textList(actives?.item1), item2: textList(actives?.item2) },
      verdict: verdict as AiVerdict,
      headline: text(raw.headline),
      why: text(raw.why),
      order_steps: steps
        .map((block) => ({ label: text(record(block)?.label), steps: textList(record(block)?.steps) }))
        .filter((block) => block.label && block.steps.length > 0),
      who_should_avoid: textList(raw.who_should_avoid),
      vietnam_weather_note: text(raw.vietnam_weather_note),
      irritation_tips: textList(raw.irritation_tips),
    },
  };
}

const ERROR_BY_CODE: Record<string, AiErrorKind> = {
  QUOTA_EXCEEDED: "quota",
  IP_RATE_LIMITED: "ip_limit",
  missing_item: "missing_item",
  text_too_long: "text_too_long",
  invalid_image: "bad_image",
  too_many_images: "bad_image",
  image_too_large: "image_too_large",
  AI_UNAVAILABLE: "ai_unavailable",
  openai_not_configured: "not_configured",
};

/**
 * Reads a failed call. `body` is the parsed error response: 429 answers carry
 * `code`, `message`, `next_available_at` and `quota` at the top level.
 */
export function parseCheckError(input: {
  status: number | null;
  kind?: string;
  code?: string;
  serverMessage?: string;
  body?: unknown;
}): AiError {
  const body = record(input.body);
  const code = text(body?.code) || text(record(body?.error)?.code) || input.code || "";
  const message = text(body?.message) || input.serverMessage || null;

  let kind: AiErrorKind = ERROR_BY_CODE[code] ?? "unknown";
  if (kind === "unknown") {
    if (input.status === 401) kind = "session";
    else if (input.status === 429) kind = "ip_limit";
    else if (input.status === 502) kind = "ai_unavailable";
    else if (input.status === 503) kind = "not_configured";
    else if (input.status === 413) kind = "image_too_large";
    else if (input.kind === "offline" || input.kind === "network") kind = "offline";
    else if (input.kind === "timeout") kind = "timeout";
  }

  return {
    kind,
    message,
    nextAvailableAt: text(body?.next_available_at) || null,
    quota: parseQuota(body?.quota),
  };
}

/** Sun or moon for a server-written block label such as «Buổi tối». */
function routineTime(label: string): RoutineTime {
  const am = /sáng|morning|\bam\b/iu.test(label);
  const pm = /tối|đêm|night|evening|\bpm\b/iu.test(label);
  if (am === pm) return "any";
  return am ? "am" : "pm";
}

/** Puts an AI answer into the same shape the free matrix renders. */
export function toResultCard(analysis: AiAnalysis, locale: string): CompatibilityResult {
  const copy = compatibilityToolCopy(locale);
  const level = LEVEL_BY_VERDICT[analysis.verdict];
  // The backend may already append a "see a doctor" line; do not print it twice.
  const hasDoctorLine = analysis.who_should_avoid.some((line) => /bác sĩ|doctor/iu.test(line));
  return {
    level,
    label: copy.levels[level].label,
    summary: analysis.headline || copy.levels[level].summary,
    same: false,
    why: analysis.why,
    order: analysis.order_steps.map((block) => ({ ...block, time: routineTime(block.label) })),
    safety: {
      kind: "text",
      lines: analysis.who_should_avoid,
      doctor: hasDoctorLine ? null : doctorRow(locale),
      doctorTitle: doctorSectionTitle(locale),
    },
    weather: analysis.vietnam_weather_note || null,
    tips: analysis.irritation_tips.map((text) => ({ text })),
  };
}

const VN_TIME_ZONE = "Asia/Ho_Chi_Minh";

/** "in about 6 days 23 hours" plus the Vietnam-time date, or null when unreadable. */
export function formatNextAvailable(
  iso: string | null,
  locale: string,
  now: number = Date.now(),
): { relative: string; absolute: string } | null {
  if (!iso) return null;
  const at = Date.parse(iso);
  if (Number.isNaN(at)) return null;

  const vi = toolLocale(locale) === "vi";
  const minutes = Math.max(Math.ceil((at - now) / 60_000), 0);
  const unit = (n: number, viName: string, enName: string) =>
    vi ? `${n} ${viName}` : `${n} ${enName}${n === 1 ? "" : "s"}`;

  let span: string;
  if (minutes === 0) {
    span = "";
  } else if (minutes < 60) {
    span = unit(minutes, "phút", "minute");
  } else if (minutes < 24 * 60) {
    const hours = Math.floor(minutes / 60);
    const rest = minutes % 60;
    span = [unit(hours, "giờ", "hour"), rest ? unit(rest, "phút", "minute") : ""].filter(Boolean).join(" ");
  } else {
    const totalHours = Math.ceil(minutes / 60);
    const days = Math.floor(totalHours / 24);
    const hours = totalHours % 24;
    span = [unit(days, "ngày", "day"), hours ? unit(hours, "giờ", "hour") : ""].filter(Boolean).join(" ");
  }
  const relative = span
    ? vi ? `sau khoảng ${span}` : `in about ${span}`
    : vi ? "ngay bây giờ" : "now";

  const date = new Date(at);
  const intl = vi ? "vi-VN" : "en-GB";
  const time = new Intl.DateTimeFormat(intl, {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: VN_TIME_ZONE,
  }).format(date);
  const day = new Intl.DateTimeFormat(intl, {
    weekday: "long",
    day: "2-digit",
    month: "2-digit",
    timeZone: VN_TIME_ZONE,
  }).format(date);
  const absolute = vi ? `${time} ${day} (giờ Việt Nam)` : `${time}, ${day} (Vietnam time)`;

  return { relative, absolute };
}
