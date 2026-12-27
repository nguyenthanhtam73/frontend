/**
 * AI companions on the backend#103 contract: parsing, human-only counts,
 * the gift balance, bubble placement, follow steering, and the room REST calls.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { QueryClient } from "@tanstack/react-query";

import { syncGiftBalance } from "@/lib/mascot/game/companion-gift";
import { createFollowDriver, followSpot, startFollow } from "@/lib/mascot/game/lobby-follow";
import {
  emptyHall,
  applyLobbyMessage,
  hallOccupancy,
  lobbyActors,
  parseLobbyMessage,
} from "@/lib/mascot/game/lobby-live";
import { placeSpeechBubble } from "@/lib/mascot/game/speech-bubble";
import { applyRoomMessage, emptyRoom, parseRoomMessage } from "@/lib/mascot/game/spa-room";
import { addAiBuddy, aiBuddyProblem, readSpaRoom, removeAiBuddy } from "@/lib/mascot/game/spa-room-api";
import { XU_SHOP_QUERY_KEY } from "@/lib/mascot/game/xu-shop";

const ME = "zzzzzzzzzzzz";
const MAY = "maymaymaymay";
const MOCHI = "abcdefghjkmn";

const person = (id: string, nickname: string) => ({
  id,
  nickname,
  outfit: "outfit_pajamas",
  hair: "hair_sleep_buns",
  accessory: "accessory_pink_headband",
  x: 0.3,
  y: 0.6,
  facing: "right",
  action: "idle",
});
const bot = { ...person(MAY, "Minh Anh"), is_bot: true, kind: "ai", persona: "be_may" };
const human = person(MOCHI, "Mochi");

const lobbyFrame = (body: object) => parseLobbyMessage(JSON.stringify({ v: 1, channel: "lobby", ...body }));
const roomFrame = (body: object) => parseRoomMessage(JSON.stringify({ v: 1, channel: "room", ...body }));
const hello = (people: object[]) =>
  lobbyFrame({ op: "hello", session_id: ME, lobby: 1, cap: 28, counts: [{ lobby: 1, count: 1, cap: 28 }], people });
const actorsIn = (people: object[], live: boolean) => {
  const hall = applyLobbyMessage(emptyHall(), hello(people));
  return lobbyActors({ live, people: hall.people, selfId: ME, hidden: new Set(), poses: {} });
};

describe("AI residents on the lobby socket", () => {
  it("keeps is_bot, kind, and persona, and humans carry none of them", () => {
    const message = hello([bot, human]);
    assert.equal(message.op, "hello");
    if (message.op !== "hello") return;
    const [may, mochi] = message.people;
    assert.deepEqual([may?.isBot, may?.kind, may?.persona], [true, "ai", "be_may"]);
    assert.deepEqual([mochi?.isBot, mochi?.kind, mochi?.persona], [undefined, undefined, undefined]);

    const actors = actorsIn([bot, human], true);
    assert.deepEqual(
      actors.map((actor) => [actor.nickname, actor.isBot ?? false, actor.persona ?? ""]),
      [
        ["Minh Anh", true, "be_may"],
        ["Mochi", false, ""],
      ],
    );
    assert.equal(actors[0]?.look.clip, "accessory_pink_headband");
  });

  it("hides sample visitors once live, even in an empty hall", () => {
    assert.equal(actorsIn([], true).length, 0);
    assert.equal(
      actorsIn([bot], true).some((actor) => actor.sample),
      false,
    );
    const offline = actorsIn([], false);
    assert.ok(offline.length > 0);
    assert.ok(offline.every((actor) => actor.sample));
  });

  it("counts humans only, from counts[] and never from people", () => {
    const hall = applyLobbyMessage(emptyHall(), hello([bot, human]));
    assert.equal(hall.people.length, 2);
    assert.equal(hallOccupancy(hall, true, 9).count, 1);
    const noRow = { ...hall, counts: [] };
    assert.equal(hallOccupancy(noRow, true, 9).count, 1);
  });

  it("keeps message, cheer, and poke on tick events", () => {
    const message = lobbyFrame({
      op: "tick",
      upserts: [],
      left: [],
      events: [
        { op: "cheer", from: MAY, target: ME, message: "Cố lên nha!" },
        { op: "poke", from: MAY, target: ME, message: "Hihi nhột quá!" },
      ],
    });
    assert.equal(message.op, "tick");
    if (message.op !== "tick") return;
    assert.deepEqual(
      message.events.map((event) => [event.op, event.message]),
      [
        ["cheer", "Cố lên nha!"],
        ["poke", "Hihi nhột quá!"],
      ],
    );
  });

  it("reads the daily gift and drops an empty one", () => {
    const gift = lobbyFrame({
      op: "ai_gift",
      coins: 5,
      balance: 125,
      from: MAY,
      name: "Minh Anh",
      persona: "be_may",
      vn_date: "2026-12-26",
      message: "Minh Anh tặng bạn 5 xu nè!",
    });
    assert.deepEqual(gift, {
      op: "ai_gift",
      coins: 5,
      balance: 125,
      from: MAY,
      name: "Minh Anh",
      persona: "be_may",
      vnDate: "2026-12-26",
      message: "Minh Anh tặng bạn 5 xu nè!",
    });
    assert.equal(lobbyFrame({ op: "ai_gift", coins: 0 }).op, "ignore");
  });

  it("writes the gift balance into the shop cache", () => {
    const client = new QueryClient();
    client.setQueryData(XU_SHOP_QUERY_KEY, { balance: 120, items: [] });
    syncGiftBalance(client, 125);
    assert.equal(client.getQueryData<{ balance: number }>(XU_SHOP_QUERY_KEY)?.balance, 125);
    syncGiftBalance(client, null);
    assert.equal(client.getQueryData<{ balance: number }>(XU_SHOP_QUERY_KEY)?.balance, 125);
    client.clear();
  });
});

describe("an AI buddy on the room channel", () => {
  it("parses the buddy and keeps it out of the head count", () => {
    let room = applyRoomMessage(
      emptyRoom("DA7K2M"),
      roomFrame({ op: "hello", session_id: ME, code: "DA7K2M", count: 1, cap: 8, people: [person(ME, "Mình")] }),
    );
    room = applyRoomMessage(room, roomFrame({ op: "tick", upserts: [bot], left: [], events: [] }));
    assert.equal(room.count, 1);
    assert.equal(room.people.length, 2);
    assert.equal(room.people.find((item) => item.id === MAY)?.isBot, true);

    const tick = roomFrame({
      op: "tick",
      upserts: [],
      left: [],
      events: [{ op: "poke", from: MAY, target: ME, message: "Á!" }],
    });
    assert.equal(tick.op, "tick");
    if (tick.op === "tick") assert.equal(tick.events[0]?.message, "Á!");
  });

  const roomBody = {
    code: "DA7K2M",
    cap: 8,
    member_count: 2,
    members: [
      { nickname: "Bạn", care_streak: 3 },
      {
        nickname: "Chii",
        care_streak: 0,
        kind: "ai",
        is_bot: true,
        persona: "be_cam",
        outfit: "outfit_hoodie",
        hair: "hair_high_pony",
        accessory: "accessory_ribbon_bow",
      },
    ],
  };

  it("reads ai_buddy or the ai member, without changing member_count", () => {
    const room = readSpaRoom(roomBody);
    assert.equal(room?.memberCount, 2);
    assert.equal(room?.aiBuddy?.nickname, "Chii");
    assert.equal(room?.aiBuddy?.persona, "be_cam");
    assert.equal(readSpaRoom({ ...roomBody, members: [roomBody.members[0]] })?.aiBuddy, null);
  });

  it("calls POST and DELETE, and names every error code", async () => {
    const calls: { url: string; method: string; body: string }[] = [];
    let reply = () => Response.json({ success: true, data: roomBody }, { status: 201 });
    globalThis.fetch = (async (url: unknown, init?: RequestInit) => {
      calls.push({ url: String(url), method: init?.method ?? "GET", body: String(init?.body ?? "") });
      return reply();
    }) as typeof fetch;

    assert.equal((await addAiBuddy("DA7K2M", "be_cam")).aiBuddy?.persona, "be_cam");
    reply = () => Response.json({ success: true, data: { ...roomBody, members: [] } });
    assert.equal((await removeAiBuddy("DA7K2M")).aiBuddy, null);
    assert.deepEqual(
      calls.map((call) => [call.method, new URL(call.url).pathname, call.body]),
      [
        ["POST", "/api/v1/mascot/rooms/DA7K2M/ai-buddy", '{"persona":"be_cam"}'],
        ["DELETE", "/api/v1/mascot/rooms/DA7K2M/ai-buddy", ""],
      ],
    );

    for (const [status, code] of [
      [400, "bad_persona"],
      [400, "bad_code"],
      [400, "invalid_body"],
      [403, "not_a_member"],
      [404, "room_not_found"],
      [409, "ai_buddy_exists"],
      [409, "room_full"],
      [409, "room_ended"],
    ] as const) {
      reply = () => Response.json({ success: false, error: { code, message: code } }, { status });
      await assert.rejects(addAiBuddy("DA7K2M", "be_may"), (err) => aiBuddyProblem(err) === code, code);
    }
    assert.equal(aiBuddyProblem(new Error("x")), "generic");
  });
});

describe("speech bubble placement", () => {
  const frame = { left: 0, top: 0, right: 390, bottom: 844 };
  const spot = (anchorX: number, headY: number, obstacles: { left: number; top: number; right: number; bottom: number }[] = []) =>
    placeSpeechBubble({ anchorX, headY, feetY: headY + 90, width: 160, height: 44, frame, obstacles });

  it("sits above the head and stays inside the screen", () => {
    assert.deepEqual(spot(200, 400), { left: 120, top: 348, tail: 80, below: false });
    assert.equal(spot(10, 400)?.left, 8);
    assert.equal(spot(385, 400)?.left, 390 - 160 - 8);
  });

  it("drops under the speaker instead of covering the top HUD", () => {
    const placed = spot(200, 80, [{ left: 0, top: 0, right: 390, bottom: 70 }]);
    assert.equal(placed?.below, true);
    assert.ok((placed?.top ?? 0) >= 70);
  });

  it("is skipped for a speaker who is off screen", () => {
    assert.equal(spot(-80, 400), null);
    assert.equal(spot(200, 1200), null);
  });
});

describe("strolling with a companion", () => {
  it("stays a short step behind, on the side you came from", () => {
    const companion = { id: MAY, x: 0.4, y: 0.8, facing: "right" as const };
    const trail = startFollow(companion, { x: 0.2 });
    const first = followSpot(trail, companion);
    assert.ok(first.spot.x < 0.4 && first.spot.x > 0.3);
    const turned = followSpot(first.trail, { ...companion, x: 0.3, facing: "left" });
    assert.ok(turned.spot.x > 0.3, "when the companion walks left, you trail on its right");
  });

  it("only re-routes when the companion really moves, and stops once", () => {
    const driver = createFollowDriver();
    assert.equal(driver.step(null).kind, "hold");
    assert.equal(driver.step({ x: 0.3, y: 0.8 })?.kind, "go");
    assert.equal(driver.step({ x: 0.303, y: 0.8 })?.kind, "hold");
    assert.equal(driver.step({ x: 0.4, y: 0.8 })?.kind, "go");
    assert.equal(driver.step(null)?.kind, "stop");
    assert.equal(driver.step(null).kind, "hold");
  });
});
