import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

import type { WirePerson } from "@/lib/mascot/game/lobby-live";
import type { LobbySocketLike } from "@/lib/mascot/game/lobby-socket";
import { RoomConnection } from "@/lib/mascot/game/spa-room-socket";
import {
  applyRoomMessage,
  emptyRoom,
  boardMedals,
  spaSheetHairTopScreen,
  spaSpriteHeadTop,
  spaSpriteHeadTopFromFeet,
  SOLO_NAME_HUG_PX,
  soloNameHug,
  rankCareStreaks,
  readSpaBoard,
  topCareStreak,
  encodeRoomFrame,
  isRoomFull,
  isRoomMissing,
  makeRoomCode,
  normalizeRoomCode,
  parseRoomMessage,
  roomFrameAllowed,
  formatRoomEndDate,
  oneRoomMessage,
  pickActiveRoom,
  readAlreadyInRoom,
  remainingRoomDays,
  roomEndDate,
  roomInviteUrl,
  roomShareChoice,
  sampleSpaGuests,
  seatGuests,
  SPA_SEATS,
  SPA_YOU,
  shouldRetryRoomJoin,
  SPA_ENTRY_TIMEOUT_MS,
  spaEntryPhase,
  spaRoomUiEntryPhase,
  spaMembershipEnds,
  spaHeadCount,
  spaRoomGuests,
  spaRoomOnlineCount,
  spaRoomProblem,
  domImagePaintRect,
  spaTreePotPaintRect,
  SPA_DEFAULT_SPAWN,
  spaCharacterLabel,
  wirePersonLabel,
  SPA_TREE_FOOT_Y,
  shouldCopyInviteLink,
  spaFootScale,
  placeSpaNameLabels,
  shownNameLabelIds,
  SPA_LABEL_FADE_MS,
  SPA_LABEL_MAX_DROP,
  SPA_LABEL_MAX_NUDGE,
  SPA_LABEL_REVEAL_MS,
  SPA_LANDSCAPE_HEIGHT,
  SPA_LANDSCAPE_WIDTH,
  coverSpaRoom,
  spaCameraTarget,
  spaFloorMaxY,
  SPA_NAME_ROOM_PX,
  SPA_NAME_FEET_GAP_PX,
  spaFeetLine,
  spaNameRoom,
  waterPillShift,
  SPA_SELF_SLOT,
  SPA_SLOTS,
  spaMembershipChanged,
  spaStackZ,
  spreadSpaFeet,
  zaloShareUrl,
} from "@/lib/mascot/game/spa-room";
import {
  openSpaRooms,
  readSpaRoom,
  syncSpaRoomsFromMine,
} from "@/lib/mascot/game/spa-room-api";
import { ellipseContains, SPA_BOUNDS, SPA_TREE } from "@/lib/mascot/game/walk";

/** Frame sizes with the pill row's top edge, as measured in the room. */
function room(viewW: number, viewH: number, floorBottom: number) {
  const size = coverSpaRoom(viewW, viewH, viewH - floorBottom);
  return { viewW, viewH, worldW: size.width, worldH: size.height, floorBottom };
}

const PHONE = room(390, 844, 656);
const IPAD = room(820, 1180, 972);
const DESKTOP = room(1440, 900, 692);

const SELF = "k3m8p2q9w4xn";
const OTHER = "a9b8c7d6e5f4";

function person(id: string, nickname: string): WirePerson {
  return {
    id,
    nickname,
    outfit: "outfit_pajamas",
    hair: "hair_sleep_buns",
    accessory: "",
    x: 0.5,
    y: 0.5,
    facing: "right",
    action: "idle",
  };
}

function memoryStorage(seed: Record<string, string> = {}): Storage {
  const data = { ...seed };
  return {
    getItem: (key) => (key in data ? data[key] : null),
    setItem: (key, value) => {
      data[key] = value;
    },
    removeItem: (key) => {
      delete data[key];
    },
    clear: () => {
      for (const key of Object.keys(data)) delete data[key];
    },
    key: (index) => Object.keys(data)[index] ?? null,
    get length() {
      return Object.keys(data).length;
    },
  };
}

describe("spa room sheet chrome", () => {
  const css = readFileSync(
    fileURLToPath(new URL("../../../components/mascot/game/be-da-game.css", import.meta.url)),
    "utf8",
  );
  const shared = readFileSync(
    fileURLToPath(new URL("../../../components/mascot/game/be-da-room-shared.tsx", import.meta.url)),
    "utf8",
  );

  it("locks beda-room-sheet height and shows quest/today skeletons while loading", () => {
    assert.match(css, /\.beda-room-sheet[\s\S]*height:\s*var\(--beda-room-sheet-frame\)/);
    assert.match(shared, /BedaRoomQuestSkeleton/);
    assert.match(shared, /BedaRoomTodaySkeleton/);
    assert.match(css, /\.beda-spa \.beda-zoom button[\s\S]*min-height:\s*44px/);
  });
});

describe("spa character labels", () => {
  it("shows registration-style nicknames without the «Bạn» placeholder", () => {
    assert.equal(spaCharacterLabel(" Chanh Leo ", ""), "Chanh Leo");
    assert.equal(spaCharacterLabel("", "Nguyễn An"), "Nguyễn An");
    assert.equal(wirePersonLabel({ nickname: "Mây", display_name: "Tam" }), "Mây");
    assert.equal(wirePersonLabel({ nickname: "", display_name: "Tam" }), "Tam");
  });
});

describe("spa join spots", () => {
  const slot = (id: string) => {
    const found = SPA_SLOTS.find((item) => item.id === id)!;
    return { x: found.x / SPA_LANDSCAPE_WIDTH, y: found.y / SPA_LANDSCAPE_HEIGHT };
  };

  it("stands newcomers on the room slots and leaves a walk alone", () => {
    const you = "k3m8p2q9w4xn";
    const friend = "a9b8c7d6e5h4";
    const stacked = [
      { id: you, x: 0.5, y: 0.7 },
      { id: friend, x: 0.5, y: 0.7 },
    ];
    const once = spreadSpaFeet(stacked, { selfId: you });
    const again = spreadSpaFeet([...stacked].reverse(), { selfId: you });
    assert.deepEqual(once.get(you), slot(SPA_SELF_SLOT));
    assert.deepEqual(once.get(friend), slot("front-2"));
    assert.deepEqual(once.get(you), again.get(you));
    assert.deepEqual(once.get(friend), again.get(friend));
    const walked = spreadSpaFeet([
      { id: you, x: 0.22, y: 0.7 },
      { id: friend, x: 0.8, y: 0.72 },
    ]);
    assert.deepEqual(walked.get(you), { x: 0.22, y: 0.7 });
    assert.deepEqual(walked.get(friend), { x: 0.8, y: 0.72 });
  });

  it("stands members who walked onto one point side by side, not across the room", () => {
    const spots = [
      ...spreadSpaFeet([
        { id: "p0", x: 0.3, y: 0.72 },
        { id: "p1", x: 0.3, y: 0.72 },
      ]).values(),
    ];
    assert.ok(Math.abs(spots[0]!.x - spots[1]!.x) > 0.08);
    for (const spot of spots) {
      assert.equal(spot.y, 0.72);
      assert.ok(Math.abs(spot.x - 0.3) < 0.06);
    }
  });

  it("gives a full room of eight its own slot each, with Bạn on the self slot", () => {
    const people = Array.from({ length: 8 }, (_, index) => ({ id: `m${index}`, x: 0.5, y: 0.7 }));
    const spots = spreadSpaFeet(people, { selfId: "m5" });
    assert.deepEqual(spots.get("m5"), slot(SPA_SELF_SLOT));
    assert.equal(new Set([...spots.values()].map((spot) => `${spot.x},${spot.y}`)).size, 8);
  });

  it("slides close name pills sideways and hides a pile that still touches", () => {
    assert.equal(SPA_LABEL_REVEAL_MS, 2000);
    assert.equal(SPA_LABEL_FADE_MS, 400);
    assert.ok(SPA_LABEL_MAX_DROP <= 12);
    const clearOf = (
      labels: { id: string; x: number; y: number; w: number; h: number }[],
      shifts: { id: string; drop: number; nudge: number; crowded: boolean }[],
    ) => {
      const byId = new Map(shifts.map((shift) => [shift.id, shift]));
      for (let i = 0; i < labels.length; i += 1) {
        for (let j = i + 1; j < labels.length; j += 1) {
          const a = labels[i]!;
          const b = labels[j]!;
          const as = byId.get(a.id)!;
          const bs = byId.get(b.id)!;
          const aLeft = a.x + as.nudge - a.w / 2;
          const bLeft = b.x + bs.nudge - b.w / 2;
          const clearX = Math.max(aLeft, bLeft) - Math.min(aLeft + a.w, bLeft + b.w);
          const clearY = Math.max(a.y + as.drop, b.y + bs.drop) - Math.min(a.y + as.drop + a.h, b.y + bs.drop + b.h);
          if (clearX < 3.5 && clearY < 3.5) return false;
        }
      }
      return true;
    };
    for (const width of [360, 390]) {
      const mid = width / 2;
      const near = [
        { id: "you", x: mid - 90, y: 420, w: 64, h: 22 },
        { id: "tra-sua", x: mid - 30, y: 424, w: 74, h: 22 },
        { id: "may-hong", x: mid + 30, y: 418, w: 78, h: 22 },
        { id: "oc-que", x: mid + 90, y: 422, w: 64, h: 22 },
      ];
      const shifts = placeSpaNameLabels(near, { bounds: { left: 2, right: width - 2 } });
      assert.equal(shifts.every((shift) => shift.crowded === false), true, `${width} near should spread`);
      assert.equal(clearOf(near, shifts), true, `${width} labels still touch`);
      for (const shift of shifts) {
        assert.ok(Math.abs(shift.nudge) <= SPA_LABEL_MAX_NUDGE, shift.id);
        assert.ok(Math.abs(shift.drop) <= SPA_LABEL_MAX_DROP, `${shift.id} drop ${shift.drop}`);
      }
      assert.deepEqual(shownNameLabelIds(shifts, "you", null), ["you", "tra-sua", "may-hong", "oc-que"]);
    }
    const tight = [
      { id: "you", x: 150, y: 400, w: 64, h: 22 },
      { id: "tra-sua", x: 168, y: 402, w: 74, h: 22 },
      { id: "may-hong", x: 186, y: 398, w: 78, h: 22 },
      { id: "oc-que", x: 204, y: 404, w: 64, h: 22 },
    ];
    const piled = placeSpaNameLabels(tight, { bounds: { left: 2, right: 358 } });
    assert.equal(piled.some((shift) => shift.crowded), true);
    for (const shift of piled) {
      assert.ok(Math.abs(shift.drop) <= SPA_LABEL_MAX_DROP, `column drop ${shift.id} ${shift.drop}`);
      assert.ok(Math.abs(shift.nudge) <= SPA_LABEL_MAX_NUDGE + 1, shift.id);
    }
    assert.deepEqual(shownNameLabelIds(piled, "you", null), ["you"]);
    assert.deepEqual(shownNameLabelIds(piled, "you", "tra-sua"), ["you", "tra-sua"]);
    const pair = tight.filter((label) => label.id === "you" || label.id === "tra-sua");
    const shown = placeSpaNameLabels(pair);
    assert.equal(shown.every((shift) => shift.crowded === false), true);
    assert.equal(clearOf(pair, shown), true);
    const far = [
      { id: "you", x: 40, y: 200, w: 64, h: 22 },
      { id: "tra-sua", x: 160, y: 200, w: 74, h: 22 },
      { id: "may-hong", x: 280, y: 206, w: 78, h: 22 },
      { id: "oc-que", x: 400, y: 198, w: 64, h: 22 },
    ];
    const apart = placeSpaNameLabels(far);
    assert.deepEqual(
      apart.map((shift) => shift.crowded),
      [false, false, false, false],
    );
    assert.ok(apart.every((shift) => shift.nudge === 0 && shift.drop === 0));
    assert.deepEqual(shownNameLabelIds(apart, "you", "tra-sua"), ["you", "tra-sua", "may-hong", "oc-que"]);
  });

  it("covers every frame with the wide plate, so no side bars show", () => {
    assert.equal(SPA_LANDSCAPE_WIDTH, 1600);
    assert.equal(SPA_LANDSCAPE_HEIGHT, 1000);
    for (const [viewW, viewH] of [
      [390, 844],
      [820, 1180],
      [1180, 820],
      [1440, 900],
      [2560, 1080],
      [360, 640],
    ] as const) {
      const size = coverSpaRoom(viewW, viewH, 210);
      assert.ok(size.width >= viewW - 1e-6 && size.height >= viewH - 1e-6, `${viewW}x${viewH}`);
      assert.ok(Math.abs(size.width / size.height - 1.6) < 1e-9);
    }
    assert.deepEqual(coverSpaRoom(390, 844, 188), { width: 844 * 1.6, height: 844 });
    assert.ok(coverSpaRoom(360, 640, 188).height > 640);
    assert.deepEqual(coverSpaRoom(0, 400), { width: 0, height: 0 });
  });

  it("keeps the front row and its name tags above the pill row", () => {
    for (const frame of [PHONE, IPAD, DESKTOP, room(360, 640, 452), room(1180, 820, 612)]) {
      const camera = spaCameraTarget(frame, slot(SPA_SELF_SLOT), 1);
      for (const item of SPA_SLOTS) {
        const feet = camera.y + slot(item.id).y * frame.worldH;
        assert.ok(feet + SPA_NAME_ROOM_PX <= frame.floorBottom + 1, `${frame.viewW} ${item.id}`);
      }
      const max = spaFloorMaxY(frame);
      assert.ok(max >= slot(SPA_SELF_SLOT).y && max <= SPA_BOUNDS.maxY);
    }
  });

  it("hangs a name under the shoes and their shadow, clear of the pill row", () => {
    const art = { bottom: 800, height: 200 };
    assert.ok(Math.abs(spaFeetLine(art) - 800 - 200 * (0.175 + 0.036)) < 1e-9);
    assert.equal(spaNameRoom(0, 22), SPA_NAME_ROOM_PX);
    for (const [viewW, viewH, floorBottom] of [
      [390, 844, 656],
      [820, 1180, 972],
    ] as const) {
      const size = coverSpaRoom(viewW, viewH, viewH - floorBottom, 22);
      const nameRoom = spaNameRoom(size.width, 22);
      const frame = { viewW, viewH, worldW: size.width, worldH: size.height, floorBottom, nameRoom };
      const camera = spaCameraTarget(frame, slot(SPA_SELF_SLOT), 1);
      const foot = camera.y + spaFloorMaxY(frame) * frame.worldH;
      // `.beda-name-slot` puts the art box 12px above the foot point.
      const artHeight = size.width * 0.11 * (250 / 220);
      const tagTop = spaFeetLine({ bottom: foot - 12, height: artHeight }) + SPA_NAME_FEET_GAP_PX;
      assert.ok(tagTop + 22 <= floorBottom, `${viewW}: ${tagTop}`);
    }
  });

  it("moves the water pill, never the name, when the two collide", () => {
    const area = { left: 0, top: 0, right: 390, bottom: 650 };
    const pill = { left: 150, top: 600, right: 250, bottom: 622 };
    assert.deepEqual(waterPillShift(pill, [], area), { x: 0, y: 0 });
    assert.deepEqual(waterPillShift(pill, [{ left: 230, top: 610, right: 300, bottom: 632 }], area), { x: -24, y: 0 });
    const move = waterPillShift(pill, [{ left: 160, top: 590, right: 240, bottom: 612 }], area);
    assert.deepEqual(move, { x: 0, y: 16 });
  });

  it("opens centered on Bạn and never pans past a wall", () => {
    for (const frame of [PHONE, IPAD]) {
      const mine = slot(SPA_SELF_SLOT);
      const camera = spaCameraTarget(frame, mine, 1);
      assert.ok(Math.abs(camera.x + mine.x * frame.worldW - frame.viewW / 2) < 1e-6);
      assert.equal(camera.y, 0);
      assert.equal(spaCameraTarget(frame, { x: 0, y: 0.7 }, 1).x, 0);
      assert.equal(spaCameraTarget(frame, { x: 1, y: 0.7 }, 1).x, frame.viewW - frame.worldW);
      assert.equal(spaCameraTarget(frame, { x: 0.5, y: SPA_BOUNDS.minY }, 1).y, 0);
    }
  });

  it("follows Bạn up and down only once zoomed in", () => {
    const high = spaCameraTarget(PHONE, { x: 0.5, y: SPA_BOUNDS.minY }, 2);
    const low = spaCameraTarget(PHONE, { x: 0.5, y: SPA_BOUNDS.maxY }, 2);
    assert.ok(high.y > low.y);
    assert.ok(low.y >= PHONE.viewH - PHONE.worldH * 2);
  });

  it("measures the painted pot and copies an invite only when sharing failed", () => {
    assert.equal(spaFootScale(0.2), 1);
    assert.equal(spaFootScale(0.95), 1);
    const paint = domImagePaintRect({
      getBoundingClientRect: () => ({ left: 10, top: 20, width: 100, height: 80, right: 110, bottom: 100 } as DOMRect),
      naturalWidth: 50,
      naturalHeight: 100,
    });
    assert.ok(Math.abs(paint.width - 40) < 0.01 && Math.abs(paint.height - 80) < 0.01);
    assert.ok(Math.abs(paint.left - 40) < 0.01);
    const pot = spaTreePotPaintRect({
      getBoundingClientRect: () =>
        ({ left: 0, top: 0, width: 200, height: 260, right: 200, bottom: 260 } as DOMRect),
      naturalWidth: 200,
      naturalHeight: 260,
    });
    assert.ok(Math.abs(pot.width - 120) < 0.01);
    assert.ok(Math.abs(pot.top - 170) < 0.01);
    assert.equal(shouldCopyInviteLink(true, null), false);
    assert.equal(shouldCopyInviteLink(false, "AbortError"), false);
    assert.equal(shouldCopyInviteLink(false, null), true);
    assert.equal(shouldCopyInviteLink(false, "failed"), true);
  });

  it("restores a reparented tree status pill before the watering sheet opens", () => {
    const motionSrc = readFileSync(
      fileURLToPath(new URL("../../../components/mascot/game/use-lobby-motion.ts", import.meta.url)),
      "utf8",
    );
    const treeSrc = readFileSync(
      fileURLToPath(new URL("../../../components/mascot/game/be-da-room-tree.tsx", import.meta.url)),
      "utf8",
    );
    assert.match(motionSrc, /treeSheetOpen[\s\S]*restoreTreeStatusPill/);
    assert.match(treeSrc, /restoreTreeStatusBeforeOpen/);
    assert.match(treeSrc, /data-hidden/);
    assert.match(treeSrc, /BedaRoomPopupErrorBoundary/);
  });

  it("keeps every slot clear of the pot and spawns Bạn on the self slot", () => {
    assert.equal(spaStackZ(SPA_TREE_FOOT_Y), 735);
    assert.deepEqual(SPA_DEFAULT_SPAWN, slot(SPA_SELF_SLOT));
    for (const item of SPA_SLOTS) {
      assert.equal(ellipseContains(slot(item.id), SPA_TREE), false, item.id);
      assert.ok(Math.abs(item.x - SPA_TREE.x * SPA_LANDSCAPE_WIDTH) >= 145, item.id);
    }
  });

  it("tells a membership change from a gesture", () => {
    assert.equal(spaMembershipChanged({ upserts: [{ id: "new" }], left: [], events: [] }, new Set(["old"])), true);
    assert.equal(spaMembershipChanged({ upserts: [], left: ["old"], events: [] }, new Set(["old"])), true);
    assert.equal(
      spaMembershipChanged({ upserts: [{ id: "old" }], left: [], events: [{ op: "wave" }] }, new Set(["old"])),
      false,
    );
  });

  it("treats a missing entry flag as the open room shell", () => {
    assert.equal(spaRoomUiEntryPhase(undefined), "room");
    assert.equal(spaRoomUiEntryPhase("loading"), "loading");
  });

  it("keeps the sample cast off a real room code and times out the wait", () => {
    assert.equal(SPA_ENTRY_TIMEOUT_MS, 10_000);
    assert.equal(spaEntryPhase({ live: false, timedOut: false, notice: null }), "loading");
    assert.equal(spaEntryPhase({ live: false, timedOut: true, notice: null }), "error");
    assert.equal(spaEntryPhase({ live: false, timedOut: false, notice: "offline" }), "error");
    assert.equal(spaEntryPhase({ live: true, timedOut: true, notice: "offline" }), "room");
    assert.equal(spaEntryPhase({ live: false, timedOut: false, notice: "rate" }), "error");
    const waiting = spaRoomGuests({
      code: "DA7K2M",
      live: false,
      notice: null,
      previewCount: null,
      people: [],
      selfId: null,
      hidden: new Set(),
    });
    assert.deepEqual(waiting, []);
    const names = spaRoomGuests({
      code: null,
      live: false,
      notice: null,
      previewCount: null,
      people: [],
      selfId: null,
      hidden: new Set(),
    }).map((guest) => guest.nickname);
    assert.ok(names.includes("Trà Sữa"));
    assert.ok(names.includes("Mây Hồng"));
  });

  it("keeps the room when the connection drops after entering", () => {
    assert.equal(
      spaEntryPhase({ live: false, entered: true, timedOut: true, notice: "offline" }),
      "room",
    );
    assert.equal(
      spaEntryPhase({ live: false, entered: false, timedOut: true, notice: null }),
      "error",
    );
  });

  it("does not end membership on retry or unmount", () => {
    assert.equal(spaMembershipEnds("retry"), false);
    assert.equal(spaMembershipEnds("unmount"), false);
    assert.equal(spaMembershipEnds("explicit"), true);
  });
});

describe("spa room list", () => {
  const row = (code: string, endsAt: string | null = null, createdAt: string | null = null) =>
    readSpaRoom({
      code,
      cap: 8,
      member_count: 1,
      joined: true,
      ends_at: endsAt,
      created_at: createdAt,
    })!;

  const now = Date.parse("2026-11-10T03:00:00.000Z");

  it("drops ended rooms, prunes storage, and shows at most one lobby chip", () => {
    const storage = memoryStorage({ "beda-spa-rooms": JSON.stringify(["2W8BX8", "JJL564", "DA7K2M"]) });
    const rooms = [
      row("CU4P8R", "2026-10-01T03:00:00.000Z"),
      row("AB3DEF", "2026-10-05T03:00:00.000Z"),
      row("DA7K2M", "2026-11-15T03:00:00.000Z"),
      row("BE3N9Q", "2026-12-01T03:00:00.000Z"),
    ];
    assert.deepEqual(
      openSpaRooms(rooms, now).map((room) => room.code),
      ["DA7K2M", "BE3N9Q"],
    );
    assert.deepEqual(syncSpaRoomsFromMine(storage, rooms, now), ["BE3N9Q"]);
    assert.equal(storage.getItem("beda-spa-rooms"), JSON.stringify(["DA7K2M", "BE3N9Q"]));
  });

  it("clears storage when /mine returns none", () => {
    const storage = memoryStorage({ "beda-spa-rooms": JSON.stringify(["2W8BX8", "JJL564"]) });
    assert.deepEqual(syncSpaRoomsFromMine(storage, [], now), []);
    assert.equal(storage.getItem("beda-spa-rooms"), JSON.stringify([]));
  });

  it("returns no lobby chips when every room has ended", () => {
    const storage = memoryStorage({ "beda-spa-rooms": JSON.stringify(["BE3N9Q"]) });
    const rooms = [row("BE3N9Q", "2026-10-01T03:00:00.000Z")];
    assert.deepEqual(syncSpaRoomsFromMine(storage, rooms, now), []);
    assert.equal(storage.getItem("beda-spa-rooms"), JSON.stringify([]));
  });
});

describe("spa room HTTP errors", () => {
  it("maps the live room codes and statuses", () => {
    assert.equal(spaRoomProblem(409, "room_full"), "full");
    assert.equal(spaRoomProblem(409, "too_many_rooms"), "too-many");
    assert.equal(spaRoomProblem(409, "already_in_room"), "already-in");
    assert.equal(spaRoomProblem(409, "already_in_a_room"), "already-in");
    assert.equal(spaRoomProblem(409, "room_ended"), "ended");
    assert.equal(spaRoomProblem(null, "room_ended"), "ended");
    assert.equal(spaRoomProblem(409, null), "too-many");
    assert.equal(spaRoomProblem(429, "rate_limited"), "rate");
    assert.equal(spaRoomProblem(404, "room_not_found"), "missing");
    assert.equal(spaRoomProblem(404, null), "missing");
    assert.equal(spaRoomProblem(400, "bad_code"), "bad-code");
    assert.equal(spaRoomProblem(null, "not_a_member"), "member");
    assert.equal(spaRoomProblem(null, "not_joined"), "member");
    assert.equal(spaRoomProblem(null, "not_available"), null);
    assert.equal(shouldRetryRoomJoin("not_a_member", false), true);
    assert.equal(shouldRetryRoomJoin("not_joined", false), true);
    assert.equal(shouldRetryRoomJoin("not_a_member", true), false);
    assert.equal(shouldRetryRoomJoin("room_full", false), false);
  });

  it("reads the room JSON the handler returns", () => {
    const room = readSpaRoom({
      code: "da7k2m",
      cap: 8,
      member_count: 3,
      joined: true,
      owner: false,
      invite_url: "https://dadiary.vn/be-da/phong/DA7K2M",
    });
    assert.equal(room?.code, "DA7K2M");
    assert.equal(room?.memberCount, 3);
    assert.equal(room?.joined, true);
    assert.equal(room?.cap, 8);
    assert.equal(room?.name, "");
    assert.equal(room?.endsAt, null);
    assert.equal(readSpaRoom({ member_count: 1 }), null);
  });

  it("keeps one room for 8 days and reads a 409 already_in_room", () => {
    const created = "2026-11-07T03:00:00.000Z";
    const end = roomEndDate({ createdAt: created });
    assert.equal(end?.toISOString(), "2026-11-15T03:00:00.000Z");
    assert.equal(remainingRoomDays(end!, new Date(created)), 8);
    assert.equal(remainingRoomDays(end!, new Date("2026-11-12T03:00:00.000Z")), 3);
    assert.equal(remainingRoomDays(end!, new Date("2026-11-15T03:00:00.000Z")), 0);
    assert.equal(formatRoomEndDate(end!, "vi"), "15/11/2026");
    assert.match(formatRoomEndDate(end!, "en"), /November 15, 2026/);
    assert.equal(
      oneRoomMessage("DA7K2M", "15/11/2026", "vi"),
      "Bạn đang ở phòng DA7K2M. Mỗi người chỉ ở 1 phòng thôi, phòng kết thúc ngày 15/11/2026 rồi bạn tạo hoặc vào phòng mới nhé.",
    );
    assert.match(oneRoomMessage("DA7K2M", "November 15, 2026", "en"), /1 room/);
    const lock = readAlreadyInRoom({
      success: false,
      error: {
        code: "already_in_room",
        message: "already in a room",
        room: { code: "da7k2m", name: "Phòng trà", ends_at: "2026-11-15T03:00:00.000Z" },
      },
    });
    assert.equal(lock?.code, "DA7K2M");
    assert.equal(lock?.name, "Phòng trà");
    assert.equal(lock?.endsAt, "2026-11-15T03:00:00.000Z");
    const flat = readAlreadyInRoom({
      error: { code: "already_in_room", room_code: "BE3N9Q", ends_at: "2026-11-20T03:00:00.000Z" },
    });
    assert.equal(flat?.code, "BE3N9Q");
    assert.equal(readAlreadyInRoom({ error: { code: "room_full", room_code: "DA7K2M" } }), null);
    const withCreated = readSpaRoom({
      code: "DA7K2M",
      cap: 8,
      member_count: 1,
      created_at: created,
    });
    assert.equal(withCreated?.endsAt, "2026-11-15T03:00:00.000Z");
    assert.equal(
      pickActiveRoom([
        { code: "OLDROOM", createdAt: "2026-10-01T03:00:00.000Z" },
        { code: "DA7K2M", name: "Phòng trà", endsAt: "2026-11-15T03:00:00.000Z" },
      ], Date.parse("2026-11-10T03:00:00.000Z"))?.code,
      "DA7K2M",
    );
    assert.equal(
      pickActiveRoom([{ code: "DA7K2M", endsAt: "2026-11-01T03:00:00.000Z" }], Date.parse("2026-11-10T03:00:00.000Z")),
      null,
    );
    assert.equal(roomShareChoice(true, true), "zalo");
    assert.equal(roomShareChoice(false, true), "web-share");
    assert.equal(roomShareChoice(false, false), "zalo-link");
  });
});

describe("spa room code", () => {
  it("keeps a 6-letter code and the dadiary invite link", () => {
    assert.equal(normalizeRoomCode(" da7k2m "), "DA7K2M");
    assert.equal(normalizeRoomCode("DA7K2"), null);
    assert.equal(normalizeRoomCode("DA7K2O"), null);
    assert.equal(normalizeRoomCode("DA7K20"), null);
    assert.equal(makeRoomCode(() => 0), "AAAAAA");
    assert.equal(roomInviteUrl("DA7K2M"), "https://dadiary.vn/be-da/phong/DA7K2M");
    assert.equal(
      zaloShareUrl(roomInviteUrl("DA7K2M")),
      "https://zalo.me/share?url=https%3A%2F%2Fdadiary.vn%2Fbe-da%2Fphong%2FDA7K2M",
    );
  });
});

describe("spa room seats", () => {
  it("keeps seven friend seats on the floor, the ones beside Bạn first", () => {
    assert.equal(SPA_SLOTS.length, 8);
    assert.equal(SPA_SEATS.length, 7);
    for (const seat of SPA_SEATS) {
      assert.ok(seat.x / 100 >= SPA_BOUNDS.minX && seat.x / 100 <= SPA_BOUNDS.maxX, seat.id);
      assert.ok(seat.y / 100 >= SPA_BOUNDS.minY && seat.y / 100 <= SPA_BOUNDS.maxY, seat.id);
    }
    assert.deepEqual(
      SPA_SEATS.slice(0, 2).map((seat) => seat.id),
      ["front-2", "back-3"],
    );
    assert.equal(
      SPA_SEATS.some((seat) => Math.abs(seat.x - SPA_YOU.x) < 1e-9 && Math.abs(seat.y - SPA_YOU.y) < 1e-9),
      false,
    );
  });

  it("sits the sample friends on the mockup seats and leaves three open", () => {
    const guests = sampleSpaGuests(new Set());
    assert.deepEqual(
      guests.map((guest) => guest.nickname),
      ["Trà Sữa", "Mây Hồng", "Ốc Quế", "Bánh Flan"],
    );
    assert.deepEqual(
      guests.map((guest) => guest.seat),
      ["front-2", "back-3", "front-4", "back-2"],
    );
    const hidden = sampleSpaGuests(new Set(["tra-sua"]));
    assert.deepEqual(
      hidden.map((guest) => guest.seat),
      ["back-3", "front-4", "back-2"],
    );
    assert.equal(spaHeadCount({ live: false, notice: null, serverCount: 0, visibleGuests: 4 }), 5);
    assert.equal(spaHeadCount({ live: false, notice: "missing", serverCount: 0, visibleGuests: 0 }), 1);
    assert.equal(spaHeadCount({ live: true, notice: "full", serverCount: 8, visibleGuests: 7 }), 8);
    assert.equal(
      spaHeadCount({ live: true, notice: null, serverCount: 1, visibleGuests: 0, memberCount: 2 }),
      2,
    );
    assert.equal(spaRoomOnlineCount(1), 1);
    assert.equal(spaRoomOnlineCount(2), 2);
    assert.equal(spaRoomOnlineCount(0), null);
    assert.equal(spaRoomOnlineCount(null), null);
  });

  it("stands guests on their x/y and seats only people who have none yet", () => {
    const seated = seatGuests(
      [
        { ...person(OTHER, "Mây Hồng"), placed: false },
        person(SELF, "Bé Da 4821"),
        { ...person("b7n6m5k4j3h2", "Ốc Quế"), x: 0.22, y: 0.79, facing: "left", placed: true },
      ],
      SELF,
      new Set(),
    );
    assert.equal(seated.some((guest) => guest.id === SELF), false);
    assert.equal(seated.length, 2);
    const waiting = seated.find((guest) => guest.id === OTHER);
    assert.equal(waiting?.seat, "front-2");
    assert.equal(waiting?.x, null);
    assert.equal(waiting?.y, null);
    const walking = seated.find((guest) => guest.id === "b7n6m5k4j3h2");
    assert.equal(walking?.seat, null);
    assert.equal(walking?.x, 0.22);
    assert.equal(walking?.y, 0.79);
    assert.equal(walking?.facing, "left");
  });
});

describe("spa seats beside a walked friend", () => {
  it("fills a seat someone is standing next to last", () => {
    const waiting = (id: string) => ({ ...person(id, id), placed: false });
    const front2 = SPA_SEATS[0]!;
    const walked = { ...person("walked", "walked"), x: front2.x / 100 + 0.04, y: front2.y / 100, placed: true };
    const seated = seatGuests([walked, waiting("a"), person(SELF, "self")], SELF, new Set());
    assert.equal(seated.find((guest) => guest.id === "a")?.seat, "back-3");
    const full = seatGuests(
      [walked, ...["a", "b", "c", "d", "e", "f"].map(waiting), person(SELF, "self")],
      SELF,
      new Set(),
    );
    assert.equal(full.length, 7);
    assert.equal(full.some((guest) => guest.seat === "front-2"), false);
  });
});

describe("spa room protocol", () => {
  it("speaks channel room with only fields the hub already accepts", () => {
    const frames = [
      encodeRoomFrame({
        op: "join",
        code: "DA7K2M",
        nickname: "Bé Da 4821",
        outfit: "outfit_pajamas",
        hair: "hair_sleep_buns",
        accessory: "",
        facing: "right",
        action: "idle",
      }),
      encodeRoomFrame({ op: "wave", target: OTHER }),
      encodeRoomFrame({ op: "cheer" }),
      encodeRoomFrame({ op: "poke", target: OTHER }),
      encodeRoomFrame({ op: "compliment", target: OTHER }),
      encodeRoomFrame({ op: "hide", hide: [OTHER, "not-a-session"] }),
      encodeRoomFrame({ op: "leave" }),
      encodeRoomFrame({ op: "move-to", x: 0.22, y: 0.81, facing: "left", action: "walk" }),
    ];
    for (const frame of frames) {
      assert.equal(roomFrameAllowed(frame), true);
      assert.equal(frame.includes("access_token"), false);
      assert.equal(frame.includes("email"), false);
      const json = JSON.parse(frame) as { channel: string; op: string };
      assert.equal(json.channel, "room");
      assert.equal(json.op === "create" || json.op === "get", false);
    }
    const join = JSON.parse(frames[0] ?? "{}") as { op: string; code: string; channel: string };
    assert.equal(join.op, "join");
    assert.equal(join.channel, "room");
    assert.equal(join.code, "DA7K2M");
    const cheer = JSON.parse(frames[2] ?? "{}") as Record<string, unknown>;
    assert.deepEqual(cheer, { v: 1, channel: "room", op: "cheer" });
    const poke = JSON.parse(frames[3] ?? "{}") as Record<string, unknown>;
    assert.deepEqual(poke, { v: 1, channel: "room", op: "poke", target: OTHER });
    const hide = JSON.parse(frames[5] ?? "{}") as { hide: string[] };
    assert.deepEqual(hide.hide, [OTHER]);
    const move = JSON.parse(frames[7] ?? "{}") as { op: string; channel: string; x: number; y: number; facing: string; action: string };
    assert.equal(move.op, "move-to");
    assert.equal(move.channel, "room");
    assert.equal(move.x, 0.22);
    assert.equal(move.y, 0.81);
    assert.equal(move.facing, "left");
    assert.equal(move.action, "walk");
  });

  it("reads hello and treats not_available as the offline room", () => {
    const hello = parseRoomMessage(
      JSON.stringify({
        v: 1,
        channel: "room",
        op: "hello",
        session_id: SELF,
        code: "DA7K2M",
        count: 2,
        cap: 8,
        people: [person(SELF, "Bé Da 4821"), person(OTHER, "Mây Hồng")],
      }),
    );
    assert.equal(hello.op, "hello");
    if (hello.op !== "hello") return;
    assert.equal(hello.code, "DA7K2M");
    assert.equal(hello.people.length, 2);
    assert.equal(hello.people[1]?.placed, true);
    assert.equal(hello.people[1]?.x, 0.5);
    const next = applyRoomMessage(emptyRoom(), hello);
    assert.equal(next.sessionId, SELF);
    assert.equal(next.count, 2);
    const bare = parseRoomMessage(
      JSON.stringify({
        v: 1,
        channel: "room",
        op: "tick",
        count: 2,
        cap: 8,
        upserts: [{ id: OTHER, nickname: "Mây Hồng" }],
        left: [],
        events: [],
      }),
    );
    assert.equal(bare.op, "tick");
    if (bare.op !== "tick") return;
    assert.equal(bare.upserts[0]?.placed, false);
    const kept = applyRoomMessage(next, bare);
    assert.equal(kept.people.find((item) => item.id === OTHER)?.x, 0.5);
    assert.equal(kept.people.find((item) => item.id === OTHER)?.placed, true);
    const moved = applyRoomMessage(
      kept,
      parseRoomMessage(
        JSON.stringify({
          v: 1,
          channel: "room",
          op: "tick",
          count: 2,
          cap: 8,
          upserts: [{ id: OTHER, nickname: "Mây Hồng", x: 0.2, y: 0.7, facing: "left" }],
          left: [],
          events: [],
        }),
      ),
    );
    assert.equal(moved.people.find((item) => item.id === OTHER)?.x, 0.2);
    assert.equal(moved.people.find((item) => item.id === OTHER)?.y, 0.7);

    const offline = parseRoomMessage(
      JSON.stringify({
        v: 1,
        channel: "room",
        op: "error",
        code: "not_available",
        rooms: { status: "not_available", size: 8, code_length: 6, invite_url: "https://dadiary.vn/be-da/phong/{code}" },
      }),
    );
    assert.deepEqual(offline, { op: "error", code: "not_available" });
    assert.equal(
      parseRoomMessage(JSON.stringify({ v: 1, channel: "lobby", op: "hello", session_id: SELF })).op,
      "ignore",
    );
    assert.equal(isRoomMissing("bad_code"), true);
    assert.equal(isRoomFull("room_full"), true);
  });

  it("stops reconnecting when the room channel is not available", () => {
    const clock = fakeClock();
    const sockets: FakeSocket[] = [];
    const statuses: string[] = [];
    const conn = new RoomConnection({
      url: "wss://api.dadiary.vn/api/v1/mascot/lobby/ws",
      now: () => clock.now,
      connect: (url) => {
        assert.equal(url.includes("access_token"), false);
        const socket = new FakeSocket(url);
        sockets.push(socket);
        return socket;
      },
      setTimer: clock.setTimer,
      clearTimer: clock.clearTimer,
      onMessage: () => undefined,
      onStatus: (status) => statuses.push(status),
      random: () => 0,
    });
    conn.start(() => "{\"v\":1,\"channel\":\"room\",\"op\":\"join\",\"code\":\"DA7K2M\"}");
    sockets[0]!.readyState = 1;
    sockets[0]!.onopen?.();
    assert.equal(sockets[0]!.sent[0], "{\"v\":1,\"channel\":\"room\",\"op\":\"join\",\"code\":\"DA7K2M\"}");
    sockets[0]!.onmessage?.({
      data: JSON.stringify({ v: 1, channel: "room", op: "error", code: "not_available" }),
    });
    assert.equal(statuses.at(-1), "sample");
    clock.advance(30_000);
    assert.equal(sockets.length, 1);

    const again = new RoomConnection({
      url: "wss://api.dadiary.vn/api/v1/mascot/lobby/ws",
      now: () => clock.now,
      connect: (url) => {
        const socket = new FakeSocket(url);
        sockets.push(socket);
        return socket;
      },
      setTimer: clock.setTimer,
      clearTimer: clock.clearTimer,
      onMessage: () => undefined,
      onStatus: () => undefined,
      random: () => 0,
    });
    const before = sockets.length;
    again.start(() => "{\"op\":\"join\"}");
    sockets[before]!.onclose?.();
    clock.advance(999);
    assert.equal(sockets.length, before + 1);
    clock.advance(1);
    assert.equal(sockets.length, before + 2);
    const live = sockets.at(-1)!;
    live.readyState = 1;
    again.stop();
    assert.equal(live.sent.some((frame) => frame.includes("\"leave\"")), true);
    const afterStop = sockets.length;
    clock.advance(30_000);
    assert.equal(sockets.length, afterStop);
  });

  it("treats care_streak as optional and ranks ties by name", () => {
    const helloMsg = parseRoomMessage(
      JSON.stringify({
        v: 1,
        channel: "room",
        op: "hello",
        session_id: SELF,
        code: "SPA001",
        count: 2,
        cap: 8,
        people: [
          { id: SELF, nickname: "Bạn", x: 0.5, y: 0.5, facing: "right", action: "idle", outfit: {} },
          { id: OTHER, nickname: "Mây", x: 0.4, y: 0.5, facing: "right", action: "idle", outfit: {}, care_streak: 5 },
        ],
      }),
    );
    assert.equal(helloMsg.op, "hello");
    if (helloMsg.op !== "hello") return;
    assert.equal(helloMsg.people.find((person) => person.id === SELF)?.careStreak, undefined);
    assert.equal(helloMsg.people.find((person) => person.id === OTHER)?.careStreak, 5);
    const hello = applyRoomMessage(emptyRoom(), helloMsg);

    const tick = parseRoomMessage(
      JSON.stringify({
        v: 1,
        channel: "room",
        op: "tick",
        count: 2,
        cap: 8,
        upserts: [{ id: OTHER, nickname: "Mây", x: 0.41, y: 0.5, facing: "right", action: "walk", outfit: {} }],
        left: [],
        events: [],
      }),
    );
    assert.equal(tick.op, "tick");
    if (tick.op !== "tick") return;
    const next = applyRoomMessage(hello, tick);
    assert.equal(next.people.find((person) => person.id === OTHER)?.careStreak, 5);

    const ranked = rankCareStreaks([
      { nickname: "Lan", careStreak: 2 },
      { nickname: "Mây", careStreak: 5 },
      { nickname: "An", careStreak: 5 },
    ]);
    assert.deepEqual(
      ranked.map((row) => row.nickname),
      ["An", "Mây", "Lan"],
    );
    assert.deepEqual(boardMedals(ranked), ["gold", "gold", "silver"]);
    assert.deepEqual(
      boardMedals([
        { careStreak: 18 },
        { careStreak: 18 },
        { careStreak: 11 },
        { careStreak: 9 },
        { careStreak: 0 },
      ]),
      ["gold", "gold", "silver", "bronze", null],
    );
    const drawn = 110 * (250 / 220);
    const hair = 400 - (208 / 250) * drawn + (58 / 250) * drawn;
    assert.equal(spaSpriteHeadTop({ top: 80, bottom: 400, width: 110, height: 250 }), hair);
    assert.equal(spaSpriteHeadTopFromFeet(400, { width: 110, height: 250 }), hair);
    assert.equal(spaSheetHairTopScreen(400, 110), hair);
    assert.equal(SOLO_NAME_HUG_PX, 0);
    assert.equal(soloNameHug(1), SOLO_NAME_HUG_PX);
    assert.equal(soloNameHug(0), SOLO_NAME_HUG_PX);
    assert.equal(soloNameHug(2), 0);
    assert.equal(topCareStreak([0, 5, 5]), 5);
    assert.equal(topCareStreak([0, 0]), 0);
    const board = readSpaBoard({ members: [{ nickname: "An", care_streak: 5 }, { nickname: "Lan" }] });
    assert.equal(board?.[1]?.careStreak, 0);
    assert.equal(readSpaBoard({ nope: true }), null);
  });
});

class FakeSocket implements LobbySocketLike {
  sent: string[] = [];
  readyState = 0;
  onopen: (() => void) | null = null;
  onmessage: ((ev: { data: unknown }) => void) | null = null;
  onclose: (() => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(readonly url: string) {}
  send(data: string) {
    this.sent.push(data);
  }
  close() {
    this.readyState = 3;
    this.onclose?.();
  }
}

function fakeClock() {
  let now = 0;
  let next = 1;
  const timers: { id: number; at: number; fn: () => void }[] = [];
  return {
    get now() {
      return now;
    },
    setTimer(fn: () => void, ms: number) {
      const id = next++;
      timers.push({ id, at: now + ms, fn });
      return id;
    },
    clearTimer(id: number) {
      const index = timers.findIndex((timer) => timer.id === id);
      if (index >= 0) timers.splice(index, 1);
    },
    advance(ms: number) {
      const target = now + ms;
      for (;;) {
        const due = timers.filter((timer) => timer.at <= target).sort((a, b) => a.at - b.at)[0];
        if (!due) break;
        const index = timers.findIndex((timer) => timer.id === due.id);
        timers.splice(index, 1);
        now = due.at;
        due.fn();
      }
      now = target;
    },
  };
}
