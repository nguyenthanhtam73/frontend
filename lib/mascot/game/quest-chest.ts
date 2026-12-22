import { ApiError, apiPost } from "@/lib/api-client";
import type { RoutineSession } from "@/lib/routine/session-window";

/**
 * Home quest chest on «Nhiệm vụ» after a finished care session.
 * Credits xu via POST /api/v1/mascot/daily-quest/claim.
 */

export const QUEST_CHEST_OPEN_MS = 1500;
export const QUEST_CHEST_FADE_MS = 400;
export const QUEST_CHEST_LID_MS = 450;

const CLAIM = "/api/v1/mascot/daily-quest/claim";
const call = { toastOnError: false, credentials: "include" as const };

export type QuestChestItem = {
  name: string;
  src: string;
};

export type QuestChestGrant = {
  coins: number;
  balance: number | null;
  item: QuestChestItem | null;
};

export type DailyQuestClaim = {
  session: RoutineSession;
  granted: number;
  bonus: number;
  balance: number;
  alreadyClaimed: boolean;
};

/** Display xu from backend `granted` + `bonus`. */
export function dailyQuestCoins(claim: Pick<DailyQuestClaim, "granted" | "bonus">): number {
  return Math.max(0, Math.trunc(claim.granted)) + Math.max(0, Math.trunc(claim.bonus));
}

export function emptyQuestGrant(): QuestChestGrant {
  return { coins: 0, balance: null, item: null };
}

export function questChestOpenMs(reducedMotion: boolean): number {
  return reducedMotion ? QUEST_CHEST_FADE_MS : QUEST_CHEST_OPEN_MS;
}

/** A second tap while the first claim is in flight, or after it succeeded, does nothing. */
export function claimClick(state: { pending: boolean; done: boolean }): "run" | "ignore" {
  if (state.pending || state.done) return "ignore";
  return "run";
}

const ADDRESS = /\b(bạn|mình)\b/i;

/** At most two «mày», and never bạn/mình as you or I. */
export function questChestCopyOk(text: string): boolean {
  const may = text.match(/mày/gi)?.length ?? 0;
  return may <= 2 && !ADDRESS.test(text);
}

export function normalizeQuestGrant(value: QuestChestGrant | void | null): QuestChestGrant {
  if (!value) return emptyQuestGrant();
  const coins = Number.isFinite(value.coins) ? Math.max(0, Math.trunc(value.coins)) : 0;
  const balance =
    value.balance == null || !Number.isFinite(value.balance) ? null : Math.max(0, Math.trunc(value.balance));
  const name = value.item?.name?.trim() ?? "";
  const src = value.item?.src?.trim() ?? "";
  return {
    coins,
    balance,
    item: name && src ? { name: name.slice(0, 80), src: src.slice(0, 240) } : null,
  };
}

/** Server payload → modal grant. Repeat claims show no extra xu and skip balance animation. */
export function dailyQuestClaimGrant(claim: DailyQuestClaim): QuestChestGrant {
  return {
    coins: claim.alreadyClaimed ? 0 : dailyQuestCoins(claim),
    balance: claim.alreadyClaimed ? null : claim.balance,
    item: null,
  };
}

export function readDailyQuestClaim(data: unknown): DailyQuestClaim | null {
  const body = row(data);
  if (!body) return null;
  const granted = int(body.granted);
  const balance = int(body.balance);
  if (granted == null || balance == null) return null;
  const session =
    body.session === "evening" ? "evening" : body.session === "morning" ? "morning" : null;
  if (!session) return null;
  return {
    session,
    granted,
    bonus: int(body.bonus) ?? 0,
    balance,
    alreadyClaimed: body.already_claimed === true,
  };
}

export async function claimDailyQuestChest(session: RoutineSession): Promise<QuestChestGrant> {
  const data = await apiPost<unknown>(CLAIM, { session }, call);
  const claim = readDailyQuestClaim(data);
  if (!claim) throw new ApiError("api", { status: 502, code: "bad_message" });
  return dailyQuestClaimGrant(claim);
}

/** Cubic ease-out from `from` to `to`. `t` is 0..1. */
export function coinAt(from: number, to: number, t: number): number {
  const p = Math.min(1, Math.max(0, t));
  const eased = 1 - (1 - p) ** 3;
  return Math.round(from + (to - from) * eased);
}

function row(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function int(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  return Math.max(0, Math.trunc(value));
}