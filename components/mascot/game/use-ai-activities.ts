"use client";

import { useCallback, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import {
  aiErrorCode,
  answerQuiz,
  applyFriendship,
  claimLostItem,
  completeWashTimer,
  getAiSummary,
  greetRoomVisitor,
  remainingSeconds,
  startWashTimer,
  type AiFriendship,
  type AiSummary,
  type AiWashResult,
  type AiWashSession,
} from "@/lib/mascot/game/ai-activities-api";
import { AI_PERSONA_NAMES, isAiPersona, type AiPersona } from "@/lib/mascot/game/companion";
import { syncGiftBalance } from "@/lib/mascot/game/companion-gift";
import type { LobbyFriendship } from "@/lib/mascot/game/lobby-live";

export function aiSummaryKey(userId: number | string | null | undefined) {
  return ["beda", "ai-activities", userId ?? "me"] as const;
}

export type AiNotice =
  | { kind: "gift"; name: string; message: string; coins: number }
  | { kind: "ai-friend"; name: string; points: number; level: number; leveledUp: boolean; coins: number };

export type AiWashState =
  | { phase: "idle"; problem: string | null }
  | { phase: "starting"; persona: AiPersona }
  | {
      phase: "running";
      session: AiWashSession;
      startedAt: number;
      sending: boolean;
      problem: string | null;
      /** Seconds the server says are still left after `too_early`. */
      waitUntil: number | null;
    }
  | { phase: "done"; session: AiWashSession; result: AiWashResult };

const IDLE: AiWashState = { phase: "idle", problem: null };

export type AiAction = "quiz" | "lost" | "greet";

export function useAiActivities({
  enabled,
  userId,
  notify,
}: {
  enabled: boolean;
  userId: number | string | null | undefined;
  notify: (notice: AiNotice) => void;
}) {
  const queryClient = useQueryClient();
  const key = aiSummaryKey(userId);
  const query = useQuery({
    queryKey: key,
    queryFn: getAiSummary,
    enabled,
    staleTime: 30_000,
    retry: 1,
    refetchOnWindowFocus: true,
  });
  const [busy, setBusy] = useState<AiAction | null>(null);
  const [problem, setProblem] = useState<{ action: AiAction; code: string } | null>(null);
  const [quizFriendship, setQuizFriendship] = useState<AiFriendship | null>(null);
  const [wash, setWash] = useState<AiWashState>(IDLE);
  const washRef = useRef(wash);
  washRef.current = wash;
  const busyRef = useRef<AiAction | null>(null);
  const notifyRef = useRef(notify);
  notifyRef.current = notify;

  const patch = useCallback(
    (change: (summary: AiSummary) => AiSummary) => {
      queryClient.setQueryData<AiSummary>(aiSummaryKey(userId), (prev) => (prev ? change(prev) : prev));
    },
    [queryClient, userId],
  );
  const refresh = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: aiSummaryKey(userId) });
  }, [queryClient, userId]);

  /** Balance and friendship from any mutation. `coins` never adds to the server's balance. */
  const settle = useCallback(
    (coinBalance: number | null, friendship: AiFriendship | null) => {
      syncGiftBalance(queryClient, coinBalance);
      patch((summary) => ({
        ...summary,
        coinBalance: coinBalance ?? summary.coinBalance,
        companions: friendship ? applyFriendship(summary.companions, friendship) : summary.companions,
      }));
    },
    [patch, queryClient],
  );

  const announceLevel = useCallback((friendship: AiFriendship | null) => {
    if (!friendship?.leveledUp) return;
    notifyRef.current({
      kind: "ai-friend",
      name: friendship.name,
      points: friendship.pointsAdded,
      level: friendship.newLevel ?? friendship.level,
      leveledUp: true,
      coins: friendship.milestoneCoinsAwarded,
    });
  }, []);

  async function run<T>(action: AiAction, call: () => Promise<T>): Promise<T | null> {
    if (busyRef.current) return null;
    busyRef.current = action;
    setBusy(action);
    setProblem(null);
    try {
      return await call();
    } catch (err) {
      const code = aiErrorCode(err);
      setProblem({ action, code: code || "generic" });
      if (code === "already_answered") refresh();
      return null;
    } finally {
      busyRef.current = null;
      setBusy(null);
    }
  }

  async function answer(index: number) {
    const result = await run("quiz", () => answerQuiz(index));
    if (!result) return;
    patch((summary) =>
      summary.quiz
        ? {
            ...summary,
            quiz: {
              ...summary.quiz,
              answered: true,
              selectedIndex: result.selectedIndex,
              correct: result.correct,
              correctIndex: result.correctIndex,
              explanation: result.explanation,
              coinsAwarded: result.coinsAwarded,
            },
          }
        : summary,
    );
    setQuizFriendship(result.friendship);
    settle(result.coinBalance, result.friendship);
  }

  async function claimLost() {
    const result = await run("lost", claimLostItem);
    if (!result) return null;
    patch((summary) =>
      summary.lostItem ? { ...summary, lostItem: { ...summary.lostItem, claimed: true } } : summary,
    );
    settle(result.coinBalance, result.friendship);
    if (!result.alreadyClaimed) {
      notifyRef.current({
        kind: "gift",
        name: result.ownerName,
        message: result.replyMessage,
        coins: result.coinsAwarded,
      });
    }
    return result;
  }

  async function greet() {
    const result = await run("greet", greetRoomVisitor);
    if (!result) return null;
    patch((summary) =>
      summary.roomVisitor
        ? {
            ...summary,
            roomVisitor: {
              ...summary.roomVisitor,
              greetedToday: true,
              replyMessage: result.replyMessage,
            },
          }
        : summary,
    );
    settle(result.coinBalance, result.friendship);
    const friendship = result.friendship;
    if (friendship && !result.alreadyGreeted) {
      // `coins_awarded` already holds any milestone xu, so it is shown once.
      notifyRef.current({
        kind: "ai-friend",
        name: friendship.name,
        points: friendship.pointsAdded,
        level: friendship.newLevel ?? friendship.level,
        leveledUp: friendship.leveledUp,
        coins: result.coinsAwarded,
      });
    }
    return result;
  }

  const startWash = useCallback(async (persona: AiPersona) => {
    const current = washRef.current;
    if (current.phase === "starting") return;
    const next: AiWashState = { phase: "starting", persona };
    washRef.current = next;
    setWash(next);
    try {
      const session = await startWashTimer(persona);
      setWash({ phase: "running", session, startedAt: Date.now(), sending: false, problem: null, waitUntil: null });
    } catch (err) {
      setWash({ phase: "idle", problem: aiErrorCode(err) || "generic" });
    }
  }, []);

  const completeWash = useCallback(async () => {
    const current = washRef.current;
    if (current.phase !== "running" || current.sending) return;
    const sending: AiWashState = { ...current, sending: true, problem: null };
    washRef.current = sending;
    setWash(sending);
    // «Dừng lại» while the request is out must not be undone by its answer.
    const stillOpen = () => {
      const now = washRef.current;
      return now.phase === "running" && now.session.sessionId === current.session.sessionId;
    };
    try {
      const result = await completeWashTimer(current.session.sessionId);
      if (stillOpen()) setWash({ phase: "done", session: current.session, result });
      patch((summary) => ({ ...summary, wash: { ...summary.wash, dailyRewardClaimed: true } }));
      settle(result.coinBalance, result.friendship);
      announceLevel(result.friendship);
    } catch (err) {
      const code = aiErrorCode(err) || "generic";
      if (code === "session_already_completed") refresh();
      if (!stillOpen()) return;
      if (code === "session_expired" || code === "session_not_found") {
        setWash({ phase: "idle", problem: code });
        return;
      }
      if (code === "session_already_completed") {
        setWash({ phase: "idle", problem: code });
        return;
      }
      const wait = code === "too_early" ? remainingSeconds(err) : null;
      setWash({
        ...current,
        sending: false,
        problem: code,
        waitUntil: wait == null ? null : Date.now() + wait * 1000,
      });
    }
  }, [announceLevel, patch, refresh, settle]);

  const resetWash = useCallback(() => {
    washRef.current = IDLE;
    setWash(IDLE);
  }, []);

  /** `ai_friendship` from the lobby socket. */
  const onFriendshipFrame = useCallback(
    (frame: LobbyFriendship) => {
      if (frame.milestoneCoinsAwarded > 0) syncGiftBalance(queryClient, frame.balance);
      if (isAiPersona(frame.persona)) {
        const persona = frame.persona;
        patch((summary) => {
          const have = summary.companions[persona];
          if (!have) return summary;
          const next = have.milestones.find((step) => step.level === frame.level + 1);
          return {
            ...summary,
            coinBalance:
              frame.milestoneCoinsAwarded > 0 ? frame.balance ?? summary.coinBalance : summary.coinBalance,
            companions: applyFriendship(summary.companions, {
              persona,
              name: have.name,
              level: frame.level,
              points: frame.points,
              pointsAdded: frame.pointsAdded,
              nextLevelPoints: next?.points ?? (frame.level > have.level ? null : have.nextLevelPoints),
              dailyPoints: Math.min(have.dailyPointsCap, have.dailyPoints + frame.pointsAdded),
              dailyPointsCap: have.dailyPointsCap,
              leveledUp: frame.leveledUp,
              newLevel: frame.leveledUp ? frame.level : null,
              milestoneCoinsAwarded: frame.milestoneCoinsAwarded,
            }),
          };
        });
        refresh();
      }
      if (frame.pointsAdded <= 0 && !frame.leveledUp) return;
      notifyRef.current({
        kind: "ai-friend",
        name: frame.name || (isAiPersona(frame.persona) ? AI_PERSONA_NAMES[frame.persona] : ""),
        points: frame.pointsAdded,
        level: frame.level,
        leveledUp: frame.leveledUp,
        coins: frame.milestoneCoinsAwarded,
      });
    },
    [patch, queryClient, refresh],
  );

  return {
    key,
    summary: query.data ?? null,
    loading: enabled && query.isPending,
    failed: query.isError && !query.data,
    reload: () => void query.refetch(),
    busy,
    problem,
    quizFriendship,
    answer,
    claimLost,
    greet,
    wash,
    startWash,
    completeWash,
    resetWash,
    onFriendshipFrame,
  };
}

export type AiActivities = ReturnType<typeof useAiActivities>;
