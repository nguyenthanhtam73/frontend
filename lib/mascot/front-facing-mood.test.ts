import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { mascotStack } from "@/lib/mascot/layers";
import {
  defaultSnapshot,
  displayMoodLayer,
  isWallMascotLine,
  mascotBubbleLine,
  resolveBeDaView,
  type BeDaGender,
  type MascotLoadout,
} from "@/lib/mascot/model";

import { sampleWander } from "@/lib/mascot/game/lobby-live";
import en from "@/messages/en.json";
import vi from "@/messages/vi.json";

function stack(gender: BeDaGender, missedDays: number, wear: Partial<MascotLoadout> = {}) {
  const view = resolveBeDaView({
    snapshot: { ...defaultSnapshot(), gender, isDefault: false },
    missedDays,
    sessionHappy: false,
    locale: "vi",
  });
  return mascotStack({ ...view, loadout: { ...view.loadout, ...wear } }).map((layer) => layer.src);
}

const tVi = (key: string) => vi.mascot.lines[key as keyof typeof vi.mascot.lines];
const tEn = (key: string) => en.mascot.lines[key as keyof typeof en.mascot.lines];

const wallVi = "Bé Da quay mặt vào tường một chút.";
const wallEn = "Bé Da turned to the wall for a moment.";

describe("Bé Da always faces the user", () => {
  it("maps back_turned to the pouty front pose", () => {
    assert.equal(displayMoodLayer("back_turned"), "pouty_arms_crossed");
    assert.equal(displayMoodLayer("unknown_mood_xyz"), "normal");
  });

  it("never draws body_back layers on missed days 6–7", () => {
    for (const day of [6, 7]) {
      for (const gender of ["female", "male"] as const) {
        const srcs = stack(gender, day);
        assert.equal(srcs.some((src) => src.includes("body_back")), false, `day ${day} ${gender}`);
        assert.ok(srcs.some((src) => src.includes("/faces/")), srcs.join(","));
        assert.ok(srcs.some((src) => src.includes("arms_crossed")), srcs.join(","));
      }
    }
  });

  it("uses client waiting lines for back_turned in vi and en", () => {
    const viView = resolveBeDaView({
      snapshot: {
        ...defaultSnapshot(),
        mood: "back_turned",
        missedDays: 6,
        isDefault: false,
        lineVi: wallVi,
        lineEn: wallEn,
      },
      missedDays: 6,
      sessionHappy: false,
      locale: "vi",
    });
    assert.equal(viView.useServerLine, false);
    assert.match(mascotBubbleLine(viView, tVi), /chờ bạn quay lại chăm da/);

    const enView = resolveBeDaView({
      snapshot: {
        ...defaultSnapshot(),
        mood: "back_turned",
        missedDays: 6,
        isDefault: false,
        lineVi: wallVi,
        lineEn: wallEn,
      },
      missedDays: 6,
      sessionHappy: false,
      locale: "en",
    });
    assert.match(mascotBubbleLine(enView, tEn), /waiting for you to come back to your skincare/);
  });

  it("keeps lobby wander facings side-on to the user, never away", () => {
    const id = "sample-may-hong";
    for (let i = 0; i < 20; i += 1) {
      const { facing } = sampleWander(id, i * 491, 0.42, 0.58);
      assert.ok(facing === "left" || facing === "right");
    }
  });

  it("replaces cached wall lines defensively", () => {
    assert.equal(isWallMascotLine(wallVi), true);
    assert.equal(isWallMascotLine(wallEn), true);
    const view = resolveBeDaView({
      snapshot: {
        ...defaultSnapshot(),
        mood: "happy",
        isDefault: false,
        lineVi: wallVi,
        lineEn: "",
      },
      missedDays: 0,
      sessionHappy: false,
      locale: "vi",
    });
    assert.equal(view.useServerLine, false);
    assert.match(
      mascotBubbleLine({ ...view, mood: "back_turned", lineKey: "back_turned", useServerLine: false }, tVi),
      /chờ bạn/,
    );
  });
});