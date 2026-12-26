import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  answerInvite,
  applyInviteMessage,
  emptyInvites,
  expireInvites,
  INVITE_REQUEST_TIMEOUT_MS,
  inviteButtonState,
  nextInviteDeadline,
  startInvite,
  type InviteState,
} from "@/lib/mascot/game/lobby-invite";
import { encodeLobbyFrame, parseLobbyMessage, type LobbyServerMessage } from "@/lib/mascot/game/lobby-live";

const NOW = 1_000_000;
const TARGET = "abcdefghjkmn";
const OTHER = "mnpqrstuvwxy";

function wire(body: Record<string, unknown>): LobbyServerMessage {
  return parseLobbyMessage(JSON.stringify({ v: 1, channel: "lobby", ...body }));
}

const person = (id: string, nickname: string) => ({
  id,
  nickname,
  outfit: "default",
  hair: "default",
  accessory: "",
  x: 0.4,
  y: 0.6,
  facing: "left",
  action: "idle",
});

const received = (inviteId: string, from: string, nickname: string, expiresInMs = 60_000) =>
  wire({ op: "invite_received", invite_id: inviteId, from, person: person(from, nickname), expires_in_ms: expiresInMs });

const apply = (state: InviteState, message: LobbyServerMessage, now = NOW) =>
  applyInviteMessage(state, message, now).state;

const sending = () => startInvite(emptyInvites(), TARGET, "Mochi", NOW).state;

const refused = (code: string, extra: Record<string, unknown> = {}) =>
  apply(sending(), wire({ op: "error", code, target: TARGET, ...extra }));

describe("lobby invite frames (backend#102)", () => {
  it("encodes invite and invite-reply exactly", () => {
    assert.deepEqual(JSON.parse(encodeLobbyFrame({ op: "invite", target: TARGET })), {
      v: 1,
      channel: "lobby",
      op: "invite",
      target: TARGET,
    });
    for (const decision of ["accept", "decline"] as const) {
      assert.deepEqual(JSON.parse(encodeLobbyFrame({ op: "invite-reply", invite_id: "inv1", decision })), {
        v: 1,
        channel: "lobby",
        op: "invite-reply",
        invite_id: "inv1",
        decision,
      });
    }
  });

  it("reads every server invite frame", () => {
    assert.deepEqual(wire({ op: "invite_sent", invite_id: "i", target: TARGET, expires_in_ms: 60000 }), {
      op: "invite_sent",
      inviteId: "i",
      target: TARGET,
      expiresInMs: 60000,
    });
    const card = wire({
      op: "invite_received",
      invite_id: "i",
      from: TARGET,
      person: { ...person(TARGET, "Mochi"), gender: "male" },
      expires_in_ms: 60000,
    });
    assert.equal(card.op, "invite_received");
    if (card.op !== "invite_received") return;
    assert.equal(card.person.nickname, "Mochi");
    assert.equal(card.person.gender, "male");
    assert.deepEqual(wire({ op: "invite_joined", invite_id: "i", room_code: "DA7K2M" }), {
      op: "invite_joined",
      inviteId: "i",
      roomCode: "DA7K2M",
    });
    for (const op of ["invite_accepted", "invite_declined"] as const) {
      const message = wire({ op, invite_id: "i", from: TARGET, person: person(TARGET, "Mochi") });
      assert.equal(message.op, op);
    }
  });

  it("keeps target, invite_id, and retry_after_ms on errors", () => {
    assert.deepEqual(wire({ op: "error", code: "invite_cooldown", target: TARGET, retry_after_ms: 1500 }), {
      op: "error",
      code: "invite_cooldown",
      target: TARGET,
      retry_after_ms: 1500,
    });
    assert.deepEqual(wire({ op: "error", code: "invite_expired", invite_id: "i" }), {
      op: "error",
      code: "invite_expired",
      inviteId: "i",
    });
  });

  it("ignores frames missing a required field", () => {
    for (const body of [
      { op: "invite_sent", target: TARGET, expires_in_ms: 1 },
      { op: "invite_sent", invite_id: "i", target: TARGET },
      { op: "invite_received", invite_id: "i", from: TARGET, expires_in_ms: 1 },
      { op: "invite_joined", invite_id: "i" },
      { op: "invite_accepted", invite_id: "i", from: TARGET },
    ]) {
      assert.deepEqual(wire(body), { op: "ignore" });
    }
  });
});

describe("sending an invite", () => {
  it("sends once while pending, then counts down and clears after expires_in_ms", () => {
    const first = startInvite(emptyInvites(), TARGET, "Mochi", NOW);
    assert.equal(first.send, true);
    assert.equal(inviteButtonState(first.state, TARGET, NOW).kind, "sending");
    assert.equal(startInvite(first.state, TARGET, "Mochi", NOW + 5).send, false);

    const sent = apply(first.state, wire({ op: "invite_sent", invite_id: "i", target: TARGET, expires_in_ms: 60000 }));
    assert.deepEqual(inviteButtonState(sent, TARGET, NOW + 1000), { kind: "sent", seconds: 59 });
    assert.equal(sent.notice?.kind, "sent");
    assert.equal(sent.notice?.name, "Mochi");
    assert.equal(startInvite(sent, TARGET, "Mochi", NOW + 30_000).send, false);
    assert.equal(startInvite(sent, OTHER, "Bông", NOW).send, true);

    const later = expireInvites(sent, NOW + 60_000);
    assert.equal(inviteButtonState(later, TARGET, NOW + 60_000).kind, "idle");
    assert.equal(later.notice, null);
    assert.equal(nextInviteDeadline(later), null);
  });

  it("gives the button back when no answer comes", () => {
    const later = expireInvites(sending(), NOW + INVITE_REQUEST_TIMEOUT_MS);
    assert.equal(inviteButtonState(later, TARGET, NOW + INVITE_REQUEST_TIMEOUT_MS).kind, "idle");
    assert.equal(later.notice?.kind, "unavailable");
  });

  it("maps each refusal to its notice and frees the button", () => {
    for (const code of [
      "no_active_room",
      "room_ended",
      "room_full",
      "target_in_room",
      "already_in_same_room",
      "unknown_target",
      "unavailable",
    ]) {
      const state = refused(code);
      assert.equal(state.notice?.kind, code, code);
      assert.equal(inviteButtonState(state, TARGET, NOW).kind, "idle", code);
    }
    assert.equal(refused("something_new").notice?.kind, "unavailable");
  });

  it("waits out invite_cooldown for that target only", () => {
    const state = refused("invite_cooldown", { retry_after_ms: 41_200 });
    assert.equal(state.notice?.kind, "invite_cooldown");
    assert.equal(state.notice?.seconds, 42);
    assert.deepEqual(inviteButtonState(state, TARGET, NOW), { kind: "wait", seconds: 42 });
    assert.equal(inviteButtonState(state, OTHER, NOW).kind, "idle");
    assert.equal(inviteButtonState(expireInvites(state, NOW + 41_200), TARGET, NOW + 41_200).kind, "idle");
  });

  it("waits out invite_rate_limited for every target", () => {
    const state = refused("invite_rate_limited", { retry_after_ms: 12_000 });
    assert.equal(state.notice?.kind, "invite_rate_limited");
    assert.equal(state.notice?.seconds, 12);
    assert.deepEqual(inviteButtonState(state, TARGET, NOW), { kind: "wait", seconds: 12 });
    assert.equal(startInvite(state, OTHER, "Bông", NOW + 11_000).send, false);
    assert.equal(startInvite(expireInvites(state, NOW + 12_000), OTHER, "Bông", NOW + 12_000).send, true);
  });

  it("applies unaddressed errors to the invite in flight and ignores unrelated ones", () => {
    for (const code of ["not_joined", "not_available", "bad_message"]) {
      const state = apply(sending(), wire({ op: "error", code }));
      assert.equal(state.notice?.kind, "unavailable", code);
      assert.equal(inviteButtonState(state, TARGET, NOW).kind, "idle", code);
    }
    const limited = apply(sending(), wire({ op: "error", code: "rate_limited" }));
    assert.equal(limited.notice?.kind, "invite_rate_limited");
    assert.equal(limited.notice?.seconds, undefined);

    const unrelated = sending();
    assert.equal(apply(unrelated, wire({ op: "error", code: "lobby_switch_cooldown" })), unrelated);
    const idle = emptyInvites();
    assert.equal(apply(idle, wire({ op: "error", code: "rate_limited" })), idle);
    assert.equal(apply(idle, wire({ op: "error", code: "room_full", target: TARGET })), idle);
  });

  it("reports accepted and declined answers by nickname", () => {
    const sent = apply(sending(), wire({ op: "invite_sent", invite_id: "i", target: TARGET, expires_in_ms: 60000 }));
    const accepted = apply(
      sent,
      wire({ op: "invite_accepted", invite_id: "i", from: TARGET, person: person(TARGET, "Mochi") }),
    );
    assert.equal(accepted.notice?.kind, "accepted");
    assert.equal(accepted.notice?.name, "Mochi");
    assert.equal(inviteButtonState(accepted, TARGET, NOW).kind, "idle");

    const declined = apply(
      sent,
      wire({ op: "invite_declined", invite_id: "i", from: TARGET, person: person(TARGET, "Mochi") }),
    );
    assert.equal(declined.notice?.kind, "declined");
    assert.equal(declined.notice?.name, "Mochi");
    // The server's 60s cooldown started when the invite went out.
    assert.deepEqual(inviteButtonState(declined, TARGET, NOW + 1000), { kind: "wait", seconds: 59 });
  });
});

describe("receiving an invite", () => {
  const card = () => apply(emptyInvites(), received("i1", TARGET, "Mochi"));

  it("accepts once and enters the room on invite_joined", () => {
    const first = answerInvite(card(), "i1", "accept", NOW);
    assert.equal(first.send, true);
    assert.equal(first.state.incoming[0]?.replying, true);
    assert.equal(answerInvite(first.state, "i1", "accept", NOW).send, false);
    assert.equal(answerInvite(first.state, "i1", "decline", NOW).send, false);

    const message = wire({ op: "invite_joined", invite_id: "i1", room_code: "DA7K2M" });
    const joined = applyInviteMessage(first.state, message, NOW);
    assert.equal(joined.enterRoom, "DA7K2M");
    assert.equal(joined.state.incoming[0]?.joined, true);
    assert.equal(applyInviteMessage(joined.state, message, NOW).enterRoom, undefined);
    assert.equal(apply(joined.state, wire({ op: "error", code: "rate_limited" })), joined.state);
    const gone = expireInvites(joined.state, NOW + INVITE_REQUEST_TIMEOUT_MS);
    assert.deepEqual(gone.incoming, []);
    assert.equal(gone.notice, null);
  });

  it("closes the card at once on decline", () => {
    const next = answerInvite(card(), "i1", "decline", NOW);
    assert.equal(next.send, true);
    assert.deepEqual(next.state.incoming, []);
  });

  it("drops the card when expires_in_ms runs out", () => {
    const state = card();
    assert.equal(nextInviteDeadline(state), NOW + 60_000);
    assert.equal(expireInvites(state, NOW + 59_999), state);
    assert.deepEqual(expireInvites(state, NOW + 60_000).incoming, []);
    assert.equal(answerInvite(state, "i1", "accept", NOW + 60_000).send, false);
  });

  it("dismisses the card on each reply error", () => {
    for (const [code, kind] of [
      ["invite_expired", "reply_expired"],
      ["room_ended", "reply_room_ended"],
      ["room_full", "reply_room_full"],
      ["already_in_room", "reply_already_in_room"],
      ["room_not_found", "reply_room_not_found"],
      ["unavailable", "reply_unavailable"],
    ]) {
      const replying = answerInvite(card(), "i1", "accept", NOW).state;
      const state = apply(replying, wire({ op: "error", code, invite_id: "i1" }));
      assert.deepEqual(state.incoming, [], code);
      assert.equal(state.notice?.kind, kind, code);
    }
  });

  it("re-enables the buttons when the answer is lost or refused without an id", () => {
    const replying = answerInvite(card(), "i1", "accept", NOW).state;
    const limited = apply(replying, wire({ op: "error", code: "rate_limited" }));
    assert.equal(limited.incoming[0]?.replying, false);
    assert.equal(limited.notice?.kind, "reply_retry");

    const silent = expireInvites(replying, NOW + INVITE_REQUEST_TIMEOUT_MS);
    assert.equal(silent.incoming[0]?.replying, false);
    assert.equal(silent.notice?.kind, "reply_retry");
  });

  it("queues a second inviter and keeps one card per person", () => {
    let state = card();
    state = apply(state, received("i2", OTHER, "Bông"));
    state = apply(state, received("i3", TARGET, "Mochi"));
    assert.deepEqual(state.incoming.map((item) => item.inviteId), ["i2", "i3"]);
  });

  it("closes the card when the inviter leaves the hall", () => {
    const state = apply(card(), wire({ op: "tick", upserts: [], left: [TARGET], events: [] }));
    assert.deepEqual(state.incoming, []);
    assert.equal(state.notice?.kind, "inviter_left");
    assert.equal(state.notice?.name, "Mochi");
    const untouched = card();
    assert.equal(apply(untouched, wire({ op: "tick", upserts: [], left: [OTHER], events: [] })), untouched);
  });
});
