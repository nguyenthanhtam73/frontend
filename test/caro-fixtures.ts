/** Wire-shaped payloads of `/api/v1/mascot/caro`, for tests and screenshots. */

type Row = Record<string, unknown>;

export function caroBoardWire(stones: Record<string, "x" | "o"> = {}): string[][] {
  return Array.from({ length: 10 }, (_, row) =>
    Array.from({ length: 10 }, (_, col) => stones[`${row},${col}`] ?? ""),
  );
}

export function caroMatchWire(patch: Row & { stones?: Record<string, "x" | "o"> } = {}): Row {
  const { stones, ...rest } = patch;
  return {
    match_id: "m1",
    mode: "bot",
    status: "active",
    size: 10,
    win_length: 5,
    board: caroBoardWire(stones),
    you: "x",
    turn: "x",
    players: {
      x: { seat: "x", kind: "human", you: true, nickname: "Bạn", consecutive_timeouts: 0 },
      o: { seat: "o", kind: "ai", you: false, nickname: "Bé Mây", persona: "be_may", consecutive_timeouts: 0 },
    },
    stake: 0,
    pot: 0,
    is_boss_match: false,
    turn_seconds: 20,
    turn_deadline: "2026-12-27T10:00:20Z",
    turn_remaining_ms: 14_000,
    move_count: Object.keys(stones ?? {}).length,
    last_move: null,
    winning_cells: [],
    auto_move: false,
    timeout_warning: false,
    timeout_player: "",
    consecutive_timeouts: 0,
    winner: "",
    end_reason: "",
    expressions: null,
    result: null,
    ...rest,
  };
}

export function caroResultWire(patch: Row = {}): Row {
  return {
    outcome: "win",
    payout_xu: 20,
    net_xu: 10,
    boss_first_win_bonus: 0,
    balance_xu: 50,
    daily_win_xu: 10,
    daily_win_cap: 60,
    capped: false,
    has_caro_crown: false,
    ...patch,
  };
}

export function caroChallengeWire(patch: Row = {}): Row {
  const person = (id: string, nickname: string) => ({
    id,
    nickname,
    outfit: "default",
    hair: "default",
    accessory: "",
  });
  return {
    challenge_id: "c1",
    stake: 10,
    from: person("abcdefghjkmn", "Lan"),
    to: person("zzzzzzzzzzzz", "Bạn"),
    expires_in_ms: 30_000,
    ...patch,
  };
}

export function caroStatusWire(patch: Row = {}): Row {
  return {
    balance_xu: 40,
    daily_win_xu: 10,
    daily_win_cap: 60,
    stakes: [0, 5, 10, 20],
    turn_seconds: 20,
    opponent_daily_limit: 3,
    paid_matches_today: {},
    has_caro_crown: false,
    crown_expires_at: null,
    boss_first_win_bonus: 5,
    boss_bonus_claimed_today: false,
    active_match: null,
    incoming_challenges: [],
    outgoing_challenges: [],
    ...patch,
  };
}

export function caroQuestWire(patch: Row = {}): Row {
  return {
    day_vn: "2026-12-27",
    target_wins: 1,
    wins_today: 0,
    reward_xu: 10,
    completed: false,
    claimed: false,
    can_claim: false,
    claimed_at: null,
    ...patch,
  };
}

export function caroRankRowWire(rank: number, displayName: string, patch: Row = {}): Row {
  return {
    rank,
    display_name: displayName,
    wins: 3,
    current_streak: 0,
    best_streak: 2,
    is_you: false,
    badge: rank >= 1 && rank <= 3 ? `top${rank}` : "",
    ...patch,
  };
}

export function caroLeaderboardWire(patch: Row = {}): Row {
  return {
    week_key: "2026-12-21",
    resets_at: "2026-12-28T00:00:00+07:00",
    top: [],
    me: caroRankRowWire(0, "Bạn", { wins: 0, best_streak: 0, is_you: true }),
    ...patch,
  };
}

export function caroInviteWire(patch: Row = {}): Row {
  return {
    code: "Ab3dEf6hIj9k",
    status: "waiting",
    inviter_name: "Lan",
    inviter_online: true,
    inviter_mascot: { outfit: "outfit_pajamas", hair: "hair_sleep_buns", accessory: "" },
    expires_at: "2099-01-01T00:00:00Z",
    match_mode: null,
    share_path: "/caro/invite/Ab3dEf6hIj9k",
    inviter: { id: "abcdefghjkmn", display_name: "Lan" },
    match_id: null,
    waiting_for_inviter: false,
    ...patch,
  };
}

/** The public view: a link without its owner's fields. */
export function caroInvitePreviewWire(patch: Row = {}): Row {
  const full = caroInviteWire(patch);
  for (const key of ["share_path", "inviter", "match_id", "waiting_for_inviter", "guest_name"]) delete full[key];
  return full;
}

export function caroGuestMatchWire(patch: Row & { stones?: Record<string, "x" | "o"> } = {}): Row {
  return {
    ...caroMatchWire({
      match_id: "g1",
      players: {
        x: { seat: "x", kind: "human", you: true, nickname: "Mai", is_guest: true, consecutive_timeouts: 0 },
        o: { seat: "o", kind: "human", you: false, nickname: "Lan", consecutive_timeouts: 0 },
      },
      mode: "pvp",
      ...patch,
    }),
    code: "Ab3dEf6hIj9k",
    invite_status: patch.status === "finished" || patch.status === "void" ? "completed" : "active",
    waiting_for_inviter: patch.status === "waiting",
    is_bot_fallback: patch.is_bot_fallback === true,
    inviter_name: "Lan",
    guest_name: "Mai",
  };
}
