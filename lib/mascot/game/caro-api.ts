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
import {
  CARO_GUEST_TOKEN_HEADER,
  readCaroGuestMatch,
  readCaroInvite,
  readCaroInvitePreview,
  type CaroGuestMatch,
  type CaroInvite,
  type CaroInviteLookup,
} from "@/lib/mascot/game/caro-invite";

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

function invite(data: unknown): CaroInvite {
  const next = readCaroInvite(data);
  if (!next) throw new Error("bad caro invite");
  return next;
}

export async function createCaroInvite(): Promise<CaroInvite> {
  return invite(await apiPost(`${CARO}/invites`, undefined, call));
}

/**
 * The preview and join also serve people with no account, so a session that
 * has gone bad must not block them: ask again as nobody.
 */
async function optionalAuth<T>(run: (auth: boolean) => Promise<T>): Promise<T> {
  try {
    return await run(true);
  } catch (error) {
    if ((error as { status?: number } | null)?.status !== 401) throw error;
    return run(false);
  }
}

const open = { toastOnError: false, clearTokenOn401: false };

/** Public. Signed in as its inviter, the answer is the whole link. */
export async function getCaroInvite(code: string): Promise<CaroInviteLookup> {
  const data = await optionalAuth((auth) => apiGet(`${CARO}/invites/${id(code)}`, { ...open, auth }));
  const own = readCaroInvite(data);
  if (own) return { kind: "own", invite: own };
  const preview = readCaroInvitePreview(data);
  if (!preview) throw new Error("bad caro invite preview");
  return { kind: "guest", preview };
}

export async function cancelCaroInvite(code: string): Promise<CaroInvite> {
  return invite(await apiDelete(`${CARO}/invites/${id(code)}`, call));
}

export async function acceptCaroInvite(code: string): Promise<CaroMatch> {
  return match(await apiPost(`${CARO}/invites/${id(code)}/accept`, {}, call));
}

/**
 * The guest token is the credential. A 401 about it must never sign out an
 * account that happens to be logged in on this device.
 */
function guestCall(token: string) {
  return { ...open, auth: false, headers: { [CARO_GUEST_TOKEN_HEADER]: token } };
}

function guestMatch(data: unknown): CaroGuestMatch {
  const next = readCaroGuestMatch(data);
  if (!next) throw new Error("bad caro guest match");
  return next;
}

/** Joins, or resumes when `token` is the one an earlier join returned. */
export async function joinCaroInvite(
  code: string,
  options: { guestName?: string; token?: string | null } = {},
): Promise<{ guest: CaroGuestMatch; token: string }> {
  const data = await optionalAuth((auth) =>
    apiPost<{ guest_token?: unknown }>(
      `${CARO}/invites/${id(code)}/join`,
      { mode: "auto", ...(options.guestName ? { guest_name: options.guestName } : {}) },
      { ...open, auth, ...(options.token ? { headers: { [CARO_GUEST_TOKEN_HEADER]: options.token } } : {}) },
    ),
  );
  const token = typeof data?.guest_token === "string" && data.guest_token ? data.guest_token : options.token;
  if (!token) throw new Error("bad caro guest token");
  return { guest: guestMatch(data), token };
}

export async function getCaroInviteMatch(code: string, token: string): Promise<CaroGuestMatch> {
  return guestMatch(await apiGet(`${CARO}/invites/${id(code)}/match`, guestCall(token)));
}

export async function moveCaroInvite(code: string, token: string, row: number, col: number): Promise<CaroGuestMatch> {
  return guestMatch(await apiPost(`${CARO}/invites/${id(code)}/moves`, { row, col }, guestCall(token)));
}

export async function forfeitCaroInvite(code: string, token: string): Promise<CaroGuestMatch> {
  return guestMatch(await apiPost(`${CARO}/invites/${id(code)}/forfeit`, {}, guestCall(token)));
}

export async function fallbackCaroInviteBot(code: string, token: string): Promise<CaroGuestMatch> {
  return guestMatch(await apiPost(`${CARO}/invites/${id(code)}/fallback-bot`, {}, guestCall(token)));
}
