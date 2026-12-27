"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";

import {
  CARO_STAKES,
  canShowCaroLeaderboard,
  caroOpponent,
  caroProblem,
  newerCaroMatch,
  type CaroChallenge,
  type CaroEvent,
  type CaroMatch,
  type CaroPerson,
  type CaroPoint,
  type CaroProblem,
  type CaroStatus,
} from "@/lib/mascot/game/caro";
import {
  acceptCaroChallenge,
  cancelCaroChallenge,
  claimCaroDailyQuest,
  createCaroChallenge,
  createCaroMatch,
  declineCaroChallenge,
  forfeitCaro,
  getCaroMatch,
  getCaroStatus,
  moveCaro,
} from "@/lib/mascot/game/caro-api";
import { setCaroHold } from "@/lib/mascot/game/caro-hold";
import {
  AI_PERSONA_GENDERS,
  AI_PERSONA_NAMES,
  AI_PERSONA_PORTRAITS,
  isAiPersona,
  type AiPersona,
  type CompanionGender,
} from "@/lib/mascot/game/companion";
import { syncGiftBalance } from "@/lib/mascot/game/companion-gift";
import { useCaroInvite } from "@/components/mascot/game/use-caro-invite";
import { lobbyLook } from "@/lib/mascot/game/lobby-live";
import { DEFAULT_GAME_LOOK, type GameLook } from "@/lib/mascot/game/look";

export type CaroAppearance = { gender: CompanionGender; look: GameLook };

export type CaroOpponentCard = CaroAppearance &
  ({ kind: "bot"; persona: AiPersona; name: string } | { kind: "player"; id: string; name: string });

export type CaroNotice =
  | { kind: "declined" | "expired" | "cancelled" | "left" | "inviteCanceled"; name: string }
  | { kind: "reward"; xu: number }
  | { kind: "problem"; problem: CaroProblem };

export type CaroState = {
  status: CaroStatus | null;
  sheet: { opponent: CaroOpponentCard; stake: number } | null;
  match: CaroMatch | null;
  minimized: boolean;
  outgoing: CaroChallenge | null;
  incoming: CaroChallenge[];
  /** Shown inside the challenge sheet. */
  problem: CaroProblem | null;
  notice: CaroNotice | null;
  pending: "challenge" | "accept" | "forfeit" | null;
  pendingCell: CaroPoint | null;
  claimingQuest: boolean;
  leaderboardOpen: boolean;
};

const EMPTY: CaroState = {
  status: null,
  sheet: null,
  match: null,
  minimized: false,
  outgoing: null,
  incoming: [],
  problem: null,
  notice: null,
  pending: null,
  pendingCell: null,
  claimingQuest: false,
  leaderboardOpen: false,
};

const NOTICE_MS = 4500;
/** A refusal carries a button, so it stays longer. */
const PROBLEM_NOTICE_MS = 9000;
/** Grace after a challenge's own TTL before the client drops it. */
const EXPIRY_SLACK_MS = 600;
const RESULT_POLLS = 20;

/** `/status` can land after a match result; keep the fields the result just moved. */
function reconcileCaroStatus(
  prev: CaroState,
  server: CaroStatus,
  claimed: CaroStatus | null,
  pinned: CaroStatus | null,
): CaroStatus {
  let next = claimed ? { ...server, balanceXu: claimed.balanceXu, dailyQuest: claimed.dailyQuest } : server;
  const local = pinned ?? prev.status;
  const result = prev.match?.result;
  if (!local || !result) return next;

  next = {
    ...next,
    hasCaroCrown: local.hasCaroCrown || next.hasCaroCrown,
    bossBonusClaimedToday: local.bossBonusClaimedToday || next.bossBonusClaimedToday,
  };
  if (result.dailyQuestReady && local.dailyQuest?.canClaim && !next.dailyQuest?.canClaim) {
    next = { ...next, dailyQuest: local.dailyQuest };
  }
  return next;
}

export function botCard(persona: AiPersona, appearance?: Partial<CaroAppearance>, name?: string): CaroOpponentCard {
  return {
    kind: "bot",
    persona,
    name: name || AI_PERSONA_NAMES[persona],
    gender: appearance?.gender ?? AI_PERSONA_GENDERS[persona],
    look: appearance?.look ?? AI_PERSONA_PORTRAITS[persona],
  };
}

/** A lobby actor or room guest, as far as a challenge needs it. */
export type CaroTarget = {
  id: string;
  nickname: string;
  isBot?: true;
  persona?: string;
  gender?: "male";
  look: GameLook;
};

export function targetCard(target: CaroTarget): CaroOpponentCard | null {
  if (target.isBot) {
    if (!isAiPersona(target.persona)) return null;
    const gender = target.gender ?? AI_PERSONA_GENDERS[target.persona];
    return botCard(target.persona, { gender, look: target.look }, target.nickname);
  }
  const gender = target.gender ?? "female";
  return { kind: "player", id: target.id, name: target.nickname, gender, look: target.look };
}

export function personAppearance(person: CaroPerson): CaroAppearance {
  return {
    gender: person.gender === "male" ? "male" : "female",
    look: lobbyLook(person.outfit, person.hair, person.accessory),
  };
}

/**
 * The one owner of a player's caro state. The server is the referee: every
 * board comes from a REST answer or a socket frame, and `/status` restores it
 * after a remount or a reconnect.
 */
export function useCaro(options: {
  enabled: boolean;
  /** The lobby or room socket is connected. */
  live: boolean;
  /** Draws an opponent we only know by lobby id, such as after a restore. */
  findAppearance?: (lobbyId: string) => CaroAppearance | null;
  /** is_admin from GET /me. */
  isAdmin?: boolean;
}) {
  const { enabled, live, findAppearance } = options;
  const canShowLeaderboard = canShowCaroLeaderboard(options.isAdmin === true);
  const queryClient = useQueryClient();
  const [state, setState] = useState<CaroState>(EMPTY);
  const stateRef = useRef<CaroState>(EMPTY);
  const enabledRef = useRef(enabled);
  enabledRef.current = enabled;
  const statusFailedRef = useRef(false);
  const liveRef = useRef(live);
  liveRef.current = live;
  const findRef = useRef(findAppearance);
  findRef.current = findAppearance;
  const mountedRef = useRef(true);
  const refreshSeq = useRef(0);
  /** Bumped by every socket frame and action, so a slow `/status` cannot undo them. */
  const changeSeq = useRef(0);
  /** Bumped around a quest claim, so a `/status` sent before it cannot bring the old xu back. */
  const questSeq = useRef(0);
  /** Bumped when a match result moves wallet or crown fields on `/status`. */
  const statusSeq = useRef(0);
  const claimRef = useRef(false);
  const dismissedRef = useRef(new Set<string>());
  const settledRef = useRef(new Set<string>());
  const looksRef = useRef(new Map<string, CaroAppearance>());
  const busyRef = useRef(false);
  const [pollTick, setPollTick] = useState(0);
  const resultPolls = useRef(0);

  const syncHold = useCallback((next: CaroState) => {
    setCaroHold(
      enabledRef.current &&
        ((next.status == null && !statusFailedRef.current) ||
          next.match?.status === "active" ||
          next.outgoing != null ||
          next.pending === "accept" ||
          next.pending === "challenge"),
    );
  }, []);

  const commit = useCallback(
    (update: (prev: CaroState) => CaroState) => {
      const next = update(stateRef.current);
      stateRef.current = next;
      syncHold(next);
      if (mountedRef.current) setState(next);
    },
    [syncHold],
  );

  const note = useCallback(
    (notice: CaroNotice) => commit((prev) => ({ ...prev, notice })),
    [commit],
  );

  const applyMatch = useCallback(
    (next: CaroMatch, opened = false) => {
      const prev = stateRef.current.match;
      if (next.result && !settledRef.current.has(next.matchId)) {
        settledRef.current.add(next.matchId);
        const result = next.result;
        statusSeq.current += 1;
        syncGiftBalance(queryClient, result.balanceXu);
        commit((current) =>
          current.status
            ? {
                ...current,
                status: {
                  ...current.status,
                  balanceXu: result.balanceXu,
                  dailyWinXu: result.dailyWinXu,
                  hasCaroCrown: result.hasCaroCrown,
                  bossBonusClaimedToday: current.status.bossBonusClaimedToday || result.bossFirstWinBonus > 0,
                  dailyQuest:
                    result.dailyQuestReady && current.status.dailyQuest
                      ? {
                          ...current.status.dailyQuest,
                          winsToday: Math.max(1, current.status.dailyQuest.winsToday),
                          completed: true,
                          claimed: false,
                          canClaim: true,
                          claimedAt: null,
                        }
                      : current.status.dailyQuest,
                },
              }
            : current,
        );
      }
      if (dismissedRef.current.has(next.matchId)) return;
      if (prev && prev.matchId !== next.matchId && prev.status === "active" && next.status !== "active") return;
      if (!newerCaroMatch(prev, next)) return;
      const fresh = !prev || prev.matchId !== next.matchId;
      if (fresh) {
        resultPolls.current = 0;
        // Stakes leave the wallet when the match opens.
        if (next.stake > 0 && next.status === "active") syncGiftBalance(queryClient, null);
      }
      commit((current) => ({
        ...current,
        match: next,
        minimized: opened || fresh ? false : current.minimized,
        pendingCell: null,
        ...(fresh && next.status === "active"
          ? { sheet: null, outgoing: null, incoming: [], problem: null, notice: null }
          : {}),
      }));
    },
    [commit, queryClient],
  );

  const openMatch = useCallback(
    (next: CaroMatch) => {
      changeSeq.current += 1;
      commit((prev) => ({ ...prev, sheet: null, problem: null, notice: null }));
      applyMatch(next, true);
    },
    [applyMatch, commit],
  );
  const noteProblem = useCallback((problem: CaroProblem) => note({ kind: "problem", problem }), [note]);
  const invite = useCaroInvite({ enabled, live, onMatch: openMatch, onProblem: noteProblem });
  const { share: shareLink, cancel: cancelLink, receive: receiveInvite } = invite;

  /** «Mời bạn đánh 1 ván», from the challenge sheet or after a guest match. */
  const inviteFriend = useCallback(async () => {
    try {
      if (await shareLink()) commit((prev) => ({ ...prev, sheet: null, problem: null }));
    } catch (error) {
      const problem = caroProblem(error);
      commit((prev) => (prev.sheet ? { ...prev, problem } : { ...prev, notice: { kind: "problem", problem } }));
    }
  }, [commit, shareLink]);

  const cancelInvite = useCallback(async () => {
    if (await cancelLink()) note({ kind: "inviteCanceled", name: "" });
  }, [cancelLink, note]);

  const refetchMatch = useCallback(
    async (matchId: string, opened = false) => {
      try {
        applyMatch(await getCaroMatch(matchId), opened);
      } catch (error) {
        if (caroProblem(error).code === "match_not_found") {
          commit((prev) => (prev.match?.matchId === matchId ? { ...prev, match: null } : prev));
        }
      }
    },
    [applyMatch, commit],
  );

  const refresh = useCallback(async () => {
    if (!enabledRef.current) return;
    const seq = ++refreshSeq.current;
    const changes = changeSeq.current;
    const quests = questSeq.current;
    const statusEpoch = statusSeq.current;
    let status: CaroStatus;
    try {
      status = await getCaroStatus();
    } catch (error) {
      if (seq !== refreshSeq.current) return;
      // Offline keeps the guard up; a refusal (feature off) means there is no match to protect.
      statusFailedRef.current = caroProblem(error).code !== "offline";
      syncHold(stateRef.current);
      return;
    }
    if (seq !== refreshSeq.current) return;
    statusFailedRef.current = false;
    const untouched = changes === changeSeq.current;
    for (const challenge of status.incoming) looksRef.current.set(challenge.from.id, personAppearance(challenge.from));
    const claimed = quests !== questSeq.current ? stateRef.current.status : null;
    const pinned = statusEpoch !== statusSeq.current ? stateRef.current.status : null;
    commit((prev) => ({
      ...prev,
      status: reconcileCaroStatus(prev, status, claimed, pinned),
      ...(untouched ? { incoming: status.incoming, outgoing: status.outgoing[0] ?? null } : {}),
    }));
    if (status.activeMatch) {
      applyMatch(status.activeMatch);
      return;
    }
    const held = stateRef.current.match;
    if (held?.status === "active") void refetchMatch(held.matchId);
  }, [applyMatch, commit, refetchMatch, syncHold]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      // The hold stays as it was: the lobby socket closes after this cleanup.
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!enabled) {
      refreshSeq.current += 1;
      commit(() => EMPTY);
      return;
    }
    syncHold(stateRef.current);
    void refresh();
  }, [enabled, commit, refresh, syncHold]);

  // A finished match moves the daily quest, the streak, and the weekly rank.
  const settledMatchId = state.match?.result ? state.match.matchId : null;
  useEffect(() => {
    if (settledMatchId) void refresh();
  }, [settledMatchId, refresh]);

  const wasLive = useRef(false);
  useEffect(() => {
    if (live && !wasLive.current) void refresh();
    wasLive.current = live;
  }, [live, refresh]);

  useEffect(() => {
    if (!enabled || typeof document === "undefined") return;
    const onVisible = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [enabled, refresh]);

  // Frames can be missed (preview hosts have no socket), so a live board is also polled.
  const match = state.match;
  useEffect(() => {
    if (!enabled || !match) return;
    const waiting = match.status !== "active" && !match.result;
    if (match.status !== "active" && !waiting) return;
    if (waiting && resultPolls.current >= RESULT_POLLS) return;
    let wait = 1500;
    if (!waiting) {
      if (match.turn !== match.you) wait = liveRef.current ? 4000 : 1500;
      else {
        const left = match.deadlineAt == null ? 0 : match.deadlineAt - Date.now();
        wait = Math.max(1500, Math.min(left + 800, liveRef.current ? 8000 : 3000));
      }
    }
    const timer = setTimeout(() => {
      if (waiting) resultPolls.current += 1;
      void refetchMatch(match.matchId).finally(() => {
        if (mountedRef.current) setPollTick((tick) => tick + 1);
      });
    }, wait);
    return () => clearTimeout(timer);
  }, [enabled, match, pollTick, refetchMatch]);

  const outgoing = state.outgoing;
  const incoming = state.incoming;
  useEffect(() => {
    const times = [...incoming.map((item) => item.expiresAt), ...(outgoing ? [outgoing.expiresAt] : [])];
    if (times.length === 0) return;
    const timer = setTimeout(
      () => {
        const now = Date.now() - EXPIRY_SLACK_MS;
        commit((prev) => {
          const gone = prev.outgoing && prev.outgoing.expiresAt <= now ? prev.outgoing : null;
          return {
            ...prev,
            incoming: prev.incoming.filter((item) => item.expiresAt > now),
            ...(gone ? { outgoing: null, notice: { kind: "expired", name: gone.to.nickname } } : {}),
          };
        });
      },
      Math.max(0, Math.min(...times) + EXPIRY_SLACK_MS - Date.now()) + 20,
    );
    return () => clearTimeout(timer);
  }, [incoming, outgoing, commit]);

  const notice = state.notice;
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(
      () => commit((prev) => (prev.notice === notice ? { ...prev, notice: null } : prev)),
      notice.kind === "problem" ? PROBLEM_NOTICE_MS : NOTICE_MS,
    );
    return () => clearTimeout(timer);
  }, [notice, commit]);

  const onEvent = useCallback(
    (event: CaroEvent) => {
      if (!enabledRef.current) return;
      changeSeq.current += 1;
      if ("match" in event) {
        applyMatch(event.match, event.op === "caro_match_start");
        return;
      }
      if ("invite" in event) {
        receiveInvite(event);
        return;
      }
      const { challenge } = event;
      if (event.op === "caro_challenge") {
        looksRef.current.set(challenge.from.id, personAppearance(challenge.from));
        commit((prev) => ({
          ...prev,
          incoming: [...prev.incoming.filter((item) => item.challengeId !== challenge.challengeId), challenge],
        }));
        return;
      }
      commit((prev) => {
        const mine = prev.outgoing?.challengeId === challenge.challengeId;
        const kind =
          event.op === "caro_challenge_declined"
            ? "declined"
            : event.op === "caro_challenge_expired"
              ? "expired"
              : "cancelled";
        return {
          ...prev,
          incoming: prev.incoming.filter((item) => item.challengeId !== challenge.challengeId),
          ...(mine ? { outgoing: null, notice: { kind, name: challenge.to.nickname } } : {}),
        };
      });
    },
    [applyMatch, commit, receiveInvite],
  );

  const open = useCallback(
    (opponent: CaroOpponentCard, stake?: number) => {
      const key = opponent.kind === "bot" ? opponent.persona : opponent.id;
      looksRef.current.set(key, { gender: opponent.gender, look: opponent.look });
      commit((prev) => ({
        ...prev,
        sheet: { opponent, stake: stake ?? (prev.status?.stakes ?? CARO_STAKES)[0] ?? 0 },
        problem: null,
      }));
      void refresh();
    },
    [commit, refresh],
  );

  const closeSheet = useCallback(() => commit((prev) => ({ ...prev, sheet: null, problem: null })), [commit]);

  const setStake = useCallback(
    (stake: number) =>
      commit((prev) => (prev.sheet ? { ...prev, sheet: { ...prev.sheet, stake }, problem: null } : prev)),
    [commit],
  );

  const submit = useCallback(async () => {
    const sheet = stateRef.current.sheet;
    if (!sheet || busyRef.current) return;
    busyRef.current = true;
    changeSeq.current += 1;
    commit((prev) => ({ ...prev, pending: "challenge", problem: null }));
    try {
      if (sheet.opponent.kind === "bot") {
        const next = await createCaroMatch(sheet.opponent.persona, sheet.stake);
        commit((prev) => ({ ...prev, pending: null, sheet: null }));
        applyMatch(next, true);
      } else {
        const challenge = await createCaroChallenge(sheet.opponent.id, sheet.stake);
        changeSeq.current += 1;
        commit((prev) => ({
          ...prev,
          pending: null,
          sheet: null,
          // The acceptance can beat this answer, and then the match is already up.
          outgoing: prev.match?.status === "active" ? prev.outgoing : challenge,
        }));
      }
    } catch (error) {
      const problem = caroProblem(error);
      commit((prev) => ({ ...prev, pending: null, problem }));
      // A refresh would open the unfinished board over the «resume» offer.
      if (problem.code !== "already_in_match") void refresh();
    } finally {
      busyRef.current = false;
    }
  }, [applyMatch, commit, refresh]);

  const accept = useCallback(
    async (challenge: CaroChallenge) => {
      if (busyRef.current) return;
      busyRef.current = true;
      changeSeq.current += 1;
      commit((prev) => ({ ...prev, pending: "accept", notice: null }));
      try {
        const next = await acceptCaroChallenge(challenge.challengeId);
        commit((prev) => ({
          ...prev,
          pending: null,
          incoming: prev.incoming.filter((item) => item.challengeId !== challenge.challengeId),
        }));
        applyMatch(next, true);
      } catch (error) {
        const problem = caroProblem(error);
        commit((prev) => ({
          ...prev,
          pending: null,
          incoming: prev.incoming.filter((item) => item.challengeId !== challenge.challengeId),
          notice: { kind: "problem", problem },
        }));
        void refresh();
      } finally {
        busyRef.current = false;
      }
    },
    [applyMatch, commit, refresh],
  );

  const decline = useCallback(
    async (challenge: CaroChallenge) => {
      changeSeq.current += 1;
      commit((prev) => ({
        ...prev,
        incoming: prev.incoming.filter((item) => item.challengeId !== challenge.challengeId),
      }));
      await declineCaroChallenge(challenge.challengeId).catch(() => undefined);
    },
    [commit],
  );

  const cancel = useCallback(async () => {
    const current = stateRef.current.outgoing;
    if (!current) return;
    changeSeq.current += 1;
    commit((prev) => ({ ...prev, outgoing: null }));
    await cancelCaroChallenge(current.challengeId).catch(() => void refresh());
  }, [commit, refresh]);

  const move = useCallback(
    async (row: number, col: number) => {
      const current = stateRef.current.match;
      if (!current || current.status !== "active" || current.turn !== current.you) return;
      if (current.board[row]?.[col] !== "" || busyRef.current) return;
      busyRef.current = true;
      changeSeq.current += 1;
      commit((prev) => ({ ...prev, pendingCell: { row, col } }));
      try {
        applyMatch(await moveCaro(current.matchId, row, col));
        commit((prev) => ({ ...prev, pendingCell: null }));
      } catch (error) {
        commit((prev) => ({ ...prev, pendingCell: null, notice: { kind: "problem", problem: caroProblem(error) } }));
        await refetchMatch(current.matchId);
      } finally {
        busyRef.current = false;
      }
    },
    [applyMatch, commit, refetchMatch],
  );

  const forfeit = useCallback(async () => {
    const current = stateRef.current.match;
    if (!current || current.status !== "active") return;
    changeSeq.current += 1;
    commit((prev) => ({ ...prev, pending: "forfeit" }));
    try {
      applyMatch(await forfeitCaro(current.matchId));
    } catch (error) {
      note({ kind: "problem", problem: caroProblem(error) });
      await refetchMatch(current.matchId);
    } finally {
      commit((prev) => ({ ...prev, pending: null }));
    }
  }, [applyMatch, commit, note, refetchMatch]);

  const dismiss = useCallback(() => {
    const current = stateRef.current.match;
    if (!current || current.status === "active") return;
    dismissedRef.current.add(current.matchId);
    commit((prev) => ({ ...prev, match: null }));
  }, [commit]);

  const minimize = useCallback((value: boolean) => commit((prev) => ({ ...prev, minimized: value })), [commit]);

  const claimQuest = useCallback(async () => {
    if (claimRef.current) return;
    claimRef.current = true;
    questSeq.current += 1;
    commit((prev) => ({ ...prev, claimingQuest: true }));
    try {
      const claim = await claimCaroDailyQuest();
      questSeq.current += 1;
      syncGiftBalance(queryClient, claim.balanceXu);
      commit((prev) => ({
        ...prev,
        claimingQuest: false,
        status: prev.status && { ...prev.status, balanceXu: claim.balanceXu, dailyQuest: claim.dailyQuest },
        notice: { kind: "reward", xu: claim.rewardXu },
      }));
    } catch (error) {
      const problem = caroProblem(error);
      commit((prev) => {
        const quest = prev.status?.dailyQuest;
        return {
          ...prev,
          claimingQuest: false,
          notice: { kind: "problem", problem },
          status:
            problem.code === "daily_quest_already_claimed" && prev.status && quest
              ? { ...prev.status, dailyQuest: { ...quest, completed: true, claimed: true, canClaim: false } }
              : prev.status,
        };
      });
      void refresh();
    } finally {
      claimRef.current = false;
    }
  }, [commit, queryClient, refresh]);

  const showLeaderboard = useCallback(
    (leaderboardOpen: boolean) => {
      if (leaderboardOpen && !canShowLeaderboard) return;
      commit((prev) => ({ ...prev, leaderboardOpen }));
      if (leaderboardOpen) void refresh();
    },
    [canShowLeaderboard, commit, refresh],
  );

  /** A 0 xu challenge back, for when you cannot cover the stake you were sent. */
  const counterCasual = useCallback(
    async (challenge: CaroChallenge) => {
      if (busyRef.current) return;
      busyRef.current = true;
      changeSeq.current += 1;
      commit((prev) => ({
        ...prev,
        pending: "challenge",
        notice: null,
        incoming: prev.incoming.filter((item) => item.challengeId !== challenge.challengeId),
      }));
      try {
        await declineCaroChallenge(challenge.challengeId).catch(() => undefined);
        const sent = await createCaroChallenge(challenge.from.id, 0);
        changeSeq.current += 1;
        commit((prev) => ({
          ...prev,
          pending: null,
          outgoing: prev.match?.status === "active" ? prev.outgoing : sent,
        }));
      } catch (error) {
        commit((prev) => ({ ...prev, pending: null, notice: { kind: "problem", problem: caroProblem(error) } }));
        void refresh();
      } finally {
        busyRef.current = false;
      }
    },
    [commit, refresh],
  );

  /** `already_in_match` names the unfinished board. Bring it back. */
  const resume = useCallback(
    async (matchId: string) => {
      dismissedRef.current.delete(matchId);
      commit((prev) => ({ ...prev, sheet: null, problem: null, notice: null, minimized: false }));
      await refetchMatch(matchId, true);
    },
    [commit, refetchMatch],
  );

  const appearance = useCallback((player: { persona?: string; id?: string }): CaroAppearance => {
    const key = player.persona || player.id || "";
    const known = looksRef.current.get(key) ?? (player.id ? findRef.current?.(player.id) : null);
    if (known) return known;
    if (isAiPersona(player.persona)) {
      return { gender: AI_PERSONA_GENDERS[player.persona], look: AI_PERSONA_PORTRAITS[player.persona] };
    }
    return { gender: "female", look: DEFAULT_GAME_LOOK };
  }, []);

  const rematch = useCallback(() => {
    const current = stateRef.current.match;
    if (!current || current.status === "active") return;
    const opponent = caroOpponent(current);
    const look = appearance(opponent);
    if (isAiPersona(opponent.persona)) {
      dismiss();
      open(botCard(opponent.persona, look, opponent.nickname), current.stake);
      return;
    }
    if (opponent.isGuest) {
      dismiss();
      void inviteFriend();
      return;
    }
    if (!opponent.id) {
      note({ kind: "left", name: opponent.nickname });
      return;
    }
    dismiss();
    open({ kind: "player", id: opponent.id, name: opponent.nickname, ...look }, current.stake);
  }, [appearance, dismiss, inviteFriend, note, open]);

  return {
    ...state,
    enabled,
    canShowLeaderboard,
    leaderboardOpen: state.leaderboardOpen && canShowLeaderboard,
    /**
     * Keep the socket off the lobby tab too: a live board and an answer to our
     * challenge arrive on it, and leaving the hall cancels a waiting challenge,
     * in either direction, and rules out a PvP rematch.
     */
    keepSocket:
      state.match?.status === "active" ||
      state.match?.mode === "pvp" ||
      state.outgoing != null ||
      state.incoming.length > 0 ||
      state.sheet?.opponent.kind === "player" ||
      invite.keepSocket,
    invite,
    inviteFriend,
    cancelInvite,
    refresh,
    onEvent,
    open,
    closeSheet,
    setStake,
    submit,
    accept,
    decline,
    cancel,
    move,
    forfeit,
    dismiss,
    minimize,
    resume,
    rematch,
    appearance,
    claimQuest,
    showLeaderboard,
    counterCasual,
  };
}

export type CaroController = ReturnType<typeof useCaro>;
