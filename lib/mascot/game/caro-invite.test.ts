import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { AUTH_TOKEN_STORAGE_KEY } from "@/lib/auth-token";
import { caroProblem, readCaroEvent, readCaroMatch } from "@/lib/mascot/game/caro";
import {
  acceptCaroInvite,
  createCaroInvite,
  getCaroInvite,
  getCaroInviteMatch,
  joinCaroInvite,
  moveCaroInvite,
} from "@/lib/mascot/game/caro-api";
import { readCaroGuestMatch, readCaroInvite, readCaroInvitePreview } from "@/lib/mascot/game/caro-invite";
import { parseLobbyMessage } from "@/lib/mascot/game/lobby-live";
import { parseRoomMessage } from "@/lib/mascot/game/spa-room";
import {
  caroGuestMatchWire,
  caroInvitePreviewWire,
  caroInviteWire,
  caroMatchWire,
} from "@/test/caro-fixtures";
import { installMiniDom } from "@/test/mini-dom";

type Sent = { method: string; path: string; headers: Record<string, string>; body: unknown };

let sent: Sent[] = [];
let reply: (request: Sent) => { status?: number; data?: unknown; code?: string } = () => ({ data: {} });

// Never restored: a late request from a finished test must not reach a real network.
globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const request: Sent = {
    method: init?.method ?? "GET",
    path: new URL(String(input)).pathname.replace("/api/v1/mascot/caro", ""),
    headers: Object.fromEntries(new Headers(init?.headers).entries()),
    body: init?.body ? JSON.parse(String(init.body)) : undefined,
  };
  sent.push(request);
  const { status = 200, data, code } = reply(request);
  const body = code ? { success: false, error: { code } } : { success: true, data };
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}) as typeof fetch;

function signIn() {
  const exp = Math.floor(Date.now() / 1000) + 3600;
  localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, `x.${btoa(JSON.stringify({ exp }))}.x`);
}

function start(next: typeof reply) {
  installMiniDom();
  sent = [];
  reply = next;
}

describe("friend invite payloads", () => {
  it("tells the inviter's view from the public preview by share_path", () => {
    assert.equal(readCaroInvite(caroInvitePreviewWire()), null);
    const preview = readCaroInvitePreview(caroInvitePreviewWire());
    assert.equal(preview?.inviterName, "Lan");
    assert.equal(preview?.mascot?.outfit, "outfit_pajamas");
    const own = readCaroInvite(caroInviteWire({ guest_name: "Mai", waiting_for_inviter: true }));
    assert.equal(own?.sharePath, "/caro/invite/Ab3dEf6hIj9k");
    assert.equal(own?.waitingForInviter, true);
    // The path is appended to our origin, so anything else is refused.
    assert.equal(readCaroInvite(caroInviteWire({ share_path: "https://evil.example/x" })), null);
  });

  it("reads a waiting board, a guest seat, and clamps the turn clock to 20s", () => {
    const now = 1_000_000;
    const waiting = readCaroGuestMatch(caroGuestMatchWire({ status: "waiting", turn: "", turn_deadline: null }), now);
    assert.equal(waiting?.waiting, true);
    assert.equal(waiting?.completed, false);
    assert.equal(waiting?.match.players.x.isGuest, true);

    const long = readCaroGuestMatch(caroGuestMatchWire({ turn_remaining_ms: 90_000 }), now);
    assert.equal(long?.match.deadlineAt, now + 20_000);
    assert.equal(readCaroGuestMatch(caroGuestMatchWire({ status: "finished", winner: "x" }), now)?.completed, true);
    assert.equal(readCaroMatch(caroMatchWire())?.players.x.isGuest, undefined);
  });

  it("parses caro_invite_join and caro_invite_closed on the lobby and room sockets", () => {
    const invite = { code: "Ab3dEf6hIj9k", match_id: "g1", guest_name: "Mai", expires_in_ms: 60_000 };
    const joined = readCaroEvent({ op: "caro_invite_join", invite }, 500);
    assert.deepEqual(joined, {
      op: "caro_invite_join",
      invite: { code: "Ab3dEf6hIj9k", matchId: "g1", guestName: "Mai", expiresAt: 60_500 },
    });
    for (const [channel, parse] of [["lobby", parseLobbyMessage], ["room", parseRoomMessage]] as const) {
      const message = parse(JSON.stringify({ v: 1, channel, op: "caro_invite_closed", invite }));
      assert.equal(message.op, "caro");
    }
    assert.equal(readCaroEvent({ op: "caro_invite_join", invite: {} }), null);
  });

  it("names the invite error codes", () => {
    for (const code of ["invite_not_found", "invite_expired", "invite_canceled", "invite_already_used", "invite_own", "invite_guest_gone", "rate_limited"]) {
      assert.equal(caroProblem({ code }).code, code);
    }
  });
});

describe("friend invite requests", () => {
  it("creates and accepts with the account's JWT", async () => {
    start(({ path }) => (path === "/invites" ? { status: 201, data: caroInviteWire() } : { data: caroMatchWire({ you: "o" }) }));
    signIn();
    assert.equal((await createCaroInvite()).code, "Ab3dEf6hIj9k");
    assert.equal((await acceptCaroInvite("Ab3dEf6hIj9k")).you, "o");
    assert.deepEqual(
      sent.map(({ method, path }) => `${method} ${path}`),
      ["POST /invites", "POST /invites/Ab3dEf6hIj9k/accept"],
    );
    assert.match(sent[0]!.headers.authorization ?? "", /^Bearer /);
  });

  it("joins without an account, then plays with only the guest token", async () => {
    start(({ path }) =>
      path.endsWith("/join")
        ? { status: 201, data: { ...caroGuestMatchWire(), guest_token: "guest-jwt" } }
        : { data: caroGuestMatchWire() },
    );
    const joined = await joinCaroInvite("Ab3dEf6hIj9k", { guestName: "Mai" });
    assert.equal(joined.token, "guest-jwt");
    assert.deepEqual(sent[0]!.body, { mode: "auto", guest_name: "Mai" });
    assert.equal(sent[0]!.headers.authorization, undefined);
    assert.equal(sent[0]!.headers["x-caro-guest-token"], undefined);

    signIn();
    await getCaroInviteMatch("Ab3dEf6hIj9k", joined.token);
    await moveCaroInvite("Ab3dEf6hIj9k", joined.token, 4, 5);
    for (const request of sent.slice(1)) {
      assert.equal(request.headers["x-caro-guest-token"], "guest-jwt");
      assert.equal(request.headers.authorization, undefined);
    }
    assert.deepEqual(sent[2]!.body, { row: 4, col: 5 });
  });

  it("asks again as nobody when a stale session is refused, without signing out", async () => {
    start(({ headers }) =>
      headers.authorization ? { status: 401, code: "invalid_token" } : { data: caroInvitePreviewWire() },
    );
    signIn();
    const found = await getCaroInvite("Ab3dEf6hIj9k");
    assert.equal(found.kind, "guest");
    assert.ok(localStorage.getItem(AUTH_TOKEN_STORAGE_KEY));
  });
});
