/**
 * Cờ Caro Bé Da: the wire contract of `/api/v1/mascot/caro/*` and the
 * `caro_*` frames on the lobby socket. The server owns every rule; this file
 * only reads what it sends.
 */

export const CARO_SIZE = 10;
export const CARO_TURN_SECONDS = 20;
export const CARO_CHALLENGE_TTL_MS = 30_000;
export const CARO_STAKES: readonly number[] = [0, 5, 10, 20];
export const CARO_DAILY_WIN_CAP = 60;
export const CARO_OPPONENT_DAILY_LIMIT = 3;
export const CARO_BOSS_BONUS_XU = 5;
export const CARO_QUEST_REWARD_XU = 10;
/** The server sends a streak badge from this many wins in a row. */
export const CARO_STREAK_MIN = 3;
export const CARO_LEADERBOARD_LIMIT = 10;

export const CARO_WINNER_EXPRESSIONS = ["smug_eyebrow", "yawn_bored", "dismiss_sunglasses"] as const;
export const CARO_LOSER_EXPRESSIONS = ["pouty", "shocked", "fiery_rematch"] as const;
export type CaroWinnerExpression = (typeof CARO_WINNER_EXPRESSIONS)[number];
export type CaroLoserExpression = (typeof CARO_LOSER_EXPRESSIONS)[number];
export type CaroExpression = CaroWinnerExpression | CaroLoserExpression;

export type CaroStone = "x" | "o";
export type CaroCell = "" | CaroStone;
export type CaroPoint = { row: number; col: number };

export type CaroPlayer = {
  seat: CaroStone;
  kind: "human" | "ai";
  you: boolean;
  nickname: string;
  persona?: string;
  /** A human's lobby id, the target of a rematch challenge. Empty once they left. */
  id?: string;
  /** A friend-invite player without an account. */
  isGuest?: true;
  consecutiveTimeouts: number;
};

export type CaroOutcome = "win" | "loss" | "draw" | "void";

export type CaroResult = {
  outcome: CaroOutcome;
  payoutXu: number;
  netXu: number;
  bossFirstWinBonus: number;
  balanceXu: number;
  dailyWinXu: number;
  dailyWinCap: number;
  capped: boolean;
  hasCaroCrown: boolean;
  /** Set only on the first win of the VN day while the daily quest is unclaimed. */
  dailyQuestReady: boolean;
};

export type CaroDailyQuest = {
  dayVn: string;
  targetWins: number;
  /** Can pass `targetWins`. */
  winsToday: number;
  rewardXu: number;
  completed: boolean;
  claimed: boolean;
  canClaim: boolean;
  claimedAt: string | null;
};

export type CaroBadge = "top1" | "top2" | "top3" | "streak" | "";

export type CaroWeeklyRank = 1 | 2 | 3;

export type CaroWeekly = {
  /** Monday of the week in Asia/Ho_Chi_Minh, `YYYY-MM-DD`. */
  weekKey: string;
  resetsAt: string;
  wins: number;
  currentStreak: number;
  bestStreak: number;
  /** 0 is unranked. */
  rank: number;
  badge: CaroBadge;
};

/** Flip to `true` to open «BXH tuần» to everyone again. */
export const CARO_LEADERBOARD_PUBLIC = false;

export function canShowCaroLeaderboard(isAdmin: boolean): boolean {
  return CARO_LEADERBOARD_PUBLIC || isAdmin;
}

export type CaroLeaderboardRow = {
  /** 0 is unranked. */
  rank: number;
  displayName: string;
  wins: number;
  currentStreak: number;
  bestStreak: number;
  isYou: boolean;
  badge: CaroBadge;
};

export type CaroLeaderboard = {
  weekKey: string;
  resetsAt: string;
  top: CaroLeaderboardRow[];
  me: CaroLeaderboardRow;
};

export type CaroQuestClaim = {
  rewardXu: number;
  balanceXu: number;
  dailyQuest: CaroDailyQuest;
};

export type CaroEndReason = "five_in_row" | "draw" | "timeout" | "forfeit" | "left" | "void" | "";

export type CaroMatch = {
  matchId: string;
  mode: "bot" | "pvp";
  status: "active" | "finished" | "void";
  board: CaroCell[][];
  you: CaroStone;
  turn: CaroStone | "";
  players: Record<CaroStone, CaroPlayer>;
  stake: number;
  pot: number;
  isBossMatch: boolean;
  turnSeconds: number;
  /** When this turn runs out on this device's clock. Null on the AI turn or once over. */
  deadlineAt: number | null;
  moveCount: number;
  lastMove: CaroPoint | null;
  winningCells: CaroPoint[];
  autoMove: boolean;
  timeoutWarning: boolean;
  timeoutPlayer: CaroStone | "";
  consecutiveTimeouts: number;
  winner: CaroStone | "draw" | "";
  endReason: CaroEndReason;
  expressions: { winner: CaroWinnerExpression; loser: CaroLoserExpression } | null;
  result: CaroResult | null;
};

export type CaroPerson = {
  id: string;
  nickname: string;
  outfit: string;
  hair: string;
  accessory: string;
  gender?: "male";
  persona?: string;
};

export type CaroChallenge = {
  challengeId: string;
  stake: number;
  from: CaroPerson;
  to: CaroPerson;
  /** On this device's clock. */
  expiresAt: number;
};

export type CaroStatus = {
  balanceXu: number;
  dailyWinXu: number;
  dailyWinCap: number;
  stakes: number[];
  turnSeconds: number;
  opponentDailyLimit: number;
  /** Today's paid matches per AI persona. People are not listed. */
  paidMatchesToday: Record<string, number>;
  hasCaroCrown: boolean;
  bossFirstWinBonus: number;
  bossBonusClaimedToday: boolean;
  dailyQuest: CaroDailyQuest | null;
  weekly: CaroWeekly | null;
  activeMatch: CaroMatch | null;
  incoming: CaroChallenge[];
  outgoing: CaroChallenge[];
};

export const CARO_CHALLENGE_OPS = [
  "caro_challenge",
  "caro_challenge_declined",
  "caro_challenge_cancelled",
  "caro_challenge_expired",
] as const;
export const CARO_MATCH_OPS = ["caro_match_start", "caro_move", "caro_match_end"] as const;

/** Sent to an inviter when a guest is waiting on their link, or stopped waiting. */
export const CARO_INVITE_OPS = ["caro_invite_join", "caro_invite_closed"] as const;

export type CaroChallengeOp = (typeof CARO_CHALLENGE_OPS)[number];
export type CaroMatchOp = (typeof CARO_MATCH_OPS)[number];
export type CaroInviteOp = (typeof CARO_INVITE_OPS)[number];

export type CaroInviteNotice = {
  code: string;
  matchId: string;
  guestName: string;
  /** On this device's clock. */
  expiresAt: number;
};

export type CaroEvent =
  | { op: CaroChallengeOp; challenge: CaroChallenge }
  | { op: CaroMatchOp; match: CaroMatch }
  | { op: CaroInviteOp; invite: CaroInviteNotice };

type Row = Record<string, unknown>;

function record(value: unknown): Row | null {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Row) : null;
}

function int(value: unknown, fallback = 0): number {
  return typeof value === "number" && Number.isFinite(value) ? Math.trunc(value) : fallback;
}

function text(value: unknown, max = 64): string {
  return typeof value === "string" ? value.slice(0, max) : "";
}

function stone(value: unknown): CaroStone | "" {
  return value === "x" || value === "o" ? value : "";
}

function point(value: unknown): CaroPoint | null {
  const row = record(value);
  if (!row) return null;
  const r = int(row.row, -1);
  const c = int(row.col, -1);
  return r >= 0 && r < CARO_SIZE && c >= 0 && c < CARO_SIZE ? { row: r, col: c } : null;
}

function readBoard(value: unknown): CaroCell[][] | null {
  if (!Array.isArray(value) || value.length !== CARO_SIZE) return null;
  const board: CaroCell[][] = [];
  for (const line of value) {
    if (!Array.isArray(line) || line.length !== CARO_SIZE) return null;
    board.push(line.map((cell) => stone(cell)));
  }
  return board;
}

function readPlayer(value: unknown, seat: CaroStone): CaroPlayer {
  const row = record(value) ?? {};
  const persona = text(row.persona, 32);
  const id = text(row.id, 32);
  return {
    seat,
    kind: row.kind === "ai" ? "ai" : "human",
    you: row.you === true,
    nickname: text(row.nickname, 40),
    ...(persona ? { persona } : {}),
    ...(id ? { id } : {}),
    ...(row.is_guest === true ? { isGuest: true as const } : {}),
    consecutiveTimeouts: int(row.consecutive_timeouts),
  };
}

function readResult(value: unknown): CaroResult | null {
  const row = record(value);
  if (!row) return null;
  const outcome = row.outcome;
  if (outcome !== "win" && outcome !== "loss" && outcome !== "draw" && outcome !== "void") return null;
  return {
    outcome,
    payoutXu: int(row.payout_xu),
    netXu: int(row.net_xu),
    bossFirstWinBonus: int(row.boss_first_win_bonus),
    balanceXu: int(row.balance_xu),
    dailyWinXu: int(row.daily_win_xu),
    dailyWinCap: int(row.daily_win_cap, CARO_DAILY_WIN_CAP),
    capped: row.capped === true,
    hasCaroCrown: row.has_caro_crown === true,
    dailyQuestReady: row.daily_quest_ready === true,
  };
}

export function readCaroDailyQuest(value: unknown): CaroDailyQuest | null {
  const row = record(value);
  if (!row) return null;
  return {
    dayVn: text(row.day_vn, 10),
    targetWins: Math.max(1, int(row.target_wins, 1)),
    winsToday: Math.max(0, int(row.wins_today)),
    rewardXu: int(row.reward_xu),
    completed: row.completed === true,
    claimed: row.claimed === true,
    canClaim: row.can_claim === true,
    claimedAt: typeof row.claimed_at === "string" ? row.claimed_at : null,
  };
}

function readBadge(value: unknown): CaroBadge {
  return value === "top1" || value === "top2" || value === "top3" || value === "streak" ? value : "";
}

export function readCaroWeekly(value: unknown): CaroWeekly | null {
  const row = record(value);
  if (!row) return null;
  return {
    weekKey: text(row.week_key, 10),
    resetsAt: text(row.resets_at, 40),
    wins: int(row.wins),
    currentStreak: int(row.current_streak),
    bestStreak: int(row.best_streak),
    rank: int(row.rank),
    badge: readBadge(row.badge),
  };
}

function readLeaderboardRow(value: unknown): CaroLeaderboardRow | null {
  const row = record(value);
  if (!row) return null;
  return {
    rank: int(row.rank),
    displayName: text(row.display_name, 40),
    wins: int(row.wins),
    currentStreak: int(row.current_streak),
    bestStreak: int(row.best_streak),
    isYou: row.is_you === true,
    badge: readBadge(row.badge),
  };
}

export function readCaroLeaderboard(value: unknown): CaroLeaderboard | null {
  const row = record(value);
  if (!row || !Array.isArray(row.top)) return null;
  const me = readLeaderboardRow(row.me);
  if (!me) return null;
  return {
    weekKey: text(row.week_key, 10),
    resetsAt: text(row.resets_at, 40),
    top: row.top.map(readLeaderboardRow).filter((item): item is CaroLeaderboardRow => item != null),
    me,
  };
}

export function readCaroQuestClaim(value: unknown): CaroQuestClaim | null {
  const row = record(value);
  if (!row || row.claimed !== true || typeof row.balance_xu !== "number") return null;
  const dailyQuest = readCaroDailyQuest(row.daily_quest);
  if (!dailyQuest) return null;
  return { rewardXu: int(row.reward_xu), balanceXu: int(row.balance_xu), dailyQuest };
}

/** A weekly rank that earns a crown over Bé Da. */
export function caroWeeklyRank(value: unknown): CaroWeeklyRank | null {
  return value === 1 || value === 2 || value === 3 ? value : null;
}

function readExpressions(value: unknown): CaroMatch["expressions"] {
  const row = record(value);
  if (!row) return null;
  const winner = CARO_WINNER_EXPRESSIONS.find((item) => item === row.winner);
  const loser = CARO_LOSER_EXPRESSIONS.find((item) => item === row.loser);
  return winner && loser ? { winner, loser } : null;
}

const END_REASONS: readonly CaroEndReason[] = ["five_in_row", "draw", "timeout", "forfeit", "left", "void"];

export function readCaroMatch(value: unknown, now = Date.now()): CaroMatch | null {
  const row = record(value);
  if (!row) return null;
  const matchId = text(row.match_id);
  const board = readBoard(row.board);
  const you = stone(row.you);
  if (!matchId || !board || !you) return null;
  const players = record(row.players) ?? {};
  const status = row.status === "finished" || row.status === "void" ? row.status : "active";
  const winner = row.winner === "draw" ? "draw" : stone(row.winner);
  const remaining = typeof row.turn_remaining_ms === "number" ? Math.max(0, row.turn_remaining_ms) : 0;
  const stake = int(row.stake);
  return {
    matchId,
    mode: row.mode === "pvp" ? "pvp" : "bot",
    status,
    board,
    you,
    turn: status === "active" ? stone(row.turn) : "",
    players: { x: readPlayer(players.x, "x"), o: readPlayer(players.o, "o") },
    stake,
    pot: int(row.pot, stake * 2),
    isBossMatch: row.is_boss_match === true,
    turnSeconds: int(row.turn_seconds, CARO_TURN_SECONDS),
    deadlineAt: status === "active" && typeof row.turn_deadline === "string" ? now + remaining : null,
    moveCount: int(row.move_count),
    lastMove: point(row.last_move),
    winningCells: Array.isArray(row.winning_cells)
      ? row.winning_cells.map(point).filter((cell): cell is CaroPoint => cell != null)
      : [],
    autoMove: row.auto_move === true,
    timeoutWarning: row.timeout_warning === true,
    timeoutPlayer: stone(row.timeout_player),
    consecutiveTimeouts: int(row.consecutive_timeouts),
    winner,
    endReason: END_REASONS.find((item) => item === row.end_reason) ?? "",
    expressions: readExpressions(row.expressions),
    result: readResult(row.result),
  };
}

function readCaroPerson(value: unknown): CaroPerson | null {
  const row = record(value);
  if (!row) return null;
  const id = text(row.id, 32);
  const nickname = text(row.nickname, 40);
  if (!id && !nickname) return null;
  const persona = text(row.persona, 32);
  return {
    id,
    nickname,
    outfit: text(row.outfit),
    hair: text(row.hair),
    accessory: text(row.accessory),
    ...(row.gender === "male" ? { gender: "male" as const } : {}),
    ...(persona ? { persona } : {}),
  };
}

export function readCaroChallenge(value: unknown, now = Date.now()): CaroChallenge | null {
  const row = record(value);
  if (!row) return null;
  const challengeId = text(row.challenge_id);
  const from = readCaroPerson(row.from);
  const to = readCaroPerson(row.to);
  if (!challengeId || !from || !to) return null;
  const expiresIn = Math.max(0, int(row.expires_in_ms, CARO_CHALLENGE_TTL_MS));
  return { challengeId, stake: int(row.stake), from, to, expiresAt: now + expiresIn };
}

function readChallenges(value: unknown, now: number): CaroChallenge[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => readCaroChallenge(item, now))
    .filter((item): item is CaroChallenge => item != null);
}

export function readCaroStatus(value: unknown, now = Date.now()): CaroStatus | null {
  const row = record(value);
  if (!row) return null;
  const paid: Record<string, number> = {};
  for (const [persona, count] of Object.entries(record(row.paid_matches_today) ?? {})) {
    paid[persona] = int(count);
  }
  const stakes = Array.isArray(row.stakes)
    ? row.stakes.filter((item): item is number => typeof item === "number" && item >= 0)
    : [];
  return {
    balanceXu: int(row.balance_xu),
    dailyWinXu: int(row.daily_win_xu),
    dailyWinCap: int(row.daily_win_cap, CARO_DAILY_WIN_CAP),
    stakes: stakes.length ? stakes : [...CARO_STAKES],
    turnSeconds: int(row.turn_seconds, CARO_TURN_SECONDS),
    opponentDailyLimit: int(row.opponent_daily_limit, CARO_OPPONENT_DAILY_LIMIT),
    paidMatchesToday: paid,
    hasCaroCrown: row.has_caro_crown === true,
    bossFirstWinBonus: int(row.boss_first_win_bonus, CARO_BOSS_BONUS_XU),
    bossBonusClaimedToday: row.boss_bonus_claimed_today === true,
    dailyQuest: readCaroDailyQuest(row.daily_quest),
    weekly: readCaroWeekly(row.weekly),
    activeMatch: readCaroMatch(row.active_match, now),
    incoming: readChallenges(row.incoming_challenges, now),
    outgoing: readChallenges(row.outgoing_challenges, now),
  };
}

function readInviteNotice(value: unknown, now: number): CaroInviteNotice | null {
  const row = record(value);
  if (!row) return null;
  const code = text(row.code, 32);
  if (!code) return null;
  return {
    code,
    matchId: text(row.match_id),
    guestName: text(row.guest_name, 40),
    expiresAt: now + Math.max(0, int(row.expires_in_ms)),
  };
}

export function isCaroOp(op: unknown): op is CaroEvent["op"] {
  return (
    typeof op === "string" &&
    [CARO_CHALLENGE_OPS, CARO_MATCH_OPS, CARO_INVITE_OPS].some((ops) => (ops as readonly string[]).includes(op))
  );
}

/** A socket frame already parsed to an object. Null when it is not a caro frame we can read. */
export function readCaroEvent(row: Row, now = Date.now()): CaroEvent | null {
  const op = row.op;
  if (!isCaroOp(op)) return null;
  if ((CARO_MATCH_OPS as readonly string[]).includes(op)) {
    const match = readCaroMatch(row.match, now);
    return match ? { op: op as CaroMatchOp, match } : null;
  }
  if ((CARO_INVITE_OPS as readonly string[]).includes(op)) {
    const invite = readInviteNotice(row.invite, now);
    return invite ? { op: op as CaroInviteOp, invite } : null;
  }
  const challenge = readCaroChallenge(row.challenge, now);
  return challenge ? { op: op as CaroChallengeOp, challenge } : null;
}

export const CARO_ERROR_CODES = [
  "insufficient_xu",
  "opponent_insufficient_xu",
  "daily_win_cap",
  "opponent_daily_win_cap",
  "opponent_daily_limit",
  "already_in_match",
  "opponent_busy",
  "not_in_lobby",
  "match_not_found",
  "match_over",
  "not_your_turn",
  "turn_expired",
  "cell_taken",
  "unknown_target",
  "unknown_persona",
  "cannot_challenge_bot",
  "challenge_not_found",
  "challenge_pending",
  "challenge_cooldown",
  "challenge_rate_limited",
  "daily_quest_not_ready",
  "daily_quest_already_claimed",
  "invite_not_found",
  "invite_expired",
  "invite_canceled",
  "invite_already_used",
  "invite_own",
  "invite_guest_gone",
  "invite_not_joined",
  "rate_limited",
] as const;

export type CaroErrorCode = (typeof CARO_ERROR_CODES)[number] | "offline" | "unknown";

export type CaroProblem = {
  code: CaroErrorCode;
  requiredXu?: number;
  balanceXu?: number;
  limit?: number;
  dailyWinXu?: number;
  dailyWinCap?: number;
  matchId?: string;
  retryAfterMs?: number;
};

/** Reads an {@link ApiError}-shaped failure without importing the fetch layer. */
export function caroProblem(error: unknown): CaroProblem {
  const failure = record(error);
  if (!failure) return { code: "unknown" };
  if (failure.kind === "network" || failure.kind === "timeout") return { code: "offline" };
  const detail = record(record(failure.payload)?.error) ?? {};
  const raw = typeof failure.code === "string" ? failure.code : detail.code;
  const problem: CaroProblem = { code: CARO_ERROR_CODES.find((code) => code === raw) ?? "unknown" };
  const numbers = [
    ["requiredXu", "required_xu"],
    ["balanceXu", "balance_xu"],
    ["limit", "limit"],
    ["dailyWinXu", "daily_win_xu"],
    ["dailyWinCap", "daily_win_cap"],
    ["retryAfterMs", "retry_after_ms"],
  ] as const;
  for (const [key, wire] of numbers) {
    if (typeof detail[wire] === "number") problem[key] = detail[wire] as number;
  }
  if (typeof detail.match_id === "string" && detail.match_id) problem.matchId = detail.match_id;
  return problem;
}

export function opponentStone(match: Pick<CaroMatch, "you">): CaroStone {
  return match.you === "x" ? "o" : "x";
}

export function caroOpponent(match: CaroMatch): CaroPlayer {
  return match.players[opponentStone(match)];
}

/**
 * Whether `next` should replace `prev`. Socket frames, REST answers and polls
 * can arrive out of order; a board never goes backwards.
 */
export function newerCaroMatch(prev: CaroMatch | null, next: CaroMatch): boolean {
  if (!prev || prev.matchId !== next.matchId) return true;
  if (prev.status !== "active" && next.status === "active") return false;
  if (next.moveCount < prev.moveCount && next.status === "active") return false;
  if (prev.result && !next.result && next.status !== "active") return false;
  return true;
}

export function isWinningCell(match: CaroMatch, row: number, col: number): boolean {
  return match.winningCells.some((cell) => cell.row === row && cell.col === col);
}

export type CaroViewerOutcome = CaroOutcome;

export function viewerOutcome(match: CaroMatch): CaroViewerOutcome | null {
  if (match.status === "active") return null;
  if (match.result) return match.result.outcome;
  if (match.status === "void") return "void";
  if (match.winner === "draw") return "draw";
  if (!match.winner) return null;
  return match.winner === match.you ? "win" : "loss";
}
