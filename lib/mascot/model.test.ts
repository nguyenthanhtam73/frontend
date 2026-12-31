import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

import { mascotAssetPath, mascotAssetUrl } from "@/lib/mascot/asset-url";

import {
  concernBars,
  defaultSnapshot,
  disheveledLevel,
  expiredItemKeys,
  improvedConcerns,
  isSessionComplete,
  itemLook,
  markCount,
  markOpacity,
  missedDayMood,
  missedDaysFromLast,
  MOOD_SHEET,
  moodLayer,
  parseMascot,
  parseSkinMark,
  permanentItem,
  poseForStep,
  resolveBeDaView,
  showFlies,
  streakDotBonus,
} from "./model";
import { facePartSrc, mascotStack } from "./layers";

describe("mood layers", () => {
  it("maps catalog moods and aliases", () => {
    assert.equal(moodLayer("sleepy"), "sleepy");
    assert.equal(moodLayer("sad"), "sad_pillow");
    assert.equal(moodLayer("grumpy"), "pouty_arms_crossed");
    assert.equal(moodLayer("worried"), "acne");
    assert.equal(moodLayer("waiting_door_sign"), "waiting_door_sign");
  });

  it("falls back when the mood is unknown", () => {
    assert.equal(moodLayer("dragon_mode"), "normal");
    assert.equal(moodLayer(""), "normal");
    assert.equal(moodLayer(undefined), "normal");
  });
});

describe("missed-day scale", () => {
  const SCHEDULE = [
    { day: 1, mood: "normal", level: 0, sign: "comeBack", flies: false },
    { day: 2, mood: "sleepy", level: 0, sign: "comeBack", flies: false },
    { day: 3, mood: "sad_pillow", level: 0, sign: "comeBack", flies: false },
    { day: 4, mood: "pouty_arms_crossed", level: 1, sign: "comeBack", flies: false },
    { day: 5, mood: "pouty_arms_crossed", level: 1, sign: "comeBack", flies: false },
    { day: 6, mood: "back_turned", level: 1, sign: "comeBack", flies: false },
    { day: 7, mood: "back_turned", level: 1, sign: "comeBack", flies: false },
    { day: 8, mood: "note_on_mirror", level: 2, sign: "comeBack", flies: false },
    { day: 9, mood: "note_on_mirror", level: 2, sign: "comeBack", flies: false },
    { day: 10, mood: "pot_on_head_corner", level: 3, sign: "comeBack", flies: false },
    { day: 11, mood: "pot_on_head_corner", level: 3, sign: "comeBack", flies: false },
    { day: 12, mood: "suitcase_leaving", level: 3, sign: "comeBack", flies: false },
    { day: 13, mood: "waiting_door_sign", level: 3, sign: "comeBack", flies: false },
    { day: 14, mood: "waiting_door_sign", level: 2, sign: "abandoned", flies: false },
    { day: 60, mood: "waiting_door_sign", level: 2, sign: "abandoned", flies: false },
  ] as const;

  function missed(day: number) {
    return resolveBeDaView({
      snapshot: { ...defaultSnapshot(), missedDays: day, isDefault: false },
      missedDays: day,
      sessionHappy: false,
      locale: "vi",
    });
  }

  it("follows the 10-stage schedule", () => {
    for (const row of SCHEDULE) {
      const view = missed(row.day);
      assert.equal(missedDayMood(row.day), row.mood, `mood day ${row.day}`);
      assert.equal(view.mood, row.mood, `view mood day ${row.day}`);
      assert.equal(view.disheveled, row.level, `level day ${row.day}`);
      assert.equal(disheveledLevel(row.day, row.mood), row.level, `disheveledLevel day ${row.day}`);
      assert.equal(view.sign, row.sign, `sign day ${row.day}`);
      assert.equal(view.flies, row.flies, `flies day ${row.day}`);
      assert.equal(showFlies(row.day, row.mood), row.flies, `showFlies day ${row.day}`);
    }
    assert.equal(missed(13).lineKey, "waiting_door_sign");
    assert.equal(missed(14).lineKey, "waiting_door_abandoned");
  });

  it("never gets tidier as days pass except the gentle day-14 messy cap", () => {
    for (let day = 1; day < 30; day += 1) {
      if (day === 13) continue;
      assert.ok(missed(day + 1).disheveled >= missed(day).disheveled, `day ${day + 1}`);
    }
    assert.equal(missed(14).disheveled, 2);
    assert.equal(missed(13).disheveled, 3);
  });

  it("lists every stage on the review sheet", () => {
    const stages = MOOD_SHEET.filter((row) => row.mood !== "hug_return");
    assert.deepEqual(
      stages.map((row) => row.missedDays),
      [1, 2, 3, 4, 6, 8, 10, 12, 13, 14],
    );
    for (const row of stages) assert.equal(missedDayMood(row.missedDays), row.mood, row.id);
    assert.equal(new Set(MOOD_SHEET.map((row) => row.id)).size, MOOD_SHEET.length);
  });

  it("clears the overlay and flies on hug_return", () => {
    assert.equal(disheveledLevel(14, "hug_return"), 0);
    assert.equal(disheveledLevel(0, "hug_return"), 0);
    assert.equal(showFlies(14, "hug_return"), false);
  });

  // The API still sends the older day thresholds (sleepy 2–3, sad_pillow 4–5, pouty 6–8,
  // back_turned 9–11, note 12–14, pot 15–17, suitcase 18–20, door 21+) and `messy_level`.
  it("draws the new schedule from missed_days when the API mood is on the old one", () => {
    const old = [
      [1, "normal"], [2, "sleepy"], [4, "sad_pillow"], [6, "pouty_arms_crossed"], [9, "back_turned"],
      [12, "note_on_mirror"], [15, "pot_on_head_corner"], [18, "suitcase_leaving"], [21, "waiting_door_sign"],
    ] as const;
    for (let day = 1; day <= 25; day += 1) {
      const apiMood = [...old].reverse().find(([from]) => day >= from)![1];
      const snapshot = parseMascot({ mood: apiMood, missed_days: day, messy_level: 0, line_vi: "api line" });
      const view = resolveBeDaView({ snapshot, missedDays: snapshot.missedDays, sessionHappy: false, locale: "vi" });
      assert.equal(view.mood, missedDayMood(day), `day ${day}`);
      assert.equal(view.disheveled, missed(day).disheveled, `day ${day}`);
      // The API line is only spoken when its mood is the one on screen.
      assert.equal(view.useServerLine, apiMood === view.mood, `line day ${day}`);
    }
  });
});

describe("pouty arms and the pot", () => {
  function stackFor(day: number, gender: "female" | "male", top = "") {
    const snapshot = { ...defaultSnapshot(), gender, isDefault: false as const };
    snapshot.loadout.top = top;
    return mascotStack(resolveBeDaView({ snapshot, missedDays: day, sessionHappy: false, locale: "vi" }));
  }

  const onDisk = (src: string) => existsSync(join(process.cwd(), "public", mascotAssetPath(src)));

  it("folds the arms in the pajama colour of each character", () => {
    const female = stackFor(4, "female").find((layer) => layer.slot === "arms");
    const male = stackFor(4, "male").find((layer) => layer.slot === "arms");
    assert.equal(female?.src, mascotAssetUrl("/mascot/outfits/arms_crossed__pajamas.svg"));
    assert.equal(male?.src, mascotAssetUrl("/mascot/outfits/arms_crossed__pajamas_boy.svg"));
    assert.ok(onDisk(female!.src) && onDisk(male!.src));
    assert.equal(stackFor(3, "female").some((layer) => layer.slot === "arms"), false);
  });

  it("has folded sleeves for every gift top and drops the chin rest", () => {
    const tops = readdirSync(join(process.cwd(), "public/mascot/gift/top"))
      .filter((name) => name.startsWith("top_"))
      .map((name) => name.replace(/\.svg$/, ""));
    assert.ok(tops.length > 0);
    for (const top of tops) {
      const stack = stackFor(4, "female", top);
      const arms = stack.filter((layer) => layer.slot === "arms");
      assert.equal(arms.length, 1, top);
      assert.ok(onDisk(arms[0]!.src), arms[0]!.src);
      assert.equal(stack.some((layer) => layer.slot === "gift-sleeve"), false, top);
    }
  });

  it("sits the pot over the middle of the head", () => {
    const pot = readFileSync(join(process.cwd(), "public/mascot/props/pot.svg"), "utf8");
    const x = Number(pot.match(/translate\((\d+) \d+\)/)?.[1]);
    const rimCentre = Number(pot.match(/<ellipse cx="(\d+)" cy="28"/)?.[1]);
    assert.equal(x + rimCentre, 110);
  });
});

describe("check-in face and lines", () => {
  it("uses the server line and falls back to happy on an empty payload", () => {
    const fallback = resolveBeDaView({
      snapshot: defaultSnapshot(),
      missedDays: null,
      sessionHappy: false,
      locale: "vi",
    });
    assert.equal(fallback.mood, "happy");
    assert.equal(fallback.useServerLine, false);
    assert.equal(fallback.lineKey, "happy");

    const server = resolveBeDaView({
      snapshot: {
        ...defaultSnapshot(),
        mood: "acne",
        lineVi: "Ủa, mụn ai đây?",
        lineEn: "Whose bump is this?",
        isDefault: false,
        missedDays: 0,
      },
      missedDays: 0,
      sessionHappy: false,
      locale: "vi",
    });
    assert.equal(server.mood, "acne");
    assert.equal(server.useServerLine, true);
    assert.equal(server.serverLine, "Ủa, mụn ai đây?");
  });

  it("uses the gentle reminder on the first missed day", () => {
    const view = resolveBeDaView({
      snapshot: { ...defaultSnapshot(), mood: "acne", lineVi: "Ủa", isDefault: false, missedDays: 1 },
      missedDays: 1,
      sessionHappy: false,
      locale: "vi",
    });
    assert.equal(view.mood, "normal");
    assert.equal(view.lineKey, "reminder");
    assert.equal(view.useServerLine, false);
  });

  it("turns happy as soon as one session is finished", () => {
    const view = resolveBeDaView({
      snapshot: { ...defaultSnapshot(), mood: "acne", missedDays: 8, isDefault: false },
      missedDays: 8,
      sessionHappy: true,
      locale: "en",
    });
    assert.equal(view.mood, "happy");
    assert.equal(view.lineKey, "happy");
    assert.equal(view.disheveled, 2);
  });

  it("lets hug_return replace the abandoned door so the flies can leave", () => {
    const view = resolveBeDaView({
      snapshot: { ...defaultSnapshot(), mood: "hug_return", missedDays: 14, isDefault: false },
      missedDays: 14,
      sessionHappy: false,
      locale: "vi",
    });
    assert.equal(view.mood, "hug_return");
    assert.equal(view.flies, false);
    assert.equal(view.disheveled, 0);
  });
});

describe("skin marks", () => {
  it("parses stacked marks and keeps every concern", () => {
    const snap = parseMascot({
      loadout: { body: "body_chibi", hair: "hair_sleep_buns", outfit: "outfit_cozy_pajamas", accessory: "", room_items: ["room_moon"] },
      mood: "oily",
      skin_marks: [
        { concern: "acne", level: "heavy" },
        { id: "oily", level: "light" },
        "dark_spot:medium",
      ],
      skin_marks_prev: [{ concern: "acne", level: "heavy" }, { concern: "dry", level: "medium" }],
      line_vi: "Bóng nhẹ thôi mà~",
      line_en: "Just a little shine~",
      last_checkin_at: "2026-11-01T10:00:00Z",
      missed_days: 0,
      routine_today: { am_done: 1, am_total: 3, pm_done: 0, pm_total: 2 },
      last_step_done: "cleanser",
    });
    assert.deepEqual(
      snap.skinMarks.map((mark) => mark.concern),
      ["acne", "oily", "dark_spot"],
    );
    assert.equal(snap.skinMarks[1]?.level, "light");
    assert.deepEqual(
      snap.loadout.accessories.map((item) => item.id),
      ["accessory_pink_headband", "accessory_star_clip"],
    );
    assert.equal(snap.loadout.face, null);
    assert.deepEqual(snap.loadout.roomItems, [{ id: "room_moon", expiresAt: null }]);
    assert.equal(snap.routineToday.amDone, 1);
    assert.equal(parseSkinMark("nope"), null);
    const bars = concernBars(snap.skinMarks, snap.skinMarksPrev);
    assert.equal(bars.find((bar) => bar.concern === "dry")?.improved, true);
    assert.equal(bars.find((bar) => bar.concern === "dry")?.level, null);
    assert.deepEqual(improvedConcerns(snap.skinMarks, snap.skinMarksPrev), ["dry"]);
  });

  it("draws every mark level at full strength", () => {
    assert.equal(markOpacity("light"), 1);
    assert.equal(markOpacity("medium"), 1);
    assert.equal(markOpacity("heavy"), 1);
    assert.ok(markCount("light") < markCount("heavy"));
  });
});

describe("routine ticks", () => {
  it("picks a pose from the step and counts a finished session", () => {
    assert.equal(poseForStep({ category: "spf", title: "Kem chống nắng" }), "spf");
    assert.equal(poseForStep({ category: "other", title: "Sữa rửa mặt" }), "cleanser");
    assert.equal(poseForStep({ title: "Toner" }), "toner");
    assert.equal(isSessionComplete([{ completed: true }, { completed: true }]), true);
    assert.equal(isSessionComplete([{ completed: true }, { completed: false }]), false);
    assert.equal(isSessionComplete([]), false);
    assert.equal(streakDotBonus(true, false), 1);
    assert.equal(streakDotBonus(true, true), 0);
    assert.equal(missedDaysFromLast("2026-11-01", "2026-11-02"), 0);
    assert.equal(missedDaysFromLast("2026-10-12", "2026-11-02"), 20);
  });
});

describe("shop expiry and swappable face", () => {
  const now = Date.parse("2026-11-02T12:00:00Z");

  it("fades in the last day and hides after expiry", () => {
    assert.equal(itemLook(null, now), "full");
    assert.equal(itemLook("2026-11-03T06:00:00Z", now), "fading");
    assert.equal(itemLook("2026-11-04T12:00:00Z", now), "full");
    assert.equal(itemLook("2026-11-02T11:00:00Z", now), "hidden");
  });

  it("drops an expired accessory and names it once", () => {
    const snap = parseMascot({
      loadout: {
        hair: { id: "hair_sleep_buns", expires_at: "2026-11-03T00:00:00Z" },
        face: { id: "face_photo", expires_at: null },
        accessory: { id: "accessory_star_clip", expires_at: "2026-11-01T00:00:00Z" },
      },
      glow_level: 4,
      glow_progress: 0.4,
    });
    assert.equal(snap.loadout.hair.expiresAt, "2026-11-03T00:00:00Z");
    assert.equal(snap.loadout.face?.id, "face_photo");
    assert.deepEqual(expiredItemKeys(snap.loadout, now), ["accessory_star_clip@2026-11-01T00:00:00Z"]);
    const view = resolveBeDaView({
      snapshot: snap,
      missedDays: 0,
      sessionHappy: false,
      locale: "vi",
    });
    const stack = mascotStack(view, { now });
    const hair = stack.find((layer) => layer.slot === "hair");
    const accessory = stack.find((layer) => layer.slot === "accessory");
    const headband = stack.find((layer) => layer.slot === "accessory-headband");
    assert.equal(hair?.src, mascotAssetUrl("/mascot/hair/hair_sleep_buns.svg"));
    assert.equal(hair?.opacity, 0.5);
    assert.equal(accessory, undefined);
    assert.match(headband?.src ?? "", /accessory_pink_headband/);
    assert.equal(facePartSrc("happy", "eyes", "face_photo"), "/mascot/faces/items/face_photo/eyes.svg");
    assert.equal(
      stack.find((layer) => layer.slot === "face-eyes")?.src,
      mascotAssetUrl("/mascot/faces/items/face_photo/eyes.svg"),
    );
    assert.ok(stack.findIndex((layer) => layer.slot === "outfit") < stack.findIndex((layer) => layer.slot === "hair"));
    assert.ok(stack.findIndex((layer) => layer.slot === "hair") < stack.findIndex((layer) => layer.slot === "face-eyes"));
    assert.equal(stack.find((layer) => layer.slot === "outfit")?.src, mascotAssetUrl("/mascot/outfit/outfit_cozy_pajamas.svg"));
  });

  it("falls back to the default hair when a photo hair expires", () => {
    const view = resolveBeDaView({
      snapshot: {
        ...defaultSnapshot(),
        isDefault: false,
        loadout: {
          ...defaultSnapshot().loadout,
          hair: permanentItem("hair_photo"),
        },
      },
      missedDays: 0,
      sessionHappy: false,
      locale: "vi",
    });
    view.loadout.hair = { id: "hair_photo", expiresAt: "2026-11-01T00:00:00Z" };
    const hair = mascotStack(view, { now }).find((layer) => layer.slot === "hair");
    assert.equal(hair?.src, mascotAssetUrl("/mascot/hair/hair_sleep_buns.svg"));
    assert.equal(hair?.opacity, 1);
  });
});
