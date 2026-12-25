import { vietnamDateKey } from "@/lib/cabinet/local-date";

/**
 * Shelf-life math on civil `YYYY-MM-DD` dates. Every value is computed through
 * `Date.UTC` on the calendar parts, so the browser timezone and DST never move
 * a day. "Today" is the Vietnam calendar day.
 */

export type CivilDate = { year: number; month: number; day: number };

/** Days left at or below this (and above 0) count as running out. */
export const SOON_DAYS = 30;

/** From this many days left, the remaining time reads in months. */
const MONTHS_FROM_DAYS = 60;

const DAY_MS = 86_400_000;

export function parseCivilDate(raw: string | null | undefined): CivilDate | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec((raw ?? "").trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month)) return null;
  return { year, month, day };
}

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function toKey({ year, month, day }: CivilDate): string {
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/**
 * Add calendar months, clamping to the last day of a shorter month
 * (31 Jan + 1 → 28 Feb, 29 Feb 2024 + 12 → 28 Feb 2025).
 */
export function addCalendarMonths(date: string, months: number): string | null {
  const from = parseCivilDate(date);
  if (!from) return null;
  const index = from.year * 12 + (from.month - 1) + months;
  const year = Math.floor(index / 12);
  const month = index - year * 12 + 1;
  return toKey({ year, month, day: Math.min(from.day, daysInMonth(year, month)) });
}

/** Whole days from `from` to `to`; negative when `to` is earlier. */
export function daysBetween(from: string, to: string): number | null {
  const a = parseCivilDate(from);
  const b = parseCivilDate(to);
  if (!a || !b) return null;
  return Math.round((Date.UTC(b.year, b.month - 1, b.day) - Date.UTC(a.year, a.month - 1, a.day)) / DAY_MS);
}

/** `DD/MM/YYYY`, or the input when it is not a date. */
export function formatDayMonthYear(date: string): string {
  const parsed = parseCivilDate(date);
  if (!parsed) return date;
  return `${String(parsed.day).padStart(2, "0")}/${String(parsed.month).padStart(2, "0")}/${parsed.year}`;
}

export function isValidPaoMonths(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= 60;
}

function monthsUntil(today: string, deadline: string): number {
  let months = 0;
  while (months < 600) {
    const next = addCalendarMonths(today, months + 1);
    if (!next || next > deadline) break;
    months += 1;
  }
  return months;
}

export type ShelfStatus =
  /** More than `SOON_DAYS` left. */
  | "fresh"
  /** 1 to `SOON_DAYS` days left. */
  | "soon"
  /** The deadline is today or already past. */
  | "expired"
  /** Opened, but no deadline to count down to. */
  | "opened"
  | "untracked";

export type ShelfLife = {
  status: ShelfStatus;
  openedAt: string | null;
  /** `opened_at` + `pao_months`, when both are set. */
  paoDeadline: string | null;
  expiresAt: string | null;
  /** The earlier of the two deadlines. */
  deadline: string | null;
  deadlineSource: "pao" | "printed" | null;
  daysUsed: number | null;
  daysRemaining: number | null;
  /** Set when the remaining time is long enough to read in months. */
  monthsRemaining: number | null;
  /** Share of the opened-to-deadline span still left, 0..1. */
  remainingRatio: number | null;
};

export type ShelfLifeInput = {
  opened_at?: string;
  pao_months?: number | null;
  expires_at?: string;
};

export function computeShelfLife(input: ShelfLifeInput, today: string = vietnamDateKey()): ShelfLife {
  const openedAt = parseCivilDate(input.opened_at) ? input.opened_at!.trim() : null;
  const expiresAt = parseCivilDate(input.expires_at) ? input.expires_at!.trim() : null;
  const paoDeadline =
    openedAt && isValidPaoMonths(input.pao_months) ? addCalendarMonths(openedAt, input.pao_months) : null;

  let deadline: string | null = paoDeadline;
  let deadlineSource: ShelfLife["deadlineSource"] = paoDeadline ? "pao" : null;
  if (expiresAt && (!deadline || expiresAt < deadline)) {
    deadline = expiresAt;
    deadlineSource = "printed";
  }

  const daysUsed = openedAt ? Math.max(0, daysBetween(openedAt, today) ?? 0) : null;
  const base = { openedAt, paoDeadline, expiresAt, deadline, deadlineSource, daysUsed };

  if (!deadline) {
    return {
      ...base,
      status: openedAt ? "opened" : "untracked",
      daysRemaining: null,
      monthsRemaining: null,
      remainingRatio: null,
    };
  }

  const daysRemaining = daysBetween(today, deadline) ?? 0;
  let remainingRatio: number | null = null;
  if (openedAt) {
    const span = daysBetween(openedAt, deadline) ?? 0;
    remainingRatio = span > 0 ? Math.min(1, Math.max(0, daysRemaining / span)) : 0;
  }

  return {
    ...base,
    status: daysRemaining <= 0 ? "expired" : daysRemaining <= SOON_DAYS ? "soon" : "fresh",
    daysRemaining,
    monthsRemaining: daysRemaining >= MONTHS_FROM_DAYS ? monthsUntil(today, deadline) : null,
    remainingRatio,
  };
}

export type RemainingCopy =
  | { key: "shelf.remainingMonths"; values: { months: number } }
  | { key: "shelf.remainingDays"; values: { days: number } }
  | { key: "shelf.soon"; values: { days: number } }
  | { key: "shelf.dueToday" }
  | { key: "shelf.overdueOpened"; values: { days: number } }
  | { key: "shelf.overduePrinted"; values: { days: number } };

/** Badge wording for a product that has a deadline, otherwise null. */
export function remainingCopy(life: ShelfLife): RemainingCopy | null {
  if (life.daysRemaining == null) return null;
  if (life.status === "expired") {
    if (life.daysRemaining === 0) return { key: "shelf.dueToday" };
    const days = -life.daysRemaining;
    return life.deadlineSource === "pao"
      ? { key: "shelf.overdueOpened", values: { days } }
      : { key: "shelf.overduePrinted", values: { days } };
  }
  if (life.status === "soon") return { key: "shelf.soon", values: { days: life.daysRemaining } };
  return life.monthsRemaining != null
    ? { key: "shelf.remainingMonths", values: { months: life.monthsRemaining } }
    : { key: "shelf.remainingDays", values: { days: life.daysRemaining } };
}
