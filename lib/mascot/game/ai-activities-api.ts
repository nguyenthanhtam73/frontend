/** AI companion activities: `/api/v1/mascot/ai-activities`. */

import { ApiError, apiGet, apiPost } from "@/lib/api-client";
import {
  AI_PERSONA_GENDERS,
  AI_PERSONA_NAMES,
  AI_PERSONA_PORTRAITS,
  isAiPersona,
  type AiPersona,
  type CompanionGender,
} from "@/lib/mascot/game/companion";
import { lobbyLook } from "@/lib/mascot/game/lobby-live";
import type { GameLook } from "@/lib/mascot/game/look";

const AI = "/api/v1/mascot/ai-activities";
const call = { toastOnError: false, credentials: "include" as const };

export const AI_DAILY_POINTS_CAP = 30;
export const AI_MAX_LEVEL = 5;

export const LOST_ITEM_IDS = [
  "sunscreen_tube",
  "pink_headband",
  "pocket_mirror",
  "facial_mist",
  "lip_balm",
  "hair_clip",
] as const;
export type LostItemId = (typeof LOST_ITEM_IDS)[number];

export type AiFriendship = {
  persona: AiPersona;
  name: string;
  level: number;
  points: number;
  pointsAdded: number;
  /** Null at the top level. */
  nextLevelPoints: number | null;
  dailyPoints: number;
  dailyPointsCap: number;
  leveledUp: boolean;
  newLevel: number | null;
  milestoneCoinsAwarded: number;
};

export type AiQuiz = {
  day: string;
  questionId: string;
  hostPersona: AiPersona | null;
  hostName: string;
  prompt: string;
  options: { id: string; label: string }[];
  answered: boolean;
  selectedIndex: number | null;
  correct: boolean | null;
  correctIndex: number | null;
  explanation: string;
  coinsAwarded: number | null;
};

export type AiLostItem = {
  day: string;
  itemId: LostItemId;
  itemName: string;
  ownerPersona: AiPersona | null;
  ownerName: string;
  hint: string;
  /** 0..1 lobby world fractions, at the feet. */
  x: number;
  y: number;
  claimed: boolean;
};

export type AiWashRules = {
  targetSeconds: number;
  minSeconds: number;
  rewardCoins: number;
  dailyRewardClaimed: boolean;
};

export type AiMilestone = { level: number; points: number; coins: number; unlocked: boolean };

export type AiCompanion = {
  persona: AiPersona;
  name: string;
  gender: CompanionGender;
  look: GameLook;
  level: number;
  points: number;
  nextLevelPoints: number | null;
  dailyPoints: number;
  dailyPointsCap: number;
  todayStory: string;
  milestones: AiMilestone[];
};

/** Keyed by persona. The server's array order carries no meaning. */
export type AiCompanionMap = Partial<Record<AiPersona, AiCompanion>>;

export type AiRoomVisitor = {
  day: string;
  persona: AiPersona;
  name: string;
  gender: CompanionGender;
  look: GameLook;
  level: number;
  greeting: string;
  greetedToday: boolean;
  replyMessage: string;
};

export type AiSummary = {
  day: string;
  coinBalance: number | null;
  quiz: AiQuiz | null;
  lostItem: AiLostItem | null;
  wash: AiWashRules;
  companions: AiCompanionMap;
  roomVisitor: AiRoomVisitor | null;
};

export type AiQuizAnswer = {
  selectedIndex: number;
  correct: boolean;
  correctIndex: number;
  explanation: string;
  coinsAwarded: number;
  coinBalance: number | null;
  friendship: AiFriendship | null;
};

export type AiLostClaim = {
  itemName: string;
  ownerName: string;
  coinsAwarded: number;
  coinBalance: number | null;
  alreadyClaimed: boolean;
  replyMessage: string;
  friendship: AiFriendship | null;
};

export type AiCoachLine = { atSecond: number; text: string };

export type AiWashSession = {
  sessionId: string;
  persona: AiPersona;
  personaName: string;
  targetSeconds: number;
  minSeconds: number;
  dailyRewardClaimed: boolean;
  coachingLines: AiCoachLine[];
};

export type AiWashResult = {
  persona: AiPersona | null;
  coinsAwarded: number;
  coinBalance: number | null;
  replyMessage: string;
  friendship: AiFriendship | null;
};

export type AiGreetResult = {
  persona: AiPersona;
  alreadyGreeted: boolean;
  replyMessage: string;
  /** Already includes any milestone xu in `friendship`. */
  coinsAwarded: number;
  coinBalance: number | null;
  friendship: AiFriendship | null;
};

type Row = Record<string, unknown>;

const row = (value: unknown): Row | null => (value && typeof value === "object" ? (value as Row) : null);
const text = (value: unknown, max = 400) => (typeof value === "string" ? value.trim().slice(0, max) : "");
const num = (value: unknown): number | null => (typeof value === "number" && Number.isFinite(value) ? value : null);
const int = (value: unknown, fallback = 0) => {
  const n = num(value);
  return n == null ? fallback : Math.round(n);
};

function genderOf(value: unknown, persona: AiPersona): CompanionGender {
  return value === "male" || value === "female" ? value : AI_PERSONA_GENDERS[persona];
}

function lookOf(value: unknown, persona: AiPersona): GameLook {
  const look = row(value);
  if (!look || !text(look.outfit)) return AI_PERSONA_PORTRAITS[persona];
  return lobbyLook(text(look.outfit), text(look.hair), text(look.accessory));
}

export function readFriendship(value: unknown): AiFriendship | null {
  const data = row(value);
  if (!data || !isAiPersona(data.persona)) return null;
  return {
    persona: data.persona,
    name: text(data.name, 40) || AI_PERSONA_NAMES[data.persona],
    level: Math.min(AI_MAX_LEVEL, Math.max(1, int(data.level, 1))),
    points: Math.max(0, int(data.points)),
    pointsAdded: Math.max(0, int(data.points_added)),
    nextLevelPoints: num(data.next_level_points),
    dailyPoints: Math.max(0, int(data.daily_points)),
    dailyPointsCap: int(data.daily_points_cap, AI_DAILY_POINTS_CAP) || AI_DAILY_POINTS_CAP,
    leveledUp: data.leveled_up === true,
    newLevel: num(data.new_level),
    milestoneCoinsAwarded: Math.max(0, int(data.milestone_coins_awarded)),
  };
}

export function readQuiz(value: unknown): AiQuiz | null {
  const data = row(value);
  if (!data || !text(data.prompt) || !Array.isArray(data.options)) return null;
  const options = data.options.flatMap((item) => {
    const option = row(item);
    const label = option ? text(option.label, 160) : "";
    return option && label ? [{ id: text(option.id, 40) || label, label }] : [];
  });
  if (options.length === 0) return null;
  return {
    day: text(data.day, 16),
    questionId: text(data.question_id, 64),
    hostPersona: isAiPersona(data.host_persona) ? data.host_persona : null,
    hostName: text(data.host_name, 40),
    prompt: text(data.prompt),
    options,
    answered: data.answered === true,
    selectedIndex: num(data.selected_index),
    correct: typeof data.correct === "boolean" ? data.correct : null,
    correctIndex: num(data.correct_index),
    explanation: text(data.explanation, 600),
    coinsAwarded: num(data.coins_awarded),
  };
}

export function readLostItem(value: unknown): AiLostItem | null {
  const data = row(value);
  if (!data) return null;
  const itemId = LOST_ITEM_IDS.find((id) => id === data.item_id);
  const x = num(data.x);
  const y = num(data.y);
  if (!itemId || x == null || y == null) return null;
  return {
    day: text(data.day, 16),
    itemId,
    itemName: text(data.item_name, 60),
    ownerPersona: isAiPersona(data.owner_persona) ? data.owner_persona : null,
    ownerName: text(data.owner_name, 40),
    hint: text(data.hint),
    x: Math.min(1, Math.max(0, x)),
    y: Math.min(1, Math.max(0, y)),
    claimed: data.claimed === true,
  };
}

function readCompanionState(value: unknown): AiCompanion | null {
  const data = row(value);
  if (!data || !isAiPersona(data.persona)) return null;
  const persona = data.persona;
  const milestones = Array.isArray(data.milestones)
    ? data.milestones.flatMap((item) => {
        const step = row(item);
        const level = step ? int(step.level) : 0;
        return step && level > 1
          ? [{ level, points: int(step.points), coins: int(step.coins), unlocked: step.unlocked === true }]
          : [];
      })
    : [];
  return {
    persona,
    name: text(data.name, 40) || AI_PERSONA_NAMES[persona],
    gender: genderOf(data.gender, persona),
    look: lookOf(data.look, persona),
    level: Math.min(AI_MAX_LEVEL, Math.max(1, int(data.level, 1))),
    points: Math.max(0, int(data.points)),
    nextLevelPoints: num(data.next_level_points),
    dailyPoints: Math.max(0, int(data.daily_points)),
    dailyPointsCap: int(data.daily_points_cap, AI_DAILY_POINTS_CAP) || AI_DAILY_POINTS_CAP,
    todayStory: text(data.today_story, 600),
    milestones,
  };
}

export function readCompanions(value: unknown): AiCompanionMap {
  const out: AiCompanionMap = {};
  if (!Array.isArray(value)) return out;
  for (const item of value) {
    const companion = readCompanionState(item);
    if (companion) out[companion.persona] = companion;
  }
  return out;
}

export function readRoomVisitor(value: unknown): AiRoomVisitor | null {
  const data = row(value);
  if (!data || !isAiPersona(data.persona)) return null;
  const persona = data.persona;
  return {
    day: text(data.day, 16),
    persona,
    name: text(data.name, 40) || AI_PERSONA_NAMES[persona],
    gender: genderOf(data.gender, persona),
    look: lookOf(data.look, persona),
    level: Math.max(1, int(data.level, 1)),
    greeting: text(data.greeting, 240),
    greetedToday: data.greeted_today === true,
    replyMessage: text(data.reply_message, 240),
  };
}

export function readAiSummary(value: unknown): AiSummary | null {
  const data = row(value);
  if (!data || !Array.isArray(data.companions)) return null;
  const wash = row(data.wash_timer) ?? {};
  return {
    day: text(data.day, 16),
    coinBalance: num(data.coin_balance),
    quiz: readQuiz(data.quiz),
    lostItem: readLostItem(data.lost_item),
    wash: {
      targetSeconds: int(wash.target_seconds, 60) || 60,
      minSeconds: int(wash.min_seconds, 55) || 55,
      rewardCoins: int(wash.reward_coins, 5),
      dailyRewardClaimed: wash.daily_reward_claimed === true,
    },
    companions: readCompanions(data.companions),
    roomVisitor: readRoomVisitor(data.room_visitor),
  };
}

const bad = () => new ApiError("api", { status: 502, code: "bad_message" });

export async function getAiSummary(): Promise<AiSummary> {
  const summary = readAiSummary(await apiGet<unknown>(AI, call));
  if (!summary) throw bad();
  return summary;
}

export async function answerQuiz(optionIndex: number): Promise<AiQuizAnswer> {
  const data = row(await apiPost<unknown>(`${AI}/quiz/answer`, { option_index: optionIndex }, call));
  const correctIndex = data ? num(data.correct_index) : null;
  if (!data || correctIndex == null) throw bad();
  return {
    selectedIndex: int(data.selected_index, optionIndex),
    correct: data.correct === true,
    correctIndex,
    explanation: text(data.explanation, 600),
    coinsAwarded: int(data.coins_awarded),
    coinBalance: num(data.coin_balance),
    friendship: readFriendship(data.friendship),
  };
}

export async function claimLostItem(): Promise<AiLostClaim> {
  const data = row(await apiPost<unknown>(`${AI}/lost-item/claim`, undefined, call));
  if (!data) throw bad();
  return {
    itemName: text(data.item_name, 60),
    ownerName: text(data.owner_name, 40),
    coinsAwarded: int(data.coins_awarded),
    coinBalance: num(data.coin_balance),
    alreadyClaimed: data.already_claimed === true,
    replyMessage: text(data.reply_message, 240),
    friendship: readFriendship(data.friendship),
  };
}

export async function startWashTimer(persona: AiPersona): Promise<AiWashSession> {
  const data = row(await apiPost<unknown>(`${AI}/wash-timer/start`, { persona }, call));
  const sessionId = data ? text(data.session_id, 80) : "";
  if (!data || !sessionId) throw bad();
  const lines = Array.isArray(data.coaching_lines)
    ? data.coaching_lines.flatMap((item) => {
        const line = row(item);
        const words = line ? text(line.text, 240) : "";
        return line && words ? [{ atSecond: Math.max(0, int(line.at_second)), text: words }] : [];
      })
    : [];
  return {
    sessionId,
    persona: isAiPersona(data.persona) ? data.persona : persona,
    personaName: text(data.persona_name, 40) || AI_PERSONA_NAMES[persona],
    targetSeconds: int(data.target_seconds, 60) || 60,
    minSeconds: int(data.min_seconds, 55) || 55,
    dailyRewardClaimed: data.daily_reward_claimed === true,
    coachingLines: lines.sort((a, b) => a.atSecond - b.atSecond),
  };
}

export async function completeWashTimer(sessionId: string): Promise<AiWashResult> {
  const data = row(await apiPost<unknown>(`${AI}/wash-timer/complete`, { session_id: sessionId }, call));
  if (!data) throw bad();
  return {
    persona: isAiPersona(data.persona) ? data.persona : null,
    coinsAwarded: int(data.coins_awarded),
    coinBalance: num(data.coin_balance),
    replyMessage: text(data.reply_message, 240),
    friendship: readFriendship(data.friendship),
  };
}

export async function greetRoomVisitor(): Promise<AiGreetResult> {
  const data = row(await apiPost<unknown>(`${AI}/room-visitor/greet`, undefined, call));
  if (!data || !isAiPersona(data.persona)) throw bad();
  return {
    persona: data.persona,
    alreadyGreeted: data.already_greeted === true,
    replyMessage: text(data.reply_message, 240),
    coinsAwarded: int(data.coins_awarded),
    coinBalance: num(data.coin_balance),
    friendship: readFriendship(data.friendship),
  };
}

export function aiErrorCode(err: unknown): string {
  return err instanceof ApiError ? err.code ?? "" : "";
}

/** `400 too_early` says how long is left. */
export function remainingSeconds(err: unknown): number | null {
  if (!(err instanceof ApiError)) return null;
  const n = num(row(row(err.payload)?.error)?.remaining_seconds);
  return n == null ? null : Math.max(1, Math.ceil(n));
}

/** The companion's new standing, with the milestones it has now passed. */
export function applyFriendship(companions: AiCompanionMap, next: AiFriendship): AiCompanionMap {
  const have = companions[next.persona];
  if (!have) return companions;
  return {
    ...companions,
    [next.persona]: {
      ...have,
      level: next.level,
      points: next.points,
      nextLevelPoints: next.nextLevelPoints,
      dailyPoints: next.dailyPoints,
      dailyPointsCap: next.dailyPointsCap,
      milestones: have.milestones.map((step) => ({ ...step, unlocked: step.unlocked || step.level <= next.level })),
    },
  };
}
