import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";
import { describe, it } from "node:test";

import { BeDaGameView, type GameTab } from "@/components/mascot/game/be-da-game-view";
import { sampleSpaGuests } from "@/lib/mascot/game/spa-room";
import { DEFAULT_GAME_LOOK, type GameLook } from "@/lib/mascot/game/look";
import { defaultSnapshot, resolveBeDaView, type BeDaView } from "@/lib/mascot/model";
import en from "../../../messages/en.json";
import vi from "../../../messages/vi.json";

function player(): BeDaView {
  return resolveBeDaView({
    snapshot: {
      ...defaultSnapshot(),
      isDefault: false,
      mood: "happy",
      glowLevel: 3,
      glowProgress: 0.68,
      nearLevelUp: true,
    },
    missedDays: 0,
    sessionHappy: false,
    locale: "vi",
  });
}

function renderGame(
  extra: Partial<Parameters<typeof BeDaGameView>[0]> = {},
  messages: typeof vi = vi,
  locale = "vi",
) {
  const props: Parameters<typeof BeDaGameView>[0] = {
    locale,
    tab: "care",
    sky: "morning",
    coinsLabel: locale === "en" ? "1,250" : "1.250",
    streakLabel: "7",
    soundOn: true,
    quests: [
      { id: "wash", done: true },
      { id: "spf", done: false },
      { id: "wave", done: false },
    ],
    bubbleKind: "washed",
    chestOpen: false,
    friendCount: 18,
    selectedFriendId: "keo-deo",
    toast: null,
    wavingId: null,
    look: DEFAULT_GAME_LOOK,
    wornIds: ["outfit_cozy_pajamas", "hair_sleep_buns"],
    hearts: 1,
    streakKept: true,
    giftTaken: false,
    player: player(),
    burst: 0,
    homeHref: "/check-in",
    onTab: () => undefined,
    onToggleSound: () => undefined,
    onSelectFriend: () => undefined,
    onFriendAction: () => undefined,
    onClaim: () => undefined,
    onLook: () => true,
    ...extra,
  };
  return renderToStaticMarkup(
    <QueryClientProvider client={new QueryClient()}>
      <NextIntlClientProvider locale={locale} messages={messages} timeZone="Asia/Ho_Chi_Minh">
        <BeDaGameView {...props} />
      </NextIntlClientProvider>
    </QueryClientProvider>,
  );
}

function metaBits(html: string): string[] {
  const meta = html.match(/data-testid="beda-spa-meta"[^>]*>([\s\S]*?)<\/span>\s*<\/div>/)?.[1] ?? "";
  return [...meta.matchAll(/class="beda-spa-bit[^"]*"[^>]*>([^<]*)</g)].map((match) =>
    (match[1] ?? "").replace(/&nbsp;/g, " ").replace(/&#x27;/g, "'"),
  );
}

function visibleText(html: string): string {
  return html
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ");
}

function assertNoScores(html: string) {
  const text = visibleText(html);
  assert.equal(/\blevel\b/i.test(text), false);
  assert.equal(/\bpoints?\b/i.test(text), false);
  assert.equal(text.includes("điểm"), false);
  assert.equal(text.includes("cấp độ"), false);
  assert.equal(text.includes("Lv"), false);
}

describe("Bé Da game screen", () => {
  it("shows coins and the care streak, and keeps the idle figure", () => {
    const html = renderGame();
    assert.match(html, /data-testid="beda-coins"/);
    assert.match(html, /1\.250/);
    assert.match(html, /xu/);
    assert.match(html, /data-testid="beda-streak"/);
    assert.match(html, /7/);
    assert.match(html, /chuỗi ngày/);
    assert.equal(html.includes('data-testid="beda-walk-pad"'), false);
    assert.equal(html.includes("data-room-dir"), false);
    assert.equal(html.includes("▲"), false);
    assert.match(html, /beda-stride/);
    assert.equal(html.includes("room_moon"), false);
    assert.equal(html.includes("/mascot/glow/"), false);
    assert.match(html, /data-testid="beda-hero"/);
    assert.match(html, /beda-hero-wrap is-floor/);
    assert.match(html, /data-floor="on"/);
    assert.match(html, /data-testid="beda-room-shadow"/);
    assert.match(html, /data-walk-mask="\/mascot\/room\/walk-mask\.png\?v=8&amp;h=[0-9a-f]{10}"/);
    assert.match(html, /beda-hero-wrap/);
    assert.match(html, /data-testid="beda-pixi"/);
    assert.match(html, /data-scene="room"/);
    assert.match(html, /\/mascot\/outfits\/outfit_pajamas\.svg/);
    assert.match(html, /\/mascot\/icons\/xu_coin\.svg/);
    assert.match(html, /\/mascot\/icons\/streak_flame\.svg/);
    assert.equal(html.includes("hue-rotate"), false);
    assert.match(html, /Có quà/);
    assert.equal(html.includes("mascot.game.gift"), false);
    assert.match(html, /Mình rửa mặt xong rồi nè!/);
    assert.match(html, /Bạn thoa kem chống nắng chưa\?/);
    const bubble = html.match(/<p\b[^>]*data-testid="beda-bubble"[^>]*>/)?.[0] ?? "";
    assert.match(bubble, /beda-bubble/);
    assert.equal(bubble.includes("text-foreground"), false);
    assertNoScores(html);
    assert.equal(html.includes('data-testid="beda-lobby"'), false);
    const opener = renderGame({ onOpenShop: () => undefined });
    assert.match(opener, /<button[^>]*data-testid="beda-coins"/);
    assert.match(opener, /Mở cửa hàng, đang có 1\.250 xu/);
  });

  it("draws the chosen Nam variant with the same v2 stack as the lobby", () => {
    const html = renderGame({ player: { ...player(), gender: "male" } });
    assert.match(html, /outfit_pajamas_boy\.svg/);
    assert.match(html, /hair_boy_short\.svg/);
    assert.equal(html.includes("room_moon"), false);
    assert.equal(html.includes("hair_sleep_buns"), false);
  });

  it("speaks English without a score", () => {
    const html = renderGame({}, en, "en");
    const text = visibleText(html);
    assert.match(text, /I washed my face!/);
    assert.match(text, /Sunscreen next\?/);
    assert.match(text, /1,250/);
    assert.match(text, /coins/);
    assert.match(text, /day streak/);
    assert.match(text, /Skin care/);
    assert.match(text, /Lobby/);
    assertNoScores(html);
  });

  it("shows only the default closet item and falls back from a removed look", () => {
    const look: GameLook = {
      outfit: "outfit_ao_dai",
      hair: "hair_twin_tails",
      clip: "accessory_flower_clip",
    };
    const html = renderGame({ look, tab: "wardrobe" satisfies GameTab });
    assert.match(html, /data-testid="beda-wardrobe"/);
    assert.match(html, /data-testid="beda-wardrobe-close"/);
    assert.match(html, /data-testid="beda-wardrobe-grab"/);
    assert.match(html, /beda-sheet-grab/);
    assert.match(html, /data-testid="beda-wardrobe-backdrop"/);
    assert.match(html, /aria-label="Đóng"/);
    assert.match(html, /data-wardrobe-preview="on"/);
    assert.match(html, /data-floor="off"/);
    assert.equal(html.includes("beda-hero-wrap is-floor"), false);
    assert.match(html, /data-testid="beda-hero"[\s\S]*data-testid="be-da-figure"/);
    assert.match(html, /\/mascot\/outfits\/outfit_pajamas\.svg/);
    assert.equal(html.includes("/mascot/outfits/outfit_ao_dai.svg"), false);
    assert.equal(html.includes("/mascot/hair/hair_twin_tails.svg"), false);
    assert.equal(html.includes("/mascot/accessory/accessory_flower_clip.svg"), false);
    assert.equal(html.includes("Áo dài"), false);
    assert.equal(html.includes("Áo thử"), false);
    assert.equal(html.includes("outfit_ao_thu"), false);
    assert.equal(html.includes("Váy hoa"), false);
    assert.equal(html.includes("Kẹp hoa"), false);
    assert.equal(html.includes("Hoodie"), false);
    assert.match(html, /Đồ ngủ/);
    assert.match(html, /Không mua|không mua/);
    assert.equal(html.includes("hue-rotate"), false);
    assert.match(html, /aria-label="Đồ ngủ"[^>]*aria-pressed="true"/);
    assert.equal((html.match(/class="beda-pick is-on"|class="beda-pick"/g) ?? []).length, 1);
    // What she already has on is marked, so there is nothing to save yet.
    assert.match(html, /data-testid="beda-wearing-badge"/);
    assert.match(html, /data-testid="beda-wear" disabled="">Đang mặc</);
    assert.match(html, /beda-pick-skel/);
    assert.match(html, /is-loading/);
    assert.equal(html.includes('loading="lazy"'), false);
    assertNoScores(html);
  });

  it("lists Áo thử only for an admin account", () => {
    const html = renderGame({ tab: "wardrobe" satisfies GameTab, closetAdmin: true });
    assert.match(html, /Áo thử/);
    assert.match(html, /\/mascot\/outfits\/outfit_ao_thu\.svg/);
    assert.match(html, /Đồ ngủ/);
    const plain = renderGame({ tab: "wardrobe" satisfies GameTab });
    assert.equal(plain.includes("Áo thử"), false);
  });

  it("shows the worn badge, disabled button, and success toast after Mặc bộ này", () => {
    const html = renderGame({
      tab: "wardrobe" satisfies GameTab,
      look: DEFAULT_GAME_LOOK,
      wornLook: DEFAULT_GAME_LOOK,
      toast: { kind: "worn", name: "outfit_pajamas" },
    });
    assert.match(html, /Bé Da đã mặc Đồ ngủ ✨/);
    assert.match(html, /data-testid="beda-wearing-badge"/);
    assert.match(html, /data-wearing="true"/);
    assert.match(html, /data-testid="beda-wear" disabled=""/);
    assert.match(html, /Đang mặc/);
    assert.match(html, /\/mascot\/outfits\/outfit_pajamas\.svg/);
    const failed = renderGame({
      tab: "wardrobe" satisfies GameTab,
      toast: { kind: "wear-failed", name: "" },
    });
    assert.match(failed, /Chưa mặc được, thử lại nha/);
  });

  it("draws the wide lobby with sample nicknames only", () => {
    const html = renderGame({ tab: "lobby", friendCount: 28, showHallHeadcount: true });
    assert.match(html, /data-testid="beda-lobby"/);
    assert.match(html, /beda-lobby-world/);
    assert.match(html, /Kẹo Dẻo/);
    assert.match(html, /Mèo Máy/);
    assert.match(html, /beda-tag-me/);
    assert.match(html, /beda-tag-label[^>]*>Bé Da 4821/);
    assert.match(html, /class="beda-tag-pin"/);
    assert.match(html, /beda-card-name[^>]*>Kẹo Dẻo/);
    assert.equal((html.match(/data-sample="true"/g) ?? []).length, 6);
    assert.equal(html.includes("@"), false);
    assert.match(html, /Sảnh 1 · 7\/28/);
    assert.match(html, /data-testid="beda-hall"/);
    assert.match(html, /beda-hall-chip/);
    assert.match(html, /data-lobby-mode="sample"/);
    assert.match(html, /data-testid="beda-friend-card-close"/);
    assert.equal(html.includes("Ẩn bạn này"), false);
    assert.match(html, /Bé Da 4821/);
    assert.equal(html.includes("access_token"), false);
    assert.equal(html.includes('data-testid="beda-coins"'), false);
    assert.equal(html.includes('data-testid="beda-streak"'), false);
    assert.equal(html.includes("room_pillow"), false);
    assert.equal(html.includes("room_plant"), false);
    assert.equal(html.includes("room_moon"), false);
    assert.equal(html.includes("zzz.svg"), false);
    assert.equal(html.includes("sparkles.svg"), false);
    assert.equal(html.includes("accessory_star_clip"), false);
    assert.equal(html.includes("faces/sleepy"), false);
    assert.match(html, /data-testid="beda-pixi"/);
    assert.match(html, /data-scene="lobby"/);
    assert.match(html, /data-engine="pixi"/);
    assert.match(html, /\/mascot\/faces\/happy\/eyes\.svg/);
    assert.match(html, /\/mascot\/outfits\/outfit_hoodie\.svg/);
    assert.match(html, /\/mascot\/outfits\/outfit_vay_hoa\.svg/);
    assert.equal(html.includes("/mascot/props/wardrobe"), false);
    assert.equal(html.includes("/mascot/props/sink.svg"), false);
    assert.match(html, /\/mascot\/icons\/minimap_pin\.svg/);
    assert.equal(html.includes("beda-mini"), false);
    assert.match(html, /data-testid="beda-zoom"/);
    assert.match(html, /Về Bé Da/);
    assert.match(html, /\/mascot\/icons\/wave\.svg/);
    assert.equal(html.includes("hue-rotate"), false);
    assert.match(html, /Vẫy tay/);
    assert.match(html, /Thả tim/);
    assert.match(html, /Khen đồ/);
    assert.match(html, /data-testid="beda-actions"/);
    assert.match(html, /Tạo phòng/);
    assert.match(html, /Nhập mã/);
    assert.equal(html.includes("Vào phòng"), false);
    assert.match(html, /data-testid="beda-create-room"/);
    assert.equal(html.includes('data-testid="beda-park"'), false);
    assert.match(html, /--nudge:-?\d+px/);
    assert.equal(html.includes("left:12px"), false);
    assert.equal(html.includes("right:12px"), false);
    assertNoScores(html);
  });

  it("draws the 8-person spa room with an invite code and no chat", () => {
    const html = renderGame({
      selectedFriendId: "tra-sua",
      spa: {
        code: "DA7K2M",
        count: 5,
        cap: 8,
        guests: sampleSpaGuests(new Set()),
        notice: null,
        daysLeft: 5,
        youNickname: "Nguyễn An",
      },
    });
    const text = visibleText(html);
    assert.match(html, /data-testid="beda-spa"/);
    assert.match(text, /Phòng bạn bè/);
    assert.match(text, /5\/8 người/);
    assert.match(text, /Còn 5\/8 ngày/);
    assert.equal(text.includes("đang ở đây"), false);
    assert.match(text, /Rủ bạn/);
    assert.match(html, /beda-tag beda-tag-me[\s\S]*?beda-spa-star[\s\S]*?beda-tag-label[^>]*>Nguyễn An</);
    assert.equal(text.includes("Mời bạn"), false);
    const roomCss = readFileSync(new URL("./be-da-game.css", import.meta.url), "utf8");
    assert.match(roomCss, /\.beda-invite-open\s*\{[^}]*white-space:\s*nowrap/);
    assert.equal(html.includes('data-testid="beda-spa-code"'), false);
    assert.equal(html.includes("DA7K2M"), false);
    assert.equal(html.includes("Mã mời vào phòng"), false);
    assert.equal(html.includes("Ra sảnh"), false);
    assert.match(text, /Trà Sữa/);
    assert.match(text, /Mây Hồng/);
    assert.match(text, /Ốc Quế/);
    assert.match(text, /Bánh Flan/);
    assert.match(html, /data-testid="beda-spa-you"/);
    assert.equal(html.includes("room_pillow"), false);
    assert.equal(html.includes("room_plant"), false);
    assert.equal(html.includes("zzz.svg"), false);
    assert.equal(html.includes("sparkles.svg"), false);
    assert.equal(html.includes("faces/sleepy"), false);
    assert.match(html, /\/mascot\/faces\/happy\/eyes\.svg/);
    assert.equal((html.match(/class="beda-cheeks"/g) ?? []).length, 5);
    assert.equal(html.includes("beda-spa-cucumber"), false);
    assert.equal(html.includes("beda-spa-mat"), false);
    assert.equal(html.includes("Ẩn bạn này"), false);
    assert.match(html, /Vẫy tay/);
    assert.match(html, /Thả tim/);
    assert.match(html, /Khen đồ/);
    assert.equal(html.includes("zalo.me"), false);
    assert.equal(html.includes("textarea"), false);
    assert.equal(html.includes('data-testid="beda-coins"'), false);
    assert.equal(html.includes('data-testid="beda-streak"'), false);
    assert.equal(html.includes("ấm trà"), false);
    assertNoScores(html);
  });

  it("keeps the invite code off the room until Rủ bạn shares the link", () => {
    const html = renderGame({
      spa: {
        code: "DA7K2M",
        count: 5,
        cap: 8,
        guests: sampleSpaGuests(new Set()),
        notice: null,
        daysLeft: 5,
        youNickname: "Nguyễn An",
      },
      spaInviteOpen: true,
    });
    const text = visibleText(html);
    assert.match(html, /data-testid="beda-invite-open"/);
    assert.match(text, /Rủ bạn/);
    assert.match(html, /beda-tag-me[\s\S]*beda-tag-label[^>]*>Nguyễn An</);
    assert.equal(text.includes("Mời bạn"), false);
    assert.equal(html.includes("data-testid=\"beda-invite-card\""), false);
    assert.equal(html.includes("data-testid=\"beda-spa-code\""), false);
    assert.equal(html.includes("zalo.me"), false);
    assert.equal(html.includes("DA7K2M"), false);
    assert.equal(text.includes("Đã chép link mời"), false);
  });

  it("says the person is already in one room and hides create, join, and find", () => {
    const html = renderGame({
      tab: "lobby",
      activeRoom: { code: "DA7K2M", name: "DA7K2M", endsAt: "2026-11-15T03:00:00.000Z" },
      myRooms: ["DA7K2M", "BE3N9Q"],
    });
    const text = visibleText(html);
    assert.match(text, /Vào phòng DA7K2M/);
    assert.match(html, /data-testid="beda-current-room"[\s\S]*?DA7K2M/);
    assert.equal(text.includes("Mỗi người chỉ ở 1 phòng"), false);
    assert.match(
      html,
      /aria-label="Bạn đang ở phòng DA7K2M\. Mỗi người chỉ ở 1 phòng thôi, phòng kết thúc ngày 15\/11\/2026 rồi bạn tạo hoặc vào phòng mới nhé\."/,
    );
    assert.match(html, /data-testid="beda-current-room"/);
    assert.equal(html.includes("beda-one-room-pop"), false);
    assert.equal(html.includes("Tạo phòng"), false);
    assert.equal(html.includes("Nhập mã"), false);
    assert.equal(html.includes("Tìm phòng"), false);
    assert.equal(html.includes('data-testid="beda-create-room"'), false);
    assert.equal(html.includes('data-testid="beda-enter-code"'), false);
    assert.equal(html.includes('data-testid="beda-reenter-room"'), false);
    const english = renderGame(
      {
        tab: "lobby",
        activeRoom: { code: "DA7K2M", name: "DA7K2M", endsAt: "2026-11-15T03:00:00.000Z" },
      },
      en,
      "en",
    );
    const englishText = visibleText(english);
    assert.match(englishText, /Enter room DA7K2M/);
    assert.match(english, /aria-label="You are in room DA7K2M/);
    assert.match(english, /November 15, 2026/);
    assert.equal(englishText.includes("Go to this room"), false);
    assert.equal(english.includes("Create a room"), false);
    assert.equal(english.includes("Enter a code"), false);
  });

  it("shows the English room header with days left", () => {
    const html = renderGame(
      {
        spa: {
          code: "DA7K2M",
          count: 5,
          cap: 8,
          guests: [],
          notice: null,
          daysLeft: 5,
          name: "Tea room",
        },
      },
      en,
      "en",
    );
    const text = visibleText(html);
    assert.match(text, /Tea room/);
    assert.match(text, /5\/8 people/);
    assert.match(text, /5\/8 days left/);
    assert.equal(html.includes('data-testid="beda-spa-online"'), false);
    assert.match(text, /Invite/);
  });

  it("tells you an ended room is over and offers a new one", () => {
    const html = renderGame({
      spa: {
        code: "DA7K2M",
        count: 1,
        cap: 8,
        guests: [],
        notice: "ended",
      },
    });
    const text = visibleText(html);
    assert.match(text, /Phòng này đã kết thúc, bạn tạo hoặc vào phòng mới nhé/);
    assert.match(html, /data-testid="beda-ended-create"/);
    assert.match(text, /Tạo phòng/);
    assert.match(html, /data-testid="beda-ended-join"/);
    assert.match(text, /Nhập mã/);
    assert.equal(html.includes("Rủ bạn"), false);
    assert.equal(html.includes("Mời bạn"), false);
    assert.equal(html.includes('data-testid="beda-spa-code"'), false);
    const english = renderGame(
      {
        spa: {
          code: "DA7K2M",
          count: 1,
          cap: 8,
          guests: [],
          notice: "ended",
        },
      },
      en,
      "en",
    );
    const englishText = visibleText(english);
    assert.match(englishText, /This room has ended\. Create or join a new one\./);
    assert.match(englishText, /Create a room/);
    assert.match(englishText, /Enter a code/);
  });

  it("offers Vào phòng for a room this account already has", () => {
    const html = renderGame({ tab: "lobby", myRooms: ["DA7K2M"] });
    assert.match(html, /data-testid="beda-reenter-room"/);
    assert.match(html, /Vào phòng DA7K2M/);
    assert.match(html, /Tạo phòng/);
  });

  it("prints the active room code on the lobby pill", () => {
    const html = renderGame({
      tab: "lobby",
      activeRoom: { code: "2W8BX8", name: "Phòng bạn", endsAt: null },
    });
    assert.match(html, /data-testid="beda-one-room"/);
    assert.match(html, /data-testid="beda-current-room"[^>]*>[\s\S]*?2W8BX8/);
    assert.equal(html.includes('data-testid="beda-reenter-room"'), false);
  });

  it("shows the 3-room cap with one re-enter chip at most", () => {
    const html = renderGame({
      tab: "lobby",
      myRooms: ["DA7K2M", "BE3N9Q", "CU4P8R"],
      createProblem: "too-many",
    });
    assert.match(html, /Bạn đã có 3 phòng/);
    assert.match(html, /Vào phòng DA7K2M/);
    assert.equal(html.includes("Vào phòng BE3N9Q"), false);
    assert.equal((html.match(/data-testid="beda-reenter-room"/g) ?? []).length, 1);
  });

  it("shows a regular player the hall name without a headcount", () => {
    const html = renderGame({ tab: "lobby", hall: 1, hallCount: 7, hallCap: 28 });
    assert.match(html, /class="beda-hall-text">Sảnh 1<\/span>/);
    assert.doesNotMatch(html, /7\/28/);
  });

  it("offers the next hall when this one is full", () => {
    const html = renderGame({
      tab: "lobby",
      hall: 1,
      hallCount: 28,
      hallCap: 28,
      hallFull: true,
      nextHall: 2,
      showHallHeadcount: true,
    });
    assert.match(html, /Sảnh 1 · 28\/28/);
    assert.match(html, /Sảnh 1 đầy\?/);
    assert.match(html, /Sang Sảnh 2/);
    assert.match(html, /data-testid="beda-hall-switch"/);
    assert.equal(html.includes("access_token"), false);
  });

  it("hides the friend card when the lobby selection is cleared", () => {
    const html = renderGame({ tab: "lobby", selectedFriendId: "" });
    assert.match(html, /data-testid="beda-lobby"/);
    assert.equal(html.includes('data-testid="beda-actions"'), false);
    assert.match(html, /Kẹo Dẻo/);
    assertNoScores(html);
  });

  it("shows a long-neglected Bé Da by the abandoned door, with the room chores still there", () => {
    const html = renderGame({
      player: resolveBeDaView({
        snapshot: {
          ...defaultSnapshot(),
          isDefault: false,
          mood: "waiting_door_sign",
          missedDays: 21,
          glowLevel: 2,
          glowProgress: 0.2,
          nearLevelUp: false,
        },
        missedDays: 21,
        sessionHappy: false,
        locale: "vi",
      }),
    });
    assert.match(html, /data-stage="waiting_door_abandoned"/);
    assert.match(html, /\/mascot\/props\/door\.svg/);
    assert.match(html, /\/mascot\/props\/sign_abandoned\.svg/);
    assert.equal(html.includes("/mascot/fx/flies/"), false);
    assert.match(html, /\/mascot\/messy\/2\.svg/);
    assert.match(html, /\/mascot\/faces\/sleepy\//);
    assert.match(html, /arms_hug_sign/);
    assert.match(html, /nhớ bạn rồi đó/);
    assert.equal(html.includes("/mascot/props/room_"), false);
    assert.equal(html.includes("người đang chơi"), false);
    assert.match(html, /data-testid="beda-playing-pill"[^>]*>.*?<strong>Sảnh chung<\/strong>/);
    assert.equal(html.includes("0/0"), false);
    assert.match(html, /data-testid="beda-routine-create"/);
    assert.match(html, /Chưa có bước nào/);
    assert.match(html, /Tạo lịch chăm da/);
    assert.equal(html.includes("Tạo routine"), false);
    assert.equal(html.includes("Create a routine"), false);
    assert.equal(html.includes('href="/routine"'), false);
    assert.match(html, /data-testid="beda-progress-frame"/);
    assert.match(html, /aria-label="Xem da thay đổi"/);
    assert.match(html, /\/mascot\/props\/khung_anh_truoc_sau_v2\.svg/);
    assert.match(html, /data-testid="beda-mirror-sink"/);
    assert.match(html, /data-testid="beda-shelf"/);
    assert.match(html, /aria-label="Mở tủ mỹ phẩm"/);
    assert.match(html, /data-testid="beda-cabinet"/);
    assert.match(html, /aria-label="Tủ đồ"/);
    assert.match(html, /\/mascot\/props\/wardrobe\.svg/);
    assert.match(html, /\/mascot\/props\/sink\.svg/);
    assert.match(html, /beda-bed-head/);
    assert.match(html, /beda-bed-mattress/);
    assertNoScores(html);
  });

  it("opens the in-room cosmetic cabinet sheet from the wall shelf prop", () => {
    const html = renderGame({
      cabinetSheetInitiallyOpen: true,
      cabinetDevPreview: { mode: "empty" },
    });
    assert.match(html, /data-testid="beda-cabinet-overlay"/);
    assert.match(html, /data-testid="beda-cabinet-sheet"/);
    assert.match(html, /Tủ mỹ phẩm/);
  });

  it("opens the in-room progress sheet when the wall frame prop is shown", () => {
    const html = renderGame({
      progressSheetInitiallyOpen: true,
      progressDevPreview: {
        mode: "populated",
        data: {
          range_days: 30,
          to: "2026-06-01",
          total: 2,
          entries: [
            {
              id: "a",
              check_date: "2026-05-20",
              created_at: "2026-05-20T00:00:00Z",
              image_urls: ["/u1.jpg"],
              status: "completed",
            },
            {
              id: "b",
              check_date: "2026-05-01",
              created_at: "2026-05-01T00:00:00Z",
              image_urls: ["/u2.jpg"],
              status: "completed",
            },
          ],
          summary: { total_checks: 2, streak_days: 1 },
        },
      },
    });
    assert.match(html, /data-testid="beda-progress-overlay"/);
    assert.match(html, /data-testid="beda-progress-sheet"/);
    assert.match(html, /Xem da thay đổi/);
  });

  it("shows a ready quest chest with a dot and a closed chest", () => {
    const html = renderGame({
      tab: "quests",
      chestOpen: true,
      chestReady: true,
      hearts: 3,
      quests: [
        { id: "wash", done: true },
        { id: "spf", done: true },
        { id: "wave", done: true },
      ],
      bubbleKind: "done",
    });
    assert.match(html, /data-testid="beda-chest"/);
    assert.match(html, /data-phase="ready"/);
    assert.match(html, /Mở rương quà!/);
    assert.match(html, /Mở rương/);
    assert.match(html, /chest_closed\.svg/);
    assert.match(html, /is-wiggle/);
    assert.match(html, /data-testid="beda-quest-dot"/);
    assert.match(html, /1\.250/);
    assert.equal(html.includes('data-testid="beda-hero"'), false);
    assert.equal(html.includes("chest_open.svg"), false);
    assertNoScores(html);
  });

  it("wiggles the gift pill when the chest is waiting and the modal is closed", () => {
    const html = renderGame({ chestReady: true, chestOpen: false, giftTaken: false });
    assert.match(html, /data-testid="beda-gift-ready"/);
    assert.match(html, /beda-gift-pill is-ready/);
    assert.match(html, /data-testid="beda-quest-dot"/);
    assert.equal(html.includes('data-testid="beda-chest"'), false);
  });

  it("shows the admin Bé Da reset on the room and hides it from everyone else", () => {
    const admin = renderGame({ introResetAdmin: true });
    assert.match(admin, /data-testid="beda-intro-reset"/);
    assert.match(admin, /Cho chọn lại Bé Da/);
    const guest = renderGame();
    assert.equal(guest.includes('data-testid="beda-intro-reset"'), false);
    assert.equal(guest.includes("Cho chọn lại Bé Da"), false);
    const lobby = renderGame({ introResetAdmin: true, tab: "lobby" });
    assert.equal(lobby.includes('data-testid="beda-intro-reset"'), false);
  });

  it("hides the admin reset while any in-room sheet overlay is open", () => {
    const withRoutine = renderGame({ introResetAdmin: true, routineSheetInitiallyOpen: true });
    assert.equal(withRoutine.includes('data-testid="beda-intro-reset"'), false);
    const withJournal = renderGame({ introResetAdmin: true, journalSheetInitiallyOpen: true });
    assert.equal(withJournal.includes('data-testid="beda-intro-reset"'), false);
    const withWardrobe = renderGame({ introResetAdmin: true, tab: "wardrobe" });
    assert.equal(withWardrobe.includes('data-testid="beda-intro-reset"'), false);
  });

  it("shows the room member count and a smaller live count", () => {
    const html = renderGame({
      spa: {
        code: "DA7K2M",
        count: 2,
        onlineCount: 1,
        cap: 8,
        guests: [],
        notice: null,
        daysLeft: 5,
      },
    });
    const text = visibleText(html);
    assert.match(text, /2\/8 người/);
    assert.match(text, /1 đang ở đây/);
    assert.match(text, /Còn 5\/8 ngày/);
    assert.match(html, /data-testid="beda-spa-online"/);
    assert.equal(text.includes("1/8 người"), false);
    const bits = metaBits(html);
    assert.deepEqual(bits, ["2/8 người", "1 đang ở đây · ", "Còn 5/8 ngày"]);
    assert.ok(bits.every((bit) => !bit.trimStart().startsWith("·")));
    assert.match(html, /beda-spa-days/);
    const css = readFileSync(new URL("./be-da-game.css", import.meta.url), "utf8");
    assert.match(css, /\.beda-spa-bit\s*\{[^}]*white-space:\s*nowrap/);
    assert.equal(/\.beda-spa-titlecard span\s*\{[^}]*display:\s*block/.test(css), false);
    const narrow = css.slice(css.indexOf("@media (max-width: 420px)"));
    assert.match(narrow, /\.beda-spa-online,\s*\.beda-spa-join\s*\{[^}]*display:\s*none/);
    assert.match(narrow, /\.beda-spa-days\s*\{[^}]*display:\s*block/);
    const equal = renderGame({
      spa: {
        code: "DA7K2M",
        count: 2,
        onlineCount: 2,
        cap: 8,
        guests: [],
        notice: null,
      },
    });
    assert.match(visibleText(equal), /2 đang ở đây/);
    const empty = renderGame({
      spa: {
        code: "DA7K2M",
        count: 2,
        onlineCount: 0,
        cap: 8,
        guests: [],
        notice: null,
      },
    });
    assert.match(visibleText(empty), /2\/8 người/);
    assert.equal(empty.includes("đang ở đây"), false);
    assert.equal(empty.includes('data-testid="beda-spa-online"'), false);
  });

  it("shows Đang vào phòng instead of the sample cast", () => {
    const html = renderGame({
      spa: {
        code: "DA7K2M",
        count: 5,
        cap: 8,
        guests: sampleSpaGuests(new Set()),
        notice: null,
        entry: "loading",
      },
    });
    const text = visibleText(html);
    assert.match(text, /Đang vào Phòng bạn bè…/);
    assert.match(html, /data-testid="beda-room-loading"/);
    assert.equal(text.includes("Trà Sữa"), false);
    assert.equal(text.includes("Mây Hồng"), false);
    assert.equal(text.includes("5/8 người"), false);
  });

  it("offers a big Thử lại when the room does not open", () => {
    const html = renderGame({
      spa: {
        code: "DA7K2M",
        count: 1,
        cap: 8,
        guests: [],
        notice: "offline",
        entry: "error",
      },
    });
    const text = visibleText(html);
    assert.match(text, /Chưa vào được phòng/);
    assert.match(html, /data-testid="beda-room-retry"/);
    assert.match(text, /Thử lại/);
    assert.match(html, /beda-room-retry/);
    assert.equal(text.includes("Trà Sữa"), false);
  });

  it("shows the web nudge line on the room instead of the server sentence", () => {
    const html = renderGame({
      spa: {
        code: "DA7K2M",
        count: 5,
        cap: 8,
        guests: sampleSpaGuests(new Set()),
        notice: null,
        daysLeft: 5,
      },
      toast: { kind: "nudge", message: "Lan đang chờ bạn chăm da hôm nay đó 💕" },
    });
    assert.match(html, /data-testid="beda-toast"/);
    assert.match(html, /Lan đang chờ bạn chăm da hôm nay đó 💕/);
  });

  it("draws all four dock icons as inline vectors", () => {
    const html = renderGame();
    const labels = { care: "Chăm da", wardrobe: "Tủ đồ", quests: "Nhiệm vụ", lobby: "Sảnh chung" };
    for (const [id, label] of Object.entries(labels)) {
      const button = html.match(new RegExp(`<button[^>]*data-testid="beda-nav-${id}"[\\s\\S]*?</button>`))?.[0] ?? "";
      assert.match(button, new RegExp(`<svg[^>]*data-dock-icon="${id}"[^>]*aria-hidden="true"`));
      assert.match(button, new RegExp(`beda-nav-label">${label}<`));
      assert.equal(button.includes("<img"), false);
    }
  });

  it("keeps the label text shadow off the dock badge", () => {
    const css = readFileSync(new URL("./be-da-game.css", import.meta.url), "utf8");
    assert.match(block(css, ".beda-badge"), /text-shadow:\s*none/);
  });

  it("keeps the streak unit and lobby tab on one line at phone width", () => {
    const html = renderGame();
    assert.match(html, /class="beda-nav-label"/);
    assert.match(html, /beda-nav-label">Sảnh chung</);
    const css = readFileSync(new URL("./be-da-game.css", import.meta.url), "utf8");
    const narrow = css.slice(css.indexOf("@media (max-width: 390px)"));
    assert.notEqual(narrow.length, css.length);
    assert.match(css, /\.beda-nav-label\s*\{[^}]*white-space:\s*nowrap/);
    assert.match(narrow, /\.beda-chip\s*\{[^}]*font-size:\s*14px/);
    assert.match(narrow, /\.beda-chip\s*\{[^}]*white-space:\s*nowrap/);
    assert.match(narrow, /\.beda-chip small\s*\{[^}]*font-size:\s*12px/);
    assert.match(narrow, /\.beda-chip small\s*\{[^}]*white-space:\s*nowrap/);
    assert.match(narrow, /\.beda-nav-btn\s*\{[^}]*min-width:\s*44px/);
    assert.match(narrow, /\.beda-nav-btn\s*\{[^}]*min-height:\s*44px/);
    assert.match(narrow, /\.beda-nav-label\s*\{[^}]*font-size:\s*12px/);
    assert.match(narrow, /\.beda-nav-label\s*\{[^}]*letter-spacing:\s*-0\.04em/);
  });

  it("keeps depth-sorted room items under every overlay", () => {
    const css = readFileSync(new URL("./be-da-game.css", import.meta.url), "utf8");
    const shop = readFileSync(new URL("./be-da-xu-shop.css", import.meta.url), "utf8");
    const walk = readFileSync(new URL("./use-room-walk.ts", import.meta.url), "utf8");
    const scene = block(css, ".beda-scene");
    assert.match(scene, /isolation:\s*isolate/);
    const sceneZ = zIndex(scene);
    assert.equal(sceneZ, 1);
    // Props step to 36/48; the cosmetic shelf bumps +1 so it stays tappable over the mirror.
    assert.match(walk, /roomPropCovers\(feet, base\) \? 48 : 36/);
    assert.match(walk, /beda-shelf[\s\S]*layer \+ 1/);
    assert.match(walk, /beda-progress-frame/);
    assert.ok(49 > sceneZ);
    const roomOverlays = [
      ".beda-care-sheet",
      ".beda-hall-overlay",
      ".beda-routine-overlay",
      ".beda-journal-overlay",
      ".beda-cabinet-overlay",
      ".beda-progress-overlay",
      ".beda-wardrobe-backdrop",
      ".beda-chest",
    ] as const;
    for (const selector of roomOverlays) {
      const overlayZ = roomOverlayZ(css, selector);
      assert.ok(
        overlayZ >= 1200,
        `${selector} overlay z-index ${overlayZ} should be >= 1200 (above room HUD)`,
      );
      assert.ok(overlayZ > sceneZ, `${selector} should sit above the room scene (${sceneZ})`);
    }
    assert.ok(zIndex(block(css, ".beda-sheet")) >= 1200);
    assert.match(
      css,
      /\.beda-hall-overlay,\s*\n\.beda-routine-overlay[\s\S]*align-items:\s*center/,
    );
    assert.ok(zIndex(block(css, ".beda-intro-reset")) < 1200);
    const wardrobeSheetZ = zIndex(block(css, ".beda-sheet"));
    assert.equal(wardrobeSheetZ, 1201);
    const aboveWardrobe: [string, string][] = [
      [css, ".beda-seed-shade"],
      [css, ".beda-tree-shade"],
      [css, ".beda-toast"],
    ];
    for (const [file, selector] of aboveWardrobe) {
      const z = zIndex(block(file, selector));
      assert.equal(z, 1250, `${selector} should sit above wardrobe (1201)`);
      assert.ok(z > wardrobeSheetZ, `${selector} z-index ${z} should be above wardrobe ${wardrobeSheetZ}`);
      assert.ok(z < 1300, `${selector} z-index ${z} should stay below admin dialogs (1300)`);
    }
    const toastWearZ = zIndex(block(css, ".beda-toast.is-wear,\n.beda-toast.is-error"));
    assert.equal(toastWearZ, 1250);
    const overlays: [string, string][] = [
      [css, ".beda-toast"],
      [css, ".beda-hud"],
      [css, ".beda-nav"],
      [css, ".beda-seed-shade"],
      [shop, ".beda-shop.is-overlay"],
      [shop, ".beda-shop-popup"],
    ];
    for (const [file, selector] of overlays) {
      const overlayZ = zIndex(block(file, selector));
      assert.ok(overlayZ > sceneZ, `${selector} z-index ${overlayZ} should sit above the room scene (${sceneZ})`);
    }
    const preview = zIndex(block(css, '.beda-game[data-tab="wardrobe"] .beda-hero-wrap'));
    assert.ok(preview > 48, `wardrobe preview z-index ${preview} should stay above furniture inside the scene`);
    assert.match(block(css, ".beda-lobby-world"), /isolation:\s*isolate/);
    assert.match(block(css, ".beda-spa-floor"), /isolation:\s*isolate/);
    const floorZ = zIndex(block(css, ".beda-spa-floor"));
    assert.ok(floorZ < zIndex(block(css, ".beda-room-sheet")));
    assert.ok(floorZ < zIndex(block(css, ".beda-toast")));
  });
});

function block(css: string, selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const found = css.match(new RegExp(`(?:^|\\n)${escaped}\\s*\\{([^}]*)\\}`));
  assert.ok(found, `missing ${selector}`);
  return found[1];
}

function zIndex(rule: string): number {
  const found = rule.match(/z-index:\s*(\d+)/);
  assert.ok(found, `missing z-index in ${rule}`);
  return Number(found[1]);
}

const BEDA_ROOM_POPUP_OVERLAYS = new Set([
  ".beda-hall-overlay",
  ".beda-routine-overlay",
  ".beda-journal-overlay",
  ".beda-cabinet-overlay",
  ".beda-progress-overlay",
]);

/** In-room overlays share a grouped rule with --beda-room-overlay-z. */
function roomOverlayZ(css: string, selector: string): number {
  if (BEDA_ROOM_POPUP_OVERLAYS.has(selector)) {
    const grouped = css.match(
      /\.beda-hall-overlay,[\s\S]*?z-index:\s*var\(--beda-room-overlay-z,\s*(\d+)\)/,
    );
    assert.ok(grouped, "grouped in-room overlay z-index");
    return Number(grouped[1]);
  }
  const own = css.match(
    new RegExp(
      `${selector.replace(/\./g, "\\.")}[\\s\\S]*?z-index:\\s*var\\(--beda-room-overlay-z,\\s*(\\d+)\\)`,
    ),
  );
  if (own) return Number(own[1]);
  return zIndex(block(css, selector));
}
