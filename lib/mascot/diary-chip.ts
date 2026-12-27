/**
 * Pure rules for the floating Bé Da: where she shows, what she says, her
 * progress badge, and where she and her popup sit.
 */

import type { RoutineToday } from "@/lib/mascot/model";
import { sessionComplete } from "@/lib/routine/session-window";
import type { RoutineDTO, RoutineStepDTO } from "@/lib/types/routine";

export const CHIP_LEVEL_UP_KEY = "beda-diary-chip-levelup";

/**
 * Her own room (`be-da`, and the app WebView under `goc-binh-yen`), the skin
 * check capture screen, onboarding, auth, and the `dev` screenshot routes.
 */
const HIDDEN_ROOTS = new Set(["be-da", "goc-binh-yen", "check-in", "onboarding", "login", "register", "dev"]);

/** `pathname` without the locale prefix, as `usePathname` from next-intl gives it. */
export function hidesFloatingBeDa(pathname: string | null | undefined): boolean {
  return HIDDEN_ROOTS.has((pathname ?? "").split("/").filter(Boolean)[0] ?? "");
}

export type ChipRoute = "routine" | "progress" | "other";

export function chipRoute(pathname: string | null | undefined): ChipRoute {
  const first = (pathname ?? "").split("/").filter(Boolean)[0];
  if (first === "routine") return "routine";
  if (first === "progress") return "progress";
  return "other";
}

export type SessionCount = { done: number; total: number };
export type ChipProgress = { morning: SessionCount; evening: SessionCount };

function countSteps(steps: readonly RoutineStepDTO[]): SessionCount {
  return { done: steps.filter((step) => step.completed === true).length, total: steps.length };
}

/**
 * Today's routine wins. The mascot counts fill in until it loads.
 * Null means nobody knows yet, which is not the same as an empty routine.
 */
export function chipProgress(
  routine: Partial<RoutineDTO> | null | undefined,
  mascot: RoutineToday | null | undefined,
): ChipProgress | null {
  if (routine && Array.isArray(routine.morning) && Array.isArray(routine.evening)) {
    return { morning: countSteps(routine.morning), evening: countSteps(routine.evening) };
  }
  if (mascot && mascot.amTotal + mascot.pmTotal > 0) {
    return {
      morning: { done: mascot.amDone, total: mascot.amTotal },
      evening: { done: mascot.pmDone, total: mascot.pmTotal },
    };
  }
  return null;
}

export function pendingSteps(progress: ChipProgress | null): number {
  if (!progress) return 0;
  const left = (session: SessionCount) => Math.max(0, session.total - session.done);
  return left(progress.morning) + left(progress.evening);
}

/** Both sessions together. Null when unknown or when there are no steps to count. */
export function dayCount(progress: ChipProgress | null): SessionCount | null {
  if (!progress) return null;
  const total = progress.morning.total + progress.evening.total;
  return total > 0 ? { done: total - pendingSteps(progress), total } : null;
}

function finished(session: SessionCount): boolean {
  return sessionComplete(
    Array.from({ length: session.total }, (_, index) => ({ completed: index < session.done })),
  );
}

/** A finished session whose chest is still closed, so there is xu waiting in her room. */
export function chestWaiting(
  progress: ChipProgress | null,
  claimed: { morning: boolean; evening: boolean } | null,
): boolean {
  if (!progress || !claimed) return false;
  return (finished(progress.morning) && !claimed.morning) || (finished(progress.evening) && !claimed.evening);
}

export type ChipNotice = "levelUp" | "gift" | "steps";

export function chipNotice(input: {
  progress: ChipProgress | null;
  chest: boolean;
  levelUp: boolean;
}): ChipNotice | null {
  if (input.levelUp) return "levelUp";
  if (input.chest) return "gift";
  return pendingSteps(input.progress) > 0 ? "steps" : null;
}

const ROUTE_STATES = ["hello", "empty", "morning", "evening", "done"] as const;
type RouteState = (typeof ROUTE_STATES)[number];
const SHARED_STATES = ["dozing", "dozingPending", "later", "missedMorning"] as const;

export type ChipBubbleKey =
  | `chip.bubble.${ChipRoute}.${RouteState}`
  | `chip.bubble.${(typeof SHARED_STATES)[number]}`;

/** Every key `chipBubble` can return, for the message test. */
export const CHIP_BUBBLE_KEYS: readonly ChipBubbleKey[] = [
  ...(["routine", "progress", "other"] as const).flatMap((route) =>
    ROUTE_STATES.map((state): ChipBubbleKey => `chip.bubble.${route}.${state}`),
  ),
  ...SHARED_STATES.map((state): ChipBubbleKey => `chip.bubble.${state}`),
];

export function chipBubble(input: {
  route: ChipRoute;
  progress: ChipProgress | null;
  dozing: boolean;
  /** True from 04:00 to 16:00 Vietnam time. */
  morningOpen: boolean;
}): { key: ChipBubbleKey; count: number } {
  const { route, progress, dozing, morningOpen } = input;
  const pending = pendingSteps(progress);
  if (dozing) {
    return { key: pending > 0 ? "chip.bubble.dozingPending" : "chip.bubble.dozing", count: pending };
  }
  const say = (state: RouteState, count = 0) => ({ key: `chip.bubble.${route}.${state}` as const, count });
  if (!progress) return say("hello");
  if (progress.morning.total + progress.evening.total === 0) return say("empty");
  if (pending === 0) return say("done");
  const morningLeft = Math.max(0, progress.morning.total - progress.morning.done);
  const eveningLeft = Math.max(0, progress.evening.total - progress.evening.done);
  if (morningOpen) {
    if (morningLeft > 0) return say("morning", morningLeft);
    return { key: "chip.bubble.later", count: eveningLeft };
  }
  if (eveningLeft > 0) return say("evening", eveningLeft);
  return { key: "chip.bubble.missedMorning", count: morningLeft };
}

export type ChipMood = "happy" | "sparkle" | "sleepy" | "hug" | "care" | "normal";

export function chipMood(mood: string): ChipMood {
  if (mood === "happy" || mood === "sparkle" || mood === "sleepy") return mood;
  if (mood === "hug_return") return "hug";
  if (mood === "acne" || mood === "oily" || mood === "dry" || mood === "red" || mood === "dark_spot") return "care";
  return "normal";
}

export type Box = { top: number; left: number; right: number; bottom: number };
export type Size = { width: number; height: number };

/** Room for the speech tail between the popup and her badge. */
const POPOVER_GAP = 14;
const POPOVER_MARGIN = 12;
/** A shorter slot above her is not worth scrolling in. */
const MIN_ABOVE_HEIGHT = 320;
/** Keeps the tail off the 26px rounded corners. */
const TAIL_INSET = 36;

export type PopoverPlacement = {
  left: number;
  maxHeight: number;
} & (
  | { side: "above"; bottom: number; tail: number }
  | { side: "left" | "cover"; top: number }
);

/**
 * Above her with a tail pointing down. On a short screen she gets the popup
 * beside her, or over her when there is no room beside her either.
 */
export function placePopover(anchor: Box, size: Size, viewport: Size): PopoverPlacement {
  const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(value, max));
  const left = clamp(anchor.right - size.width, POPOVER_MARGIN, viewport.width - size.width - POPOVER_MARGIN);
  const full = viewport.height - POPOVER_MARGIN * 2;
  const above = anchor.top - POPOVER_GAP - POPOVER_MARGIN;
  if (above >= Math.min(size.height, MIN_ABOVE_HEIGHT)) {
    const tail = clamp((anchor.left + anchor.right) / 2 - left, TAIL_INSET, size.width - TAIL_INSET);
    return { side: "above", left, bottom: viewport.height - anchor.top + POPOVER_GAP, maxHeight: above, tail };
  }
  const beside = anchor.left - POPOVER_GAP - size.width;
  if (beside >= POPOVER_MARGIN) {
    const height = Math.min(size.height, full);
    const top = clamp(anchor.bottom - height, POPOVER_MARGIN, viewport.height - POPOVER_MARGIN - height);
    return { side: "left", left: beside, top, maxHeight: full };
  }
  return { side: "cover", left, top: POPOVER_MARGIN, maxHeight: full };
}

/** A bar or toast pinned near the bottom edge, from its CSS `bottom` and layout height. */
export type BottomObstacle = { left: number; right: number; bottom: number; height: number };

/**
 * How far above the bottom edge her corner is taken. Only what reaches into her
 * column counts. Zero leaves her in the corner.
 */
export function chipClearance(
  obstacles: readonly BottomObstacle[],
  column: { left: number; right: number },
): number {
  let clearance = 0;
  for (const { left, right, bottom, height } of obstacles) {
    if (height <= 0 || right <= column.left || left >= column.right) continue;
    clearance = Math.max(clearance, bottom + height);
  }
  return Math.ceil(clearance);
}

export type ScreenBox = { left: number; right: number; top: number; bottom: number };

/** Whether `box` hides any part of another box that has a size. */
export function coversAny(box: ScreenBox, others: readonly ScreenBox[]): boolean {
  return others.some(
    (other) =>
      other.right > other.left &&
      other.bottom > other.top &&
      other.left < box.right &&
      other.right > box.left &&
      other.top < box.bottom &&
      other.bottom > box.top,
  );
}
