import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  caroProblem,
  newerCaroMatch,
  readCaroChallenge,
  readCaroEvent,
  readCaroMatch,
  readCaroStatus,
  viewerOutcome,
} from "@/lib/mascot/game/caro";
import { setCaroHold } from "@/lib/mascot/game/caro-hold";
import {
  applyLobbyMessage,
  emptyHall,
  lobbyActors,
  parseLobbyMessage,
  type HallSnapshot,
  type WirePerson,
} from "@/lib/mascot/game/lobby-live";
import { LobbyConnection } from "@/lib/mascot/game/lobby-socket";
import { parseRoomMessage } from "@/lib/mascot/game/spa-room";
import { caroChallengeWire, caroMatchWire, caroStatusWire } from "@/test/caro-fixtures";

const NOW = 1_000_000;

describe("caro match view", () => {
  it("reads the board, seats, and turns the remaining time into a local deadline", () => {
    const match = readCaroMatch(
      caroMatchWire({ stake: 10, pot: 20, stones: { "4,4": "x", "4,5": "o" }, last_move: { row: 4, col: 5 } }),
      NOW,
    )!;
    assert.equal(match.board.length, 10);
    assert.equal(match.board[4]![4], "x");
    assert.equal(match.board[4]![5], "o");
    assert.equal(match.deadlineAt, NOW + 14_000);
    assert.deepEqual(match.lastMove, { row: 4, col: 5 });
    assert.equal(match.pot, 20);
    assert.equal(match.players.o.persona, "be_may");
    assert.equal(match.isBossMatch, false);
    assert.equal(match.result, null);
  });

  it("has no clock on the AI turn or once the match is over", () => {
    assert.equal(readCaroMatch(caroMatchWire({ turn: "o", turn_deadline: null }), NOW)!.deadlineAt, null);
    assert.equal(readCaroMatch(caroMatchWire({ status: "finished", winner: "x" }), NOW)!.deadlineAt, null);
  });

  it("accepts null expressions on a draw", () => {
    const match = readCaroMatch(
      caroMatchWire({ status: "finished", winner: "draw", end_reason: "draw", expressions: null }),
    )!;
    assert.equal(match.expressions, null);
    assert.equal(viewerOutcome(match), "draw");
  });

  it("reads all six expressions and drops unknown ones", () => {
    for (const winner of ["smug_eyebrow", "yawn_bored", "dismiss_sunglasses"]) {
      for (const loser of ["pouty", "shocked", "fiery_rematch"]) {
        const match = readCaroMatch(
          caroMatchWire({ status: "finished", winner: "o", expressions: { winner, loser } }),
        )!;
        assert.deepEqual(match.expressions, { winner, loser });
        assert.equal(viewerOutcome(match), "loss");
      }
    }
    assert.equal(readCaroMatch(caroMatchWire({ expressions: { winner: "x", loser: "y" } }))!.expressions, null);
  });

  it("refuses a frame without a 10x10 board", () => {
    assert.equal(readCaroMatch({ ...caroMatchWire(), board: [["x"]] }), null);
    assert.equal(readCaroMatch(null), null);
  });

  it("never lets an older board replace a newer one", () => {
    const early = readCaroMatch(caroMatchWire({ move_count: 2 }))!;
    const late = readCaroMatch(caroMatchWire({ move_count: 4 }))!;
    const over = readCaroMatch(caroMatchWire({ status: "finished", winner: "x", move_count: 5 }))!;
    assert.equal(newerCaroMatch(late, early), false);
    assert.equal(newerCaroMatch(early, late), true);
    assert.equal(newerCaroMatch(over, late), false);
  });
});

describe("caro status, challenges, and errors", () => {
  it("restores the active match and pending challenges from /status", () => {
    const status = readCaroStatus(
      caroStatusWire({
        active_match: caroMatchWire(),
        incoming_challenges: [caroChallengeWire({ expires_in_ms: 12_000 })],
        paid_matches_today: { be_may: 3 },
        has_caro_crown: true,
      }),
      NOW,
    )!;
    assert.equal(status.activeMatch?.matchId, "m1");
    assert.equal(status.incoming[0]?.expiresAt, NOW + 12_000);
    assert.equal(status.paidMatchesToday.be_may, 3);
    assert.equal(status.hasCaroCrown, true);
    assert.deepEqual(status.stakes, [0, 5, 10, 20]);
    assert.equal(status.dailyWinCap, 60);
  });

  it("gives a challenge the full 30s when the server names no TTL", () => {
    const challenge = readCaroChallenge({ ...caroChallengeWire(), expires_in_ms: undefined }, NOW)!;
    assert.equal(challenge.expiresAt, NOW + 30_000);
  });

  it("reads each refusal with its numbers", () => {
    const failure = (code: string, extra: Record<string, unknown> = {}) => ({
      kind: "api",
      code,
      payload: { success: false, error: { code, ...extra } },
    });
    assert.deepEqual(caroProblem(failure("insufficient_xu", { required_xu: 10, balance_xu: 3 })), {
      code: "insufficient_xu",
      requiredXu: 10,
      balanceXu: 3,
    });
    assert.deepEqual(caroProblem(failure("opponent_daily_limit", { limit: 3 })), {
      code: "opponent_daily_limit",
      limit: 3,
    });
    assert.deepEqual(caroProblem(failure("already_in_match", { match_id: "m9" })), {
      code: "already_in_match",
      matchId: "m9",
    });
    assert.deepEqual(caroProblem(failure("daily_win_cap", { daily_win_xu: 60, daily_win_cap: 60 })), {
      code: "daily_win_cap",
      dailyWinXu: 60,
      dailyWinCap: 60,
    });
    assert.deepEqual(caroProblem({ kind: "rate_limited", code: "challenge_cooldown", payload: { error: { retry_after_ms: 4000 } } }), {
      code: "challenge_cooldown",
      retryAfterMs: 4000,
    });
    assert.deepEqual(caroProblem({ kind: "network" }), { code: "offline" });
    assert.deepEqual(caroProblem(failure("something_new")), { code: "unknown" });
    assert.deepEqual(caroProblem(undefined), { code: "unknown" });
  });
});

describe("caro frames on the lobby and room sockets", () => {
  it("routes every caro op from both channels", () => {
    for (const op of ["caro_match_start", "caro_move", "caro_match_end"]) {
      const lobby = parseLobbyMessage(JSON.stringify({ v: 1, channel: "lobby", op, match: caroMatchWire() }));
      assert.equal(lobby.op, "caro", op);
      const room = parseRoomMessage(JSON.stringify({ v: 1, channel: "room", op, match: caroMatchWire() }));
      assert.equal(room.op, "caro", op);
    }
    for (const op of [
      "caro_challenge",
      "caro_challenge_declined",
      "caro_challenge_cancelled",
      "caro_challenge_expired",
    ]) {
      const message = parseLobbyMessage(
        JSON.stringify({ v: 1, channel: "lobby", op, challenge: caroChallengeWire() }),
      );
      assert.equal(message.op === "caro" && message.event.op, op);
    }
  });

  it("ignores a caro frame with no readable body", () => {
    assert.equal(parseLobbyMessage(JSON.stringify({ op: "caro_move" })).op, "ignore");
    assert.equal(readCaroEvent({ op: "tick" }), null);
  });

  it("carries has_caro_crown from presence to the drawn actor", () => {
    const person = (id: string, extra: Record<string, unknown>) => ({
      id,
      nickname: id,
      outfit: "default",
      hair: "default",
      accessory: "",
      x: 0.3,
      y: 0.6,
      facing: "right",
      action: "idle",
      ...extra,
    });
    const hello = parseLobbyMessage(
      JSON.stringify({
        v: 1,
        channel: "lobby",
        op: "hello",
        session_id: "zzzzzzzzzzzz",
        lobby: 1,
        people: [person("abcdefghjkmn", { has_caro_crown: true }), person("mnbvcxzpkjhg", {})],
      }),
    );
    assert.equal(hello.op, "hello");
    const actors = lobbyActors({
      live: true,
      people: (hello as { people: WirePerson[] }).people,
      selfId: "zzzzzzzzzzzz",
      hidden: new Set(),
      poses: {},
    });
    assert.deepEqual(
      actors.map((actor) => actor.hasCaroCrown ?? false),
      [true, false],
    );
  });
});

describe("weekly caro badges on presence", () => {
  const person = (extra: Record<string, unknown> = {}) => ({
    id: "abcdefghjkmn",
    nickname: "Lan",
    x: 0.3,
    y: 0.6,
    ...extra,
  });
  const read = (frame: Record<string, unknown>) =>
    parseLobbyMessage(JSON.stringify({ v: 1, channel: "lobby", lobby: 1, ...frame }));
  const drawn = (hall: HallSnapshot) => {
    const [actor] = lobbyActors({ live: true, people: hall.people, selfId: null, hidden: new Set(), poses: {} });
    return [actor?.caroWeeklyRank, actor?.caroWinStreak];
  };

  it("sets them, and an upsert without them takes them off", () => {
    let hall = applyLobbyMessage(
      emptyHall(),
      read({ op: "hello", session_id: "zzzzzzzzzzzz", people: [person({ caro_weekly_rank: 1, caro_win_streak: 5 })] }),
    );
    assert.deepEqual(drawn(hall), [1, 5]);
    hall = applyLobbyMessage(hall, read({ op: "tick", upserts: [person({ caro_weekly_rank: 3 })] }));
    assert.deepEqual(drawn(hall), [3, undefined]);
    hall = applyLobbyMessage(hall, read({ op: "tick", upserts: [person({ caro_win_streak: 4 })] }));
    assert.deepEqual(drawn(hall), [undefined, 4]);
    hall = applyLobbyMessage(hall, read({ op: "tick", upserts: [person()] }));
    assert.deepEqual(drawn(hall), [undefined, undefined]);
    assert.equal("caroWeeklyRank" in hall.people[0]!, false);
    assert.equal("caroWinStreak" in hall.people[0]!, false);
  });

  it("ignores ranks outside the Top 3 and streaks under 3", () => {
    const hall = applyLobbyMessage(
      emptyHall(),
      read({ op: "hello", session_id: "zzzzzzzzzzzz", people: [person({ caro_weekly_rank: 4, caro_win_streak: 2 })] }),
    );
    assert.deepEqual(drawn(hall), [undefined, undefined]);
  });
});

describe("leave while a caro match is live", () => {
  function stop(hold: boolean) {
    const sent: string[] = [];
    const socket = {
      readyState: 1,
      send: (data: string) => sent.push((JSON.parse(data) as { op: string }).op),
      close: () => undefined,
      onopen: null,
      onmessage: null,
      onclose: null,
      onerror: null,
    };
    const connection = new LobbyConnection({
      url: "wss://example.test/ws",
      now: () => 0,
      connect: () => socket,
      setTimer: () => 0,
      clearTimer: () => undefined,
      onMessage: () => undefined,
      onStatus: () => undefined,
    });
    connection.start(() => "{}");
    setCaroHold(hold);
    connection.stop();
    setCaroHold(false);
    return sent;
  }

  it("closes without forfeiting while a match holds the seat", () => {
    assert.deepEqual(stop(true), []);
  });

  it("still leaves the hall otherwise", () => {
    assert.deepEqual(stop(false), ["leave"]);
  });
});
