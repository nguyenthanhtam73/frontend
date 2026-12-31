import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { mascotStack } from "@/lib/mascot/layers";
import {
  defaultSnapshot,
  faceExpressionForStack,
  isUntrustedMascotServerLine,
  resolveBeDaView,
  showFlies,
  type BeDaGender,
} from "@/lib/mascot/model";

function abandonedStack(gender: BeDaGender) {
  const view = resolveBeDaView({
    snapshot: {
      ...defaultSnapshot(),
      gender,
      isDefault: false,
      mood: "waiting_door_sign",
      missedDays: 14,
    },
    missedDays: 14,
    sessionHappy: false,
    locale: "vi",
  });
  return mascotStack(view, { locale: "vi" }).map((layer) => layer.src).join(" ");
}

describe("Bé Da day 14 gentle abandoned door", () => {
  it("allows innocuous words with tường but still blocks the wall-turned phrase", () => {
    assert.equal(isUntrustedMascotServerLine("hoa tường vi"), false);
    assert.equal(isUntrustedMascotServerLine("Bé Da quay mặt vào tường một chút."), true);
  });

  it("maps abandoned door to a sleepy face, not crying tears", () => {
    assert.equal(
      faceExpressionForStack(
        { mood: "waiting_door_sign", sign: "abandoned" },
        "waiting_door_sign",
      ),
      "sleepy",
    );
    assert.equal(
      faceExpressionForStack({ mood: "waiting_door_sign", sign: "comeBack" }, "waiting_door_sign"),
      "waiting_door_sign",
    );
  });

  for (const gender of ["female", "male"] as const) {
    it(`draws ${gender} day 14 without flies or crying, with sign and hug arms`, () => {
      assert.equal(showFlies(14, "waiting_door_sign"), false);
      const srcs = abandonedStack(gender);
      assert.equal(srcs.includes("/fx/flies/"), false);
      assert.equal(srcs.includes("/faces/waiting_door_sign/"), false);
      assert.match(srcs, /faces\/sleepy/);
      assert.match(srcs, /sign_abandoned/);
      assert.match(srcs, /props\/door\.svg/);
      assert.match(srcs, /arms_hug_sign/);
      assert.equal(srcs.includes("/messy/4"), false);
    });
  }
});