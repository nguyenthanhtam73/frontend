import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";
import { describe, it } from "node:test";

import { BeDaGameView } from "@/components/mascot/game/be-da-game-view";
import { mascotAssetPath } from "@/lib/mascot/asset-url";
import { nearestWalkable } from "@/lib/mascot/game/lobby-walk";
import { DEFAULT_GAME_LOOK } from "@/lib/mascot/game/look";
import { ROOM_STAGES, roomStage, roomStageReach, type RoomStage } from "@/lib/mascot/game/room-view";
import { ROOM_SPAWN, roomWalkGrid, sealRoomSides } from "@/lib/mascot/game/room-walk";
import { sampleSpaGuests } from "@/lib/mascot/game/spa-room";
import { defaultSnapshot, resolveBeDaView, type BeDaGender, type BeDaView } from "@/lib/mascot/model";
import en from "../../../messages/en.json";
import vi from "../../../messages/vi.json";

type Stage = {
  stage: RoomStage;
  missedDays: number;
  mood: string;
  body: string;
  messy: number;
  props: string[];
};

const chibi = "body/body_chibi.svg";

const SCHEDULE: Stage[] = [
  { stage: "normal", missedDays: 1, mood: "normal", body: chibi, messy: 0, props: [] },
  { stage: "sleepy", missedDays: 2, mood: "sleepy", body: chibi, messy: 0, props: ["props/zzz.svg"] },
  { stage: "sad_pillow", missedDays: 3, mood: "sad_pillow", body: chibi, messy: 0, props: [] },
  { stage: "pouty_arms_crossed", missedDays: 4, mood: "pouty_arms_crossed", body: chibi, messy: 1, props: [] },
  { stage: "back_turned", missedDays: 6, mood: "back_turned", body: "body/body_back.svg", messy: 1, props: [] },
  { stage: "note_on_mirror", missedDays: 8, mood: "note_on_mirror", body: chibi, messy: 2, props: ["props/mirror.svg"] },
  { stage: "pot_on_head_corner", missedDays: 10, mood: "pot_on_head_corner", body: chibi, messy: 3, props: ["props/pot.svg"] },
  { stage: "suitcase_leaving", missedDays: 12, mood: "suitcase_leaving", body: chibi, messy: 3, props: ["props/suitcase.svg"] },
  {
    stage: "waiting_door_sign",
    missedDays: 13,
    mood: "waiting_door_sign",
    body: chibi,
    messy: 3,
    props: ["props/door.svg", "props/sign_come_back.svg"],
  },
  {
    stage: "waiting_door_abandoned",
    missedDays: 14,
    mood: "waiting_door_sign",
    body: chibi,
    messy: 4,
    props: ["props/door.svg", "props/sign_abandoned.svg", "fx/flies/flies.svg"],
  },
  { stage: "hug_return", missedDays: 0, mood: "hug_return", body: chibi, messy: 0, props: ["props/sparkles.svg"] },
];

function view(
  gender: BeDaGender,
  mood: string,
  missedDays: number,
  extra: { lineVi?: string; locale?: string } = {},
): BeDaView {
  return resolveBeDaView({
    snapshot: {
      ...defaultSnapshot(),
      isDefault: false,
      gender,
      mood,
      missedDays,
      lineVi: extra.lineVi ?? "",
    },
    missedDays,
    sessionHappy: false,
    locale: extra.locale ?? "vi",
  });
}

function render(
  player: BeDaView,
  extra: Partial<Parameters<typeof BeDaGameView>[0]> = {},
  messages: typeof vi = vi,
  locale = "vi",
): string {
  const noop = () => undefined;
  return renderToStaticMarkup(
    <QueryClientProvider client={new QueryClient()}>
      <NextIntlClientProvider locale={locale} messages={messages} timeZone="Asia/Ho_Chi_Minh">
        <BeDaGameView
          locale={locale}
          tab="care"
          sky="morning"
          coinsLabel="0"
          streakLabel="0"
          soundOn
          quests={[]}
          bubbleKind="washed"
          chestOpen={false}
          friendCount={0}
          selectedFriendId=""
          toast={null}
          wavingId={null}
          look={DEFAULT_GAME_LOOK}
          wornIds={[]}
          hearts={0}
          streakKept={false}
          giftTaken={false}
          player={player}
          burst={0}
          homeHref="/check-in"
          onTab={noop}
          onToggleSound={noop}
          onSelectFriend={noop}
          onFriendAction={noop}
          onClaim={noop}
          onLook={() => true}
          {...extra}
        />
      </NextIntlClientProvider>
    </QueryClientProvider>,
  );
}

/** The `/be-da` hero, split into the figure that turns and the props beside it. */
function hero(html: string) {
  const start = html.indexOf('data-testid="beda-hero"');
  const end = html.indexOf('class="beda-rug"');
  assert.ok(start > 0 && end > start, "the room draws a hero");
  const all = html.slice(start, end);
  const split = all.indexOf('data-testid="beda-stage-scenery"');
  return {
    all,
    figure: split < 0 ? all : all.slice(0, split),
    scenery: split < 0 ? "" : all.slice(split),
  };
}

function art(html: string): string[] {
  const srcs = [...html.matchAll(/<img\b[^>]*?\ssrc="([^"]+)"/g)].map((match) =>
    mascotAssetPath(match[1].replace(/&amp;/g, "&")).replace("/mascot/", ""),
  );
  return [...new Set(srcs)];
}

function bubble(html: string): string {
  const inner = html.match(/<p\b[^>]*data-testid="beda-bubble"[^>]*>([\s\S]*?)<\/p>/)?.[1] ?? "";
  return inner
    .replace(/<[^>]+>/g, " ")
    .replace(/&#x27;/g, "'")
    .trim();
}

const isScenery = (src: string) => src.startsWith("props/") || src.startsWith("fx/flies");

describe("Bé Da /be-da neglect stages", () => {
  it("has a case for every room stage", () => {
    assert.deepEqual(
      SCHEDULE.map((row) => row.stage),
      [...ROOM_STAGES],
    );
  });

  for (const gender of ["female", "male"] as const) {
    for (const row of SCHEDULE) {
      it(`draws ${row.stage} for ${gender}`, () => {
        const player = view(gender, row.mood, row.missedDays);
        assert.equal(roomStage(player), row.stage);
        assert.equal(player.disheveled, row.messy);
        assert.equal(player.flies, row.stage === "waiting_door_abandoned");

        const html = render(player);
        const { all, figure, scenery } = hero(html);
        assert.match(all, new RegExp(`data-stage="${row.stage}"`));
        assert.match(all, new RegExp(`class="beda-stride[^"]*is-stage[^"]*" data-stage="${row.stage}"`));

        const drawn = art(figure);
        const beside = art(scenery);
        const boyBack = gender === "male" && row.stage === "back_turned";
        const body = boyBack ? "body/body_back_boy.svg" : row.body;
        assert.ok(drawn.includes(body), `${body} in ${drawn.join(" ")}`);
        assert.deepEqual(beside, row.props);
        assert.equal(drawn.some(isScenery), false, "props do not turn with her");

        assert.deepEqual(
          drawn.filter((src) => src.startsWith("messy/")),
          row.messy ? [`messy/${row.messy}.svg`] : [],
        );
        if (boyBack) {
          assert.equal(drawn.some((src) => /hair|pajamas|faces\//.test(src)), false);
        } else {
          assert.ok(drawn.includes(gender === "male" ? "hair/hair_boy_short.svg" : "hair/hair_sleep_buns.svg"));
        }
        assert.equal([...drawn, ...beside].some((src) => src.startsWith("props/room_")), false);
        assert.equal(all.includes("/mascot/glow/"), false);
        assert.equal(all.match(/beda-stride-leg/g)?.length, 2);

        assert.equal(bubble(html), vi.mascot.lines[player.lineKey]);
      });
    }
  }

  for (const gender of ["female", "male"] as const) {
    it(`keeps a sad ${gender} standing on her own legs with no pillow`, () => {
      const player = view(gender, "sad", 3, { lineVi: "Bé Da ôm gối nằm, nhớ routine một chút." });
      const { all, figure } = hero(render(player));
      const drawn = art(figure);
      assert.equal(/body_sit|props\/pillow|fx\/yawn/.test(art(all).join(" ")), false);
      assert.equal(all.match(/beda-stride-leg/g)?.length, 2);
      assert.equal(/is-seated|beda-stride-whole/.test(all), false);
      const face = gender === "male" ? "faces/sad_pillow_nam" : "faces/sad_pillow";
      for (const part of ["brows", "eyes", "mouth"]) assert.ok(drawn.includes(`${face}/${part}.svg`), part);
      assert.equal(bubble(all), "Bé Da hơi buồn, nhớ lịch chăm da một chút.");
    });
  }

  // The walking figure is DOM. `roomStageArt` only feeds the Pixi preload, so filtering there hides nothing.
  for (const row of SCHEDULE) {
    const yawns = row.stage === "normal" || row.stage === "sleepy";
    it(`${yawns ? "lets her yawn" : "keeps the yawn off"} in the ${row.stage} room`, () => {
      const { figure } = hero(render(view("female", row.mood, row.missedDays)));
      assert.equal(figure.includes("fx/yawn.svg"), yawns);
      assert.equal(figure.includes("be-da-yawn"), yawns);
    });
  }

  it("folds her arms in the colour of what she is wearing in the private room", () => {
    for (const gender of ["female", "male"] as const) {
      const sulking = view(gender, "pouty_arms_crossed", 4);
      const wearing = (loadout: Partial<BeDaView["loadout"]>, extra: Parameters<typeof render>[1] = {}) => {
        const html = render({ ...sulking, loadout: { ...sulking.loadout, ...loadout } }, extra);
        return art(hero(html).figure).filter((src) => src.includes("arms_crossed__"));
      };
      assert.deepEqual(wearing({ top: "top_ao_len_suong_som" }), ["gift/top/arms_crossed__top_ao_len_suong_som.svg"]);
      assert.deepEqual(wearing({ outfit: { id: "nang_01", expiresAt: null } }), [
        "shop/layers/outfits/arms_crossed__xu_nang_ao_khoac.svg",
      ]);
      assert.deepEqual(wearing({}, { closetAdmin: true, look: { ...DEFAULT_GAME_LOOK, outfit: "outfit_ao_thu" } }), [
        "outfits/arms_crossed__ao_thu.svg",
      ]);
    }
  });

  it("speaks its own sad line in English over the pillow line from the API", () => {
    const player = resolveBeDaView({
      snapshot: {
        ...defaultSnapshot(),
        isDefault: false,
        mood: "sad_pillow",
        lineEn: "Bé Da is hugging a pillow and missing the routine a little.",
      },
      missedDays: 3,
      sessionHappy: false,
      locale: "en",
    });
    assert.equal(player.useServerLine, false);
    assert.equal(bubble(render(player, {}, en, "en")), "Bé Da is a little sad and misses your routine.");
  });

  it("cuts the second oval under her feet in the floor room", () => {
    const css = readFileSync(new URL("./be-da-game.css", import.meta.url), "utf8");
    assert.match(css, /\.beda-hero-wrap\.is-floor \.beda-stride-body,[^{}]*\{\s*clip-path: inset\(0 0 12% 0\);/);
  });

  it("keeps the stage messages in Vietnamese and English", () => {
    assert.equal(bubble(render(view("female", "waiting_door_sign", 13))), "Về chăm da đi mà");
    assert.equal(bubble(render(view("female", "waiting_door_sign", 14))), "Tôi đã bị bỏ rơi ở đây");
    const english = render(view("male", "waiting_door_sign", 14, { locale: "en" }), {}, en, "en");
    assert.equal(bubble(english), en.mascot.lines.waiting_door_abandoned);
  });

  it("shows the server line when it matches the stage, over a passing care line", () => {
    const player = view("female", "back_turned", 6, { lineVi: "Câu của máy chủ" });
    const html = render(player, { loiText: "Câu đi ngang" });
    assert.equal(bubble(html), "Câu của máy chủ");
    assert.equal(html.includes("data-loi"), false);
  });

  it("stays on L4 with flies long after day 14", () => {
    const player = view("female", "waiting_door_sign", 40);
    assert.equal(roomStage(player), "waiting_door_abandoned");
    assert.equal(player.disheveled, 4);
    assert.ok(art(hero(render(player)).scenery).includes("fx/flies/flies.svg"));
  });

  it("cleans up on hug_return even after a long break", () => {
    const player = view("male", "hug_return", 20);
    assert.equal(roomStage(player), "hug_return");
    const drawn = art(hero(render(player)).all);
    assert.equal(drawn.some((src) => src.startsWith("messy/") || src.startsWith("fx/flies")), false);
    assert.ok(drawn.includes("props/sparkles.svg"));
  });

  it("does not stage a day with nothing missed", () => {
    const player = view("female", "happy", 0);
    assert.equal(roomStage(player), null);
    const { all } = hero(render(player));
    assert.equal(all.includes("data-stage"), false);
    assert.equal(all.includes("beda-stage-scenery"), false);
  });

  it("keeps the closet preview, friends room, and lobby cosy", () => {
    const player = view("female", "waiting_door_sign", 21);
    const spa = {
      code: "DA7K2M",
      count: 5,
      cap: 8,
      guests: sampleSpaGuests(new Set()),
      notice: null,
    };
    for (const html of [
      render(player, { tab: "wardrobe" }),
      render(player, { tab: "lobby" }),
      render(player, { spa }),
    ]) {
      assert.equal(/props\/(door|sign_)|fx\/flies|body_sit|beda-stage-scenery|data-stage/.test(html), false);
      assert.equal(html.includes(vi.mascot.lines.waiting_door_abandoned), false);
    }
  });

  it("holds wide props inside a phone room", () => {
    const phone = 360;
    // `.beda-hero-wrap.is-floor` is clamp(168px, 44vw, 220px).
    const figure = 168;
    for (const stage of ROOM_STAGES) {
      const reach = roomStageReach(stage);
      assert.ok(reach);
      const grid = roomWalkGrid();
      sealRoomSides(grid, phone, figure, reach);
      const unit = figure / 220;
      for (const x of [0, 1]) {
        const feet = nearestWalkable(grid, x, ROOM_SPAWN.y);
        assert.ok(feet.x * phone - reach.left * unit >= 0, `${stage} left edge`);
        assert.ok(feet.x * phone + reach.right * unit <= phone, `${stage} right edge`);
      }
    }
    assert.equal(roomStageReach(null), null);
  });
});

describe("room glow caption", () => {
  function glow(glowProgress: number | null, nearLevelUp: boolean): string {
    return render(
      resolveBeDaView({
        snapshot: { ...defaultSnapshot(), isDefault: false, mood: "happy", glowProgress, nearLevelUp },
        missedDays: 0,
        sessionHappy: false,
        locale: "vi",
      }),
    );
  }

  it("shows no line or bar for a glow fill that is not near the next level", () => {
    for (const progress of [0, 0.1, 0.68, 1, null]) {
      const html = glow(progress, false);
      assert.equal(html.includes(vi.mascot.glowNear), false, `line at ${progress}`);
      assert.equal(html.includes('data-testid="beda-pretty-bar"'), false, `bar at ${progress}`);
      assert.ok(html.includes(vi.mascot.game.atHome), `caption at ${progress}`);
    }
  });

  it("shows the line and the fill once the server says near_level_up", () => {
    const html = glow(0.9, true);
    assert.ok(html.includes(vi.mascot.glowNear));
    assert.match(html, /aria-valuenow="90"[^>]*data-testid="beda-pretty-bar"/);
  });

  it("keeps the line without a bar when the fill is missing", () => {
    const html = glow(null, true);
    assert.ok(html.includes(vi.mascot.glowNear));
    assert.equal(html.includes('data-testid="beda-pretty-bar"'), false);
  });
});
