import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  applyHallSwitchMessage,
  beginHallSwitch,
  hallSwitchBlocked,
  initialHallSwitchUi,
  mergeHallCounts,
} from "@/lib/mascot/game/lobby-hall-ui";
import {
  encodeLobbyFrame,
  lobbyHallFull,
  parseLobbyHallsBody,
  parseLobbyMessage,
  sortedLobbyCounts,
  switchCooldownSeconds,
} from "@/lib/mascot/game/lobby-live";

describe("lobby hall switch UI", () => {
  it("blocks switching during cooldown and after begin", () => {
    const base = initialHallSwitchUi();
    assert.equal(hallSwitchBlocked(base, 1_000), false);
    const pending = beginHallSwitch(base);
    assert.equal(pending.switching, true);
    assert.equal(hallSwitchBlocked(pending, 1_000), true);
    const cooled = { ...base, cooldownUntil: 5_000 };
    assert.equal(hallSwitchBlocked(cooled, 4_999), true);
    assert.equal(hallSwitchBlocked(cooled, 5_001), false);
  });

  it("handles switch_cooldown, lobby_full, invalid_lobby, and hello", () => {
    let ui = beginHallSwitch(initialHallSwitchUi());
  const now = 10_000;
    ui = applyHallSwitchMessage(ui, { op: "error", code: "switch_cooldown", retry_after_ms: 2000 }, now);
    assert.equal(ui.switching, false);
    assert.equal(ui.cooldownUntil, 12_000);
    assert.deepEqual(ui.notice, { kind: "cooldown", seconds: 2 });

    ui = applyHallSwitchMessage(ui, { op: "lobby_full", lobby: 3, count: 28, cap: 28 }, now);
    assert.equal(ui.switching, false);
    assert.deepEqual(ui.notice, { kind: "lobby_full", cap: 28 });

    ui = applyHallSwitchMessage(ui, { op: "error", code: "invalid_lobby" }, now);
    assert.deepEqual(ui.notice, { kind: "invalid_lobby" });

    ui = { ...ui, pickerOpen: true, switching: true };
    ui = applyHallSwitchMessage(
      ui,
      {
        op: "hello",
        sessionId: "abcdefghjkmn",
        lobby: 3,
        cap: 28,
        counts: [],
        people: [],
      },
      now,
    );
    assert.equal(ui.switching, false);
    assert.equal(ui.pickerOpen, false);
    assert.equal(ui.notice, null);
  });

  it("encodes switch by lobby and least_full mode", () => {
    const byLobby = JSON.parse(encodeLobbyFrame({ op: "switch", lobby: 3 })) as Record<string, unknown>;
    assert.equal(byLobby.op, "switch");
    assert.equal(byLobby.lobby, 3);
    assert.equal(byLobby.mode, undefined);
    const least = JSON.parse(encodeLobbyFrame({ op: "switch", mode: "least_full" })) as Record<string, unknown>;
    assert.equal(least.op, "switch");
    assert.equal(least.mode, "least_full");
    assert.equal(least.lobby, undefined);
  });

  it("parses counts with has_friend, switch_cooldown ms, and REST halls", () => {
    const hello = parseLobbyMessage(
      JSON.stringify({
        op: "hello",
        session_id: "abcdefghjkmn",
        lobby: 1,
        cap: 28,
        counts: [
          { lobby: 1, count: 5, cap: 28, label: "Sảnh 1 · 5/28", has_friend: true },
          { lobby: 3, count: 28, cap: 28, label: "Sảnh 3 · 28/28" },
        ],
        people: [],
      }),
    );
    assert.equal(hello.op, "hello");
    if (hello.op !== "hello") return;
    assert.equal(hello.counts[0]?.has_friend, true);
    assert.equal(hello.counts[1]?.has_friend, undefined);
    assert.deepEqual(sortedLobbyCounts(hello.counts).map((row) => row.lobby), [1, 3]);
    assert.equal(lobbyHallFull(hello.counts[1]!, 1), true);
    assert.equal(lobbyHallFull(hello.counts[0]!, 1), false);

    const err = parseLobbyMessage(JSON.stringify({ op: "error", code: "switch_cooldown", retry_after_ms: 450 }));
    assert.equal(err.op, "error");
    if (err.op !== "error") return;
    assert.equal(err.retry_after_ms, 450);
    assert.equal(switchCooldownSeconds(450), 1);
    assert.equal(switchCooldownSeconds(1500), 2);

    const halls = parseLobbyHallsBody({
      success: true,
      data: {
        halls: [{ lobby: 3, count: 2, cap: 28, label: "Sảnh 3 · 2/28", has_friend: false }],
      },
    });
    assert.equal(halls.length, 1);
    assert.equal(halls[0]?.lobby, 3);
    assert.equal(halls[0]?.has_friend, false);

    const friendOff = parseLobbyMessage(
      JSON.stringify({
        op: "tick",
        lobby: 1,
        counts: [{ lobby: 1, count: 3, cap: 28, has_friend: false }],
        upserts: [],
        left: [],
        events: [],
      }),
    );
    assert.equal(friendOff.op, "tick");
    if (friendOff.op !== "tick") return;
    assert.equal(friendOff.counts[0]?.has_friend, false);

    const merged = mergeHallCounts(
      [{ lobby: 1, count: 4, cap: 28, has_friend: true }],
      [{ lobby: 1, count: 1, cap: 28, label: "old" }],
    );
    assert.equal(merged[0]?.count, 4);
    assert.equal(merged[0]?.has_friend, true);

    const clearsFriend = mergeHallCounts(
      [{ lobby: 1, count: 4, cap: 28, has_friend: false }],
      [{ lobby: 1, count: 1, cap: 28, has_friend: true }],
    );
    assert.equal(clearsFriend[0]?.has_friend, false);

    const dropsClosed = mergeHallCounts(
      [{ lobby: 1, count: 2, cap: 28 }],
      [
        { lobby: 1, count: 1, cap: 28 },
        { lobby: 5, count: 10, cap: 28, has_friend: true },
      ],
    );
    assert.deepEqual(
      dropsClosed.map((row) => row.lobby),
      [1],
    );
    assert.equal(dropsClosed.some((row) => row.lobby === 5), false);
  });
});