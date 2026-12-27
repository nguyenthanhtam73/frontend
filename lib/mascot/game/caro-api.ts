/** REST half of Cờ Caro Bé Da: `/api/v1/mascot/caro`. */

import { apiDelete, apiGet, apiPost } from "@/lib/api-client";
import {
  CARO_LEADERBOARD_LIMIT,
  readCaroChallenge,
  readCaroLeaderboard,
  readCaroMatch,
  readCaroQuestClaim,
  readCaroStatus,
  type CaroChallenge,
  type CaroLeaderboard,
  type CaroMatch,
  type CaroQuestClaim,
  type CaroStatus,
} from "@/lib/mascot/game/caro";

const CARO = "/api/v1/mascot/caro";
const call = { toastOnError: false, credentials: "include" as const };
const id = (value: string) => encodeURIComponent(value);

function match(data: unknown): CaroMatch {
  const next = readCaroMatch(data);
  if (!next) throw new Error("bad caro match");
  return next;
}

export async function getCaroStatus(): Promise<CaroStatus> {
  const status = readCaroStatus(await apiGet(`${CARO}/status`, call));
  if (!status) throw new Error("bad caro status");
  return status;
}

export async function createCaroMatch(persona: string, stake: number): Promise<CaroMatch> {
  return match(await apiPost(`${CARO}/matches`, { persona, stake }, call));
}

export async function getCaroMatch(matchId: string): Promise<CaroMatch> {
  return match(await apiGet(`${CARO}/matches/${id(matchId)}`, call));
}

export async function moveCaro(matchId: string, row: number, col: number): Promise<CaroMatch> {
  return match(await apiPost(`${CARO}/matches/${id(matchId)}/moves`, { row, col }, call));
}

export async function forfeitCaro(matchId: string): Promise<CaroMatch> {
  return match(await apiPost(`${CARO}/matches/${id(matchId)}/forfeit`, {}, call));
}

export async function createCaroChallenge(target: string, stake: number): Promise<CaroChallenge> {
  const challenge = readCaroChallenge(await apiPost(`${CARO}/challenges`, { target, stake }, call));
  if (!challenge) throw new Error("bad caro challenge");
  return challenge;
}

export async function acceptCaroChallenge(challengeId: string): Promise<CaroMatch> {
  return match(await apiPost(`${CARO}/challenges/${id(challengeId)}/accept`, {}, call));
}

export async function declineCaroChallenge(challengeId: string): Promise<void> {
  await apiPost(`${CARO}/challenges/${id(challengeId)}/decline`, {}, call);
}

export async function cancelCaroChallenge(challengeId: string): Promise<void> {
  await apiDelete(`${CARO}/challenges/${id(challengeId)}`, call);
}

export async function claimCaroDailyQuest(): Promise<CaroQuestClaim> {
  const claim = readCaroQuestClaim(await apiPost(`${CARO}/daily-quest/claim`, undefined, call));
  if (!claim) throw new Error("bad caro quest claim");
  return claim;
}

export async function getCaroLeaderboard(limit = CARO_LEADERBOARD_LIMIT): Promise<CaroLeaderboard> {
  const board = readCaroLeaderboard(await apiGet(`${CARO}/leaderboard?limit=${limit}`, call));
  if (!board) throw new Error("bad caro leaderboard");
  return board;
}
