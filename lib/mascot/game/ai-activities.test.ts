import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { describe, it } from "node:test";

import { ApiError } from "@/lib/api-client";
import { apiBaseUrl } from "@/lib/api";
import {
  LOST_ITEM_IDS,
  aiErrorCode,
  answerQuiz,
  applyFriendship,
  claimLostItem,
  completeWashTimer,
  getAiSummary,
  greetRoomVisitor,
  readAiSummary,
  readLostItem,
  remainingSeconds,
  startWashTimer,
} from "@/lib/mascot/game/ai-activities-api";
import {
  AI_PERSONAS,
  AI_PERSONA_GENDERS,
  AI_PERSONA_NAMES,
  AI_PERSONA_PORTRAITS,
  companionView,
} from "@/lib/mascot/game/companion";
import { lobbyLook, parseLobbyMessage } from "@/lib/mascot/game/lobby-live";
import { gameDress, type GameLook } from "@/lib/mascot/game/look";
import { mascotStack } from "@/lib/mascot/layers";

const calls: { method: string; path: string; body: string }[] = [];
let reply: (path: string) => Response = () => Response.json({ success: true, data: {} });

// Never restored: a late request must not reach a real network.
globalThis.fetch = (async (input: unknown, init?: RequestInit) => {
  const path = new URL(String(input), apiBaseUrl).pathname;
  calls.push({ method: init?.method ?? "GET", path, body: String(init?.body ?? "") });
  return reply(path);
}) as typeof fetch;

const ok = (data: unknown) => () => Response.json({ success: true, data });
const fail = (status: number, error: Record<string, unknown>) => () =>
  Response.json({ success: false, error }, { status });

const companion = (persona: string, level = 1) => ({
  persona,
  name: AI_PERSONA_NAMES[persona as keyof typeof AI_PERSONA_NAMES],
  gender: AI_PERSONA_GENDERS[persona as keyof typeof AI_PERSONA_GENDERS],
  look: { outfit: "outfit_hoodie", hair: "hair_high_pony", accessory: "" },
  level,
  points: level * 10,
  next_level_points: level >= 5 ? null : 80,
  daily_points: 5,
  daily_points_cap: 30,
  today_story: `story of ${persona}`,
  milestones: [
    { level: 2, points: 30, coins: 10, unlocked: level >= 2 },
    { level: 3, points: 80, coins: 15, unlocked: level >= 3 },
  ],
});

const friendship = {
  persona: "be_gio",
  name: "Bé Gió",
  level: 3,
  points: 82,
  points_added: 10,
  next_level_points: 160,
  daily_points: 15,
  daily_points_cap: 30,
  leveled_up: true,
  new_level: 3,
  milestone_coins_awarded: 15,
};

const summaryBody = {
  day: "2026-12-26",
  coin_balance: 128,
  wash_timer: { target_seconds: 60, min_seconds: 55, reward_coins: 5, daily_reward_claimed: false },
  companions: [...AI_PERSONAS].reverse().map((persona, i) => companion(persona, (i % 5) + 1)),
  quiz: {
    day: "2026-12-26",
    question_id: "q1",
    host_persona: "be_cam",
    host_name: "Bé Cam",
    prompt: "SPF?",
    options: [{ id: "a", label: "30" }, { id: "b", label: "0" }],
    answered: false,
  },
  lost_item: {
    day: "2026-12-26",
    item_id: "lip_balm",
    item_name: "son dưỡng",
    owner_persona: "be_mam",
    owner_name: "Bé Mầm",
    hint: "gần đài phun nước",
    x: 0.4,
    y: 0.6,
    claimed: false,
  },
  room_visitor: {
    day: "2026-12-26",
    persona: "be_gio",
    name: "Bé Gió",
    gender: "male",
    look: { outfit: "outfit_boy_tee", hair: "hair_boy_short", accessory: "accessory_blue_headband" },
    level: 2,
    greeting: "Chào bạn!",
    greeted_today: false,
  },
};

describe("AI activities payloads", () => {
  it("keys all six companions by persona, whatever order the server sends", () => {
    const summary = readAiSummary(summaryBody)!;
    assert.deepEqual(Object.keys(summary.companions).sort(), [...AI_PERSONAS].sort());
    for (const persona of AI_PERSONAS) {
      assert.equal(summary.companions[persona]?.todayStory, `story of ${persona}`);
      assert.equal(summary.companions[persona]?.name, AI_PERSONA_NAMES[persona]);
    }
    assert.equal(summary.quiz?.hostPersona, "be_cam");
    assert.equal(summary.roomVisitor?.gender, "male");
    assert.equal(summary.roomVisitor?.look.clip, "accessory_blue_headband");
  });

  it("drops a lost item it cannot draw and keeps coordinates on the map", () => {
    for (const id of LOST_ITEM_IDS) {
      assert.ok(readLostItem({ item_id: id, x: 0.5, y: 0.5 }), id);
      assert.ok(existsSync(`public/mascot/lost/${id}.svg`), id);
    }
    assert.equal(readLostItem({ item_id: "rubber_duck", x: 0.5, y: 0.5 }), null);
    assert.equal(readLostItem({ item_id: "lip_balm", x: "0.5", y: 0.5 }), null);
    assert.deepEqual(
      [readLostItem({ item_id: "lip_balm", x: 3, y: -1 })?.x, readLostItem({ item_id: "lip_balm", x: 3, y: -1 })?.y],
      [1, 0],
    );
  });

  it("applies friendship to the right companion and unlocks its milestones", () => {
    const before = readAiSummary(summaryBody)!.companions;
    const after = applyFriendship(before, {
      persona: "be_gio",
      name: "Bé Gió",
      level: 5,
      points: 300,
      pointsAdded: 10,
      nextLevelPoints: null,
      dailyPoints: 30,
      dailyPointsCap: 30,
      leveledUp: true,
      newLevel: 5,
      milestoneCoinsAwarded: 30,
    });
    assert.equal(after.be_gio?.level, 5);
    assert.ok(after.be_gio?.milestones.every((step) => step.unlocked));
    assert.equal(after.be_may, before.be_may);
  });

  it("calls the contract paths and bodies", async () => {
    calls.length = 0;
    reply = ok(summaryBody);
    await getAiSummary();
    reply = ok({ selected_index: 1, correct: false, correct_index: 0, explanation: "x", coins_awarded: 3, coin_balance: 131, friendship });
    const answered = await answerQuiz(1);
    assert.equal(answered.coinsAwarded, 3);
    assert.equal(answered.friendship?.milestoneCoinsAwarded, 15);
    reply = ok({ coins_awarded: 5, coin_balance: 136, already_claimed: false, reply_message: "cảm ơn", owner_name: "Bé Mầm" });
    await claimLostItem();
    reply = ok({
      session_id: "s1",
      persona: "be_suong",
      persona_name: "Bé Sương",
      target_seconds: 60,
      min_seconds: 55,
      coaching_lines: [{ at_second: 20, text: "b" }, { at_second: 0, text: "a" }],
    });
    const session = await startWashTimer("be_suong");
    assert.deepEqual(session.coachingLines.map((line) => line.text), ["a", "b"]);
    reply = ok({ persona: "be_suong", completed: true, coins_awarded: 0, coin_balance: 136, reply_message: "sạch" });
    await completeWashTimer("s1");
    reply = ok({ persona: "be_gio", already_greeted: false, reply_message: "hi", coins_awarded: 15, coin_balance: 151, friendship });
    const greeted = await greetRoomVisitor();
    assert.equal(greeted.coinsAwarded, 15);

    const base = "/api/v1/mascot/ai-activities";
    assert.deepEqual(
      calls.map((call) => [call.method, call.path, call.body]),
      [
        ["GET", base, ""],
        ["POST", `${base}/quiz/answer`, '{"option_index":1}'],
        ["POST", `${base}/lost-item/claim`, ""],
        ["POST", `${base}/wash-timer/start`, '{"persona":"be_suong"}'],
        ["POST", `${base}/wash-timer/complete`, '{"session_id":"s1"}'],
        ["POST", `${base}/room-visitor/greet`, ""],
      ],
    );
  });

  it("branches on error.code and reads the seconds left", async () => {
    reply = fail(400, { code: "too_early", message: "wait", remaining_seconds: 7 });
    const early = await completeWashTimer("s1").catch((err: unknown) => err);
    assert.ok(early instanceof ApiError);
    assert.equal(aiErrorCode(early), "too_early");
    assert.equal(remainingSeconds(early), 7);
    reply = fail(409, { code: "already_answered", message: "done" });
    assert.equal(aiErrorCode(await answerQuiz(0).catch((err: unknown) => err)), "already_answered");
  });
});

describe("the six companions and the male art", () => {
  it("has Bé Gió and Bé Mầm as the two boys", () => {
    assert.deepEqual([...AI_PERSONAS], ["be_may", "be_gio", "be_cam", "be_mam", "be_tra", "be_suong"]);
    assert.deepEqual(
      AI_PERSONAS.filter((persona) => AI_PERSONA_GENDERS[persona] === "male"),
      ["be_gio", "be_mam"],
    );
  });

  const files = (look: GameLook, gender: "male" | "female") =>
    mascotStack(companionView(gender), { locale: "vi", dress: gameDress(look), crowd: true }).map(
      (layer) => layer.src.split("?")[0]!,
    );

  it("draws every boy hair, outfit, and the blue headband as sent", () => {
    for (const outfit of ["outfit_boy_tee", "outfit_boy_hoodie", "outfit_boy_pajamas"]) {
      for (const hair of ["hair_boy_short", "hair_boy_parted"]) {
        const srcs = files(lobbyLook(outfit, hair, "accessory_blue_headband"), "male");
        const wanted = [
          `/mascot/outfits/${outfit}.svg`,
          `/mascot/hair/${hair}.svg`,
          "/mascot/accessory/accessory_blue_headband.svg",
        ];
        for (const src of wanted) {
          assert.ok(srcs.some((found) => found.endsWith(src)), `${src} in ${srcs.join(" ")}`);
          assert.ok(existsSync(`public${src}`), src);
        }
        assert.equal(srcs.some((src) => src.includes("ribbon") || src.includes("pink_headband")), false);
      }
    }
    for (const persona of ["be_gio", "be_mam"] as const) {
      const look = AI_PERSONA_PORTRAITS[persona];
      const srcs = files(look, AI_PERSONA_GENDERS[persona]);
      assert.ok(srcs.some((src) => src.endsWith(`/${look.outfit}.svg`)));
      assert.ok(srcs.some((src) => src.endsWith(`/${look.hair}.svg`)));
    }
  });

  it("keeps the player's own Nam on the default boy art", () => {
    const srcs = files({ outfit: "outfit_pajamas", hair: "hair_sleep_buns", clip: "accessory_pink_headband" }, "male");
    assert.ok(srcs.some((src) => src.endsWith("/hair/hair_boy_short.svg")));
    assert.equal(srcs.some((src) => src.includes("/accessory/")), false);
  });

  it("has sleeve art for every boy outfit", () => {
    for (const id of ["boy_tee", "boy_hoodie", "boy_pajamas"]) {
      for (const pose of ["arm_wave_right", "arms_up", "arm_chin"]) {
        assert.ok(existsSync(`public/mascot/outfits/${pose}__${id}.svg`), `${pose}__${id}`);
      }
    }
  });
});

describe("the lobby's ai_friendship frame", () => {
  it("is read, and ignored without a persona or level", () => {
    const frame = parseLobbyMessage(
      JSON.stringify({
        v: 1,
        channel: "lobby",
        op: "ai_friendship",
        from: "maymaymaymay",
        name: "Bé Mây",
        persona: "be_may",
        points_added: 2,
        points: 30,
        level: 2,
        leveled_up: true,
        milestone_coins_awarded: 10,
        balance: 138,
        vn_date: "2026-12-26",
      }),
    );
    assert.deepEqual(frame, {
      op: "ai_friendship",
      from: "maymaymaymay",
      name: "Bé Mây",
      persona: "be_may",
      pointsAdded: 2,
      points: 30,
      level: 2,
      leveledUp: true,
      milestoneCoinsAwarded: 10,
      balance: 138,
    });
    assert.deepEqual(parseLobbyMessage('{"op":"ai_friendship","level":2}'), { op: "ignore" });
    assert.deepEqual(parseLobbyMessage('{"op":"ai_friendship","persona":"be_may"}'), { op: "ignore" });
  });
});
