/**
 * AI companions end to end on fake sockets and a stubbed API: the real presence
 * hooks, lobby tap menus, follow mode, speech bubbles, the gift, and the shared
 * room's buddy. Pixi is replaced by a shell that records what it was given.
 * No `React.act`: the build runs these tests with NODE_ENV=production.
 */
import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { useState, type ReactNode } from "react";
import { NextIntlClientProvider } from "next-intl";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { BeDaAiBuddy } from "@/components/mascot/game/be-da-ai-buddy";
import { BeDaGameView } from "@/components/mascot/game/be-da-game-view";
import { BeDaLobby } from "@/components/mascot/game/be-da-lobby";
import { BeDaSpaRoom } from "@/components/mascot/game/be-da-spa-room";
import { BeDaSpeechLayer } from "@/components/mascot/game/be-da-speech-layer";
import { useLobbyPresence } from "@/components/mascot/game/use-lobby-presence";
import { useSpaRoom } from "@/components/mascot/game/use-spa-room";
import { apiBaseUrl } from "@/lib/api";
import { AUTH_TOKEN_STORAGE_KEY } from "@/lib/auth-token";
import type { LobbyGift } from "@/lib/mascot/game/lobby-live";
import { DEFAULT_GAME_LOOK } from "@/lib/mascot/game/look";
import type { SpaGuest } from "@/lib/mascot/game/spa-room";
import { defaultSnapshot, resolveBeDaView } from "@/lib/mascot/model";
import vi from "@/messages/vi.json";
import { byTestId, click, installMiniDom, settle, type MiniNode } from "@/test/mini-dom";
import { findAll } from "@/test/react-tree";

type Shell = {
  getFollow?: () => { x: number; y: number } | null;
  onManualWalk?: () => void;
  onFirstFrame?: () => void;
};

let shell: Shell = {};
const runtime = require.resolve("../../../lib/mascot/game/shell/pixi-runtime");
require.cache[runtime] = {
  id: runtime,
  filename: runtime,
  loaded: true,
  exports: {
    startPixiShell: async (options: Shell) => {
      shell = options;
      setTimeout(() => options.onFirstFrame?.(), 0);
      return { destroy() {} };
    },
  },
} as unknown as NodeJS.Module;

const ME = "zzzzzzzzzzzz";
const MAY = "maymaymaymay";
const MOCHI = "abcdefghjkmn";
const CODE = "DA7K2M";

const calls: string[] = [];
let buddyReply: () => Response;
let roomBuddy = false;

const cam = {
  nickname: "Chii",
  care_streak: 0,
  kind: "ai",
  is_bot: true,
  persona: "be_cam",
  outfit: "outfit_hoodie",
  hair: "hair_high_pony",
  accessory: "accessory_ribbon_bow",
};
const roomBody = () => ({
  code: CODE,
  cap: 8,
  member_count: 1,
  joined: true,
  members: [{ nickname: "Mình", care_streak: 2 }, ...(roomBuddy ? [cam] : [])],
  ...(roomBuddy ? { ai_buddy: cam } : {}),
});
const ok = (data: unknown, status = 200) => Response.json({ success: true, data }, { status });
const refused = (code: string) => Response.json({ success: false, error: { code, message: code } }, { status: 409 });

// Never restored: a late request from a finished test must not reach a real network.
globalThis.fetch = (async (input: unknown, init?: RequestInit) => {
  const path = new URL(String(input), "http://stub.invalid").pathname;
  const method = init?.method ?? "GET";
  if (path.endsWith("/ai-buddy")) {
    calls.push(`${method} ${path} ${String(init?.body ?? "")}`.trim());
    return buddyReply();
  }
  if (path === `/api/v1/mascot/rooms/${CODE}` || path === `/api/v1/mascot/rooms/${CODE}/join`) return ok(roomBody());
  return ok({});
}) as typeof fetch;

class FakeSocket {
  static all: FakeSocket[] = [];
  readyState = 0;
  sent: Record<string, unknown>[] = [];
  onopen: (() => void) | null = null;
  onmessage: ((event: { data: unknown }) => void) | null = null;
  onclose: (() => void) | null = null;
  onerror: (() => void) | null = null;

  constructor() {
    FakeSocket.all.push(this);
  }

  send(data: string) {
    this.sent.push(JSON.parse(data) as Record<string, unknown>);
  }

  close() {
    this.readyState = 3;
  }

  open() {
    this.readyState = 1;
    this.onopen?.();
  }

  receive(body: Record<string, unknown>, channel = "lobby") {
    this.onmessage?.({ data: JSON.stringify({ v: 1, channel, ...body }) });
  }
}

const person = (id: string, nickname: string, x: number) => ({
  id,
  nickname,
  outfit: "outfit_pajamas",
  hair: "hair_sleep_buns",
  accessory: "accessory_pink_headband",
  x,
  y: 0.8,
  facing: "right",
  action: "idle",
});
const may = { ...person(MAY, "Minh Anh", 0.4), is_bot: true, kind: "ai", persona: "be_may" };
const mochi = person(MOCHI, "Mochi", 0.7);

const hello = (lobby = 1, people: object[] = [may, mochi]) => ({
  op: "hello",
  session_id: ME,
  lobby,
  cap: 28,
  counts: [{ lobby, count: 2, cap: 28 }],
  people,
});

const player = resolveBeDaView({ snapshot: defaultSnapshot(), missedDays: 0, sessionHappy: false, locale: "vi" });
const roots: { unmount: () => void }[] = [];

function mount(node: ReactNode): MiniNode {
  const host = installMiniDom();
  const api = new URL(apiBaseUrl);
  Object.assign(location, { hostname: api.hostname, protocol: api.protocol });
  class Observer {
    observe() {}
    disconnect() {}
  }
  Object.assign(globalThis, {
    WebSocket: FakeSocket,
    ResizeObserver: Observer,
    MutationObserver: Observer,
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
  });
  const exp = Math.floor(Date.now() / 1000) + 3600;
  localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, `x.${btoa(JSON.stringify({ exp }))}.x`);
  FakeSocket.all = [];
  const root = createRoot(host as unknown as HTMLElement);
  roots.push(root);
  root.render(
    <NextIntlClientProvider locale="vi" messages={vi} timeZone="Asia/Ho_Chi_Minh">
      {node}
    </NextIntlClientProvider>,
  );
  return host;
}

afterEach(async () => {
  for (const root of roots.splice(0)) root.unmount();
  await settle();
});

function text(node: MiniNode): string {
  if (node.childNodes.length === 0) return String((node as { nodeValue?: unknown }).nodeValue ?? node.textContent ?? "");
  return node.childNodes.map(text).join("");
}

const has = (host: MiniNode, testId: string) => byTestId(host, testId) != null;
const textsOf = (host: MiniNode, testId: string) =>
  findAll(host, ({ props }) => props["data-testid"] === testId).map((found) => text(found.node));
const bubbles = (host: MiniNode) => textsOf(host, "beda-speech");

async function until(check: () => boolean, rounds = 10) {
  for (let i = 0; i < rounds && !check(); i += 1) await settle(check);
}

/** The socket sends at most 2 frames a second, so a gesture can wait behind join. */
async function sent(socket: FakeSocket, op: string) {
  const frames = () => socket.sent.filter((frame) => frame.op === op);
  await until(() => frames().length > 0);
  return frames();
}

let select: (id: string) => void = () => {};

function Lobby() {
  const presence = useLobbyPresence({ active: true, look: DEFAULT_GAME_LOOK });
  const [selected, setSelected] = useState("");
  select = setSelected;
  return (
    <BeDaLobby
      sky="morning"
      player={player}
      locale="vi"
      look={DEFAULT_GAME_LOOK}
      dragLabel="Sảnh"
      selectedId={selected}
      actors={presence.actors}
      you={presence.you}
      live={presence.live}
      hall={presence.hall}
      hallFull={false}
      nextHall={null}
      nicknameError={false}
      onSelect={setSelected}
      onAction={(kind) => {
        const friend = presence.actors.find((item) => item.id === selected);
        if (friend) presence.emote(friend, kind);
      }}
      onWalk={presence.walkTo}
      onNickname={presence.setNickname}
      onSwitchHall={presence.switchHall}
      invites={presence.invites}
      bubbles={presence.bubbles}
    />
  );
}

async function joinLobby() {
  shell = {};
  const host = mount(<Lobby />);
  await until(() => FakeSocket.all.length > 0 && shell.onFirstFrame != null);
  const socket = FakeSocket.all[0]!;
  socket.open();
  socket.receive(hello());
  await until(() => byTestId(host, "beda-lobby")?.["data-lobby-mode" as never] === ("live" as never));
  return { host, socket };
}

async function openCard(host: MiniNode, id: string) {
  select(id);
  await until(() => has(host, "beda-friend-wave"));
}

async function follow(host: MiniNode) {
  await openCard(host, MAY);
  await until(() => /Đi dạo cùng/.test(textsOf(host, "beda-friend-follow")[0] ?? ""));
  click(host, "beda-friend-follow");
  await until(() => has(host, "beda-follow-chip"));
  assert.ok(shell.getFollow?.(), "the stroll started");
}

const GESTURES = ["wave", "heart", "cheer", "poke", "outfit"];

describe("AI companions in the Shared Lobby", () => {
  it("badges the bot, shows no samples, and gives it five gestures without an invite", async () => {
    const { host } = await joinLobby();
    assert.equal(textsOf(host, "beda-ai-badge").length, 1);
    assert.equal(findAll(host, ({ props }) => props["data-friend-id"] === "keo-deo").length, 0);

    await openCard(host, MAY);
    for (const kind of GESTURES) assert.ok(has(host, `beda-friend-${kind}`), kind);
    assert.equal(has(host, "beda-friend-invite"), false);
    assert.match(textsOf(host, "beda-friend-follow")[0] ?? "", /Đi dạo cùng/);

    await openCard(host, MOCHI);
    await until(() => has(host, "beda-friend-invite"));
    assert.ok(has(host, "beda-friend-invite"));
    for (const kind of ["wave", "heart", "outfit"]) assert.ok(has(host, `beda-friend-${kind}`), kind);
    for (const id of ["beda-friend-cheer", "beda-friend-poke", "beda-friend-follow"]) assert.equal(has(host, id), false, id);
  });

  it("sends cheer and poke to the bot", async () => {
    const { host, socket } = await joinLobby();
    await openCard(host, MAY);
    click(host, "beda-friend-cheer");
    assert.deepEqual(await sent(socket, "cheer"), [{ v: 1, channel: "lobby", op: "cheer", target: MAY }]);
    await openCard(host, MAY);
    click(host, "beda-friend-poke");
    assert.deepEqual(await sent(socket, "poke"), [{ v: 1, channel: "lobby", op: "poke", target: MAY }]);
  });

  it("strolls with the bot and stops from the button or a manual walk", async () => {
    const { host } = await joinLobby();
    assert.equal(shell.getFollow?.(), null);

    await follow(host);
    assert.match(textsOf(host, "beda-follow-chip")[0] ?? "", /Đang dạo cùng Minh Anh/);
    const spot = shell.getFollow?.();
    assert.ok(spot && Math.abs(spot.x - 0.4) < 0.15, "a short step from the companion");

    await openCard(host, MAY);
    assert.match(textsOf(host, "beda-friend-follow")[0] ?? "", /Dừng đi dạo/);
    assert.equal((byTestId(host, "beda-friend-follow") as Record<string, unknown>)["aria-pressed"], true);
    click(host, "beda-friend-follow");
    await until(() => shell.getFollow?.() === null);
    assert.equal(shell.getFollow?.(), null);

    await follow(host);
    await openCard(host, MOCHI);
    await until(() => !has(host, "beda-follow-chip"));
    assert.equal(has(host, "beda-follow-chip"), false, "the chip makes way for a tap card");
    assert.ok(shell.getFollow?.(), "the stroll goes on");
    click(host, "beda-friend-card-close");
    await until(() => has(host, "beda-follow-chip"));
    shell.onManualWalk?.();
    await until(() => !has(host, "beda-follow-chip"));
    assert.equal(has(host, "beda-follow-chip"), false);
    assert.equal(shell.getFollow?.(), null);

    await follow(host);
    click(host, "beda-follow-chip-stop");
    await until(() => !has(host, "beda-follow-chip"));
    assert.equal(shell.getFollow?.(), null);
  });

  it("stops strolling when the bot leaves or the hall changes", async () => {
    const { host, socket } = await joinLobby();
    await follow(host);
    socket.receive({ op: "tick", upserts: [], left: [MAY], events: [] });
    await until(() => !has(host, "beda-follow-chip"));
    assert.equal(has(host, "beda-follow-chip"), false);
    assert.equal(shell.getFollow?.(), null);

    socket.receive(hello());
    await until(() => textsOf(host, "beda-ai-badge").length > 0);
    await follow(host);
    socket.receive(hello(2));
    await until(() => !has(host, "beda-follow-chip"));
    assert.equal(has(host, "beda-follow-chip"), false);
    assert.equal(shell.getFollow?.(), null);
  });
});

const gifts: LobbyGift[] = [];
let replies = 0;

function Talk() {
  const presence = useLobbyPresence({
    active: true,
    look: DEFAULT_GAME_LOOK,
    onGift: (gift) => gifts.push(gift),
    onBotReply: () => {
      replies += 1;
    },
  });
  return (
    <div data-testid="talk" data-live={presence.live}>
      <BeDaSpeechLayer bubbles={presence.bubbles} anchor={() => null} />
    </div>
  );
}

describe("what an AI companion says", () => {
  it("shows the bubble for about four seconds and reports the daily gift once", async () => {
    gifts.length = 0;
    replies = 0;
    const host = mount(<Talk />);
    await until(() => FakeSocket.all.length > 0);
    const socket = FakeSocket.all[0]!;
    socket.open();
    socket.receive(hello());
    await until(() => (byTestId(host, "talk") as Record<string, unknown> | null)?.["data-live"] === true);

    socket.receive({
      op: "ai_gift",
      coins: 5,
      balance: 125,
      from: MAY,
      name: "Minh Anh",
      persona: "be_may",
      vn_date: "2026-12-26",
      message: "Minh Anh tặng bạn 5 xu nè!",
    });
    socket.receive({
      op: "tick",
      upserts: [],
      left: [],
      events: [{ op: "cheer", from: MAY, target: ME, message: "Cố lên, có mình đây!" }],
    });
    const shownAt = Date.now();
    await until(() => bubbles(host).length > 0);
    assert.deepEqual(bubbles(host), ["Cố lên, có mình đây!"]);
    assert.equal(replies, 1);
    assert.deepEqual(
      gifts.map((gift) => [gift.coins, gift.balance, gift.message]),
      [[5, 125, "Minh Anh tặng bạn 5 xu nè!"]],
    );

    await new Promise((resolve) => setTimeout(resolve, 3000));
    assert.equal(bubbles(host).length, 1, "still up after 3s");
    await until(() => bubbles(host).length === 0, 20);
    assert.deepEqual(bubbles(host), []);
    assert.ok(Date.now() - shownAt >= 3800);
  });
});

let spa: ReturnType<typeof useSpaRoom>;

function Room() {
  spa = useSpaRoom({ active: true, code: CODE, look: DEFAULT_GAME_LOOK });
  return (
    <div>
      {spa.aiBuddy !== undefined ? (
        <BeDaAiBuddy
          locale="vi"
          buddy={spa.aiBuddy}
          canInvite={spa.count < spa.cap}
          onAdd={spa.addBuddy}
          onRemove={spa.removeBuddy}
        />
      ) : null}
      <BeDaSpeechLayer bubbles={spa.bubbles} anchor={() => null} />
    </div>
  );
}

async function joinRoom(buddy = false) {
  roomBuddy = buddy;
  calls.length = 0;
  const host = mount(<Room />);
  await until(() => FakeSocket.all.length > 0);
  const socket = FakeSocket.all[0]!;
  socket.open();
  socket.receive(
    { op: "hello", session_id: ME, code: CODE, count: 1, cap: 8, people: [person(ME, "Mình", 0.3)] },
    "room",
  );
  await until(() => has(host, buddy ? "beda-buddy-chip" : "beda-buddy-invite"));
  return { host, socket };
}

async function pick(host: MiniNode, persona: string) {
  click(host, "beda-buddy-invite");
  await until(() => has(host, "beda-buddy-picker"));
  click(host, `beda-buddy-${persona}`);
}

describe("the AI buddy in a shared room", () => {
  it("picks one of four, POSTs, talks to it, and sends it home with DELETE", async () => {
    const { host, socket } = await joinRoom();
    click(host, "beda-buddy-invite");
    await until(() => has(host, "beda-buddy-picker"));
    assert.match(textsOf(host, "beda-buddy-picker")[0] ?? "", /Bạn AI vào cổ vũ cùng, không tưới cây thay/);
    for (const persona of ["be_may", "be_cam", "be_tra", "be_suong"]) {
      assert.ok(has(host, `beda-buddy-${persona}`), persona);
    }

    buddyReply = () => {
      roomBuddy = true;
      return ok(roomBody(), 201);
    };
    click(host, "beda-buddy-be_cam");
    await until(() => has(host, "beda-buddy-chip"));
    assert.deepEqual(calls, [`POST /api/v1/mascot/rooms/${CODE}/ai-buddy {"persona":"be_cam"}`]);
    assert.match(textsOf(host, "beda-buddy-chip")[0] ?? "", /Chii.*AI.*Mời bạn AI về/);
    assert.equal(has(host, "beda-buddy-picker"), false);

    const bot = { ...person(MAY, "Chii", 0.6), is_bot: true, kind: "ai", persona: "be_cam" };
    socket.receive({ op: "tick", upserts: [bot], left: [], events: [] }, "room");
    await until(() => spa.guests.some((guest) => guest.isBot));
    assert.equal(spa.count, 1, "the buddy is not a member");

    for (const kind of ["poke", "cheer"] as const) {
      spa.emote(spa.guests.find((guest) => guest.isBot)!, kind);
      assert.deepEqual(await sent(socket, kind), [{ v: 1, channel: "room", op: kind, target: MAY }]);
    }
    socket.receive(
      { op: "tick", upserts: [], left: [], events: [{ op: "poke", from: MAY, target: ME, message: "Hihi, nhột!" }] },
      "room",
    );
    await until(() => bubbles(host).length > 0);
    assert.deepEqual(bubbles(host), ["Hihi, nhột!"]);

    buddyReply = () => {
      roomBuddy = false;
      return ok(roomBody());
    };
    click(host, "beda-buddy-remove");
    await until(() => has(host, "beda-buddy-invite"));
    assert.equal(calls.at(-1), `DELETE /api/v1/mascot/rooms/${CODE}/ai-buddy`);
    assert.equal(has(host, "beda-buddy-chip"), false);
    assert.equal(spa.guests.some((guest) => guest.isBot), false);
    assert.deepEqual(bubbles(host), []);
  });

  for (const [code, copy] of [
    ["ai_buddy_exists", /Phòng đã có một bạn AI rồi/],
    ["room_full", /Phòng đã đủ người/],
    ["room_ended", /Phòng đã kết thúc/],
  ] as const) {
    it(`explains ${code} and closes the picker`, async () => {
      const { host } = await joinRoom();
      buddyReply = () => refused(code);
      await pick(host, "be_tra");
      await until(() => has(host, "beda-buddy-error"));
      assert.match(textsOf(host, "beda-buddy-error")[0] ?? "", copy);
      assert.equal(has(host, "beda-buddy-picker"), false);
      assert.equal(has(host, "beda-buddy-invite"), code !== "room_ended");
    });
  }

  it("shows a buddy the room already has", async () => {
    const { host } = await joinRoom(true);
    assert.match(textsOf(host, "beda-buddy-chip")[0] ?? "", /Chii/);
    assert.equal(has(host, "beda-buddy-invite"), false);
  });
});

const guest = (id: string, nickname: string, x: number, bot = false): SpaGuest => ({
  id,
  nickname,
  seat: null,
  x,
  y: 0.8,
  facing: "right",
  outfit: "outfit_pajamas",
  hair: "hair_sleep_buns",
  clip: "accessory_pink_headband",
  pose: null,
  sample: false,
  ...(bot ? { isBot: true as const, persona: "be_may" } : {}),
});

const page = (node: ReactNode) =>
  renderToStaticMarkup(
    <QueryClientProvider client={new QueryClient()}>
      <NextIntlClientProvider locale="vi" messages={vi} timeZone="Asia/Ho_Chi_Minh">
        {node}
      </NextIntlClientProvider>
    </QueryClientProvider>,
  );

const buddy = {
  nickname: "Minh Anh",
  persona: "be_may",
  outfit: "outfit_pajamas",
  hair: "hair_sleep_buns",
  accessory: "accessory_pink_headband",
};

function spaPage(selectedId: string, hasBuddy: boolean) {
  return page(
    <BeDaSpaRoom
      locale="vi"
      player={player}
      look={DEFAULT_GAME_LOOK}
      soundOn
      selectedId={selectedId}
      youPose={null}
      room={{
        code: CODE,
        count: 2,
        cap: 8,
        guests: [guest(MOCHI, "Mochi", 0.3), ...(hasBuddy ? [guest(MAY, "Minh Anh", 0.7, true)] : [])],
        notice: null,
        aiBuddy: hasBuddy ? buddy : null,
        onAddBuddy: async () => null,
        onRemoveBuddy: async () => null,
      }}
      onSelect={() => undefined}
      onAction={() => undefined}
      onLeave={() => undefined}
      onLobby={() => undefined}
      onToggleSound={() => undefined}
    />,
  );
}

describe("the shared room screen with an AI buddy", () => {
  it("draws the buddy with its badge and headband, five gestures, and a way home", () => {
    const html = spaPage(MAY, true);
    assert.match(html, /data-testid="beda-ai-badge"/);
    assert.match(html, /accessory_pink_headband\.svg/);
    for (const kind of GESTURES) assert.match(html, new RegExp(`data-testid="beda-friend-${kind}"`), kind);
    assert.match(html, /Mời bạn AI về/);
    assert.equal(html.includes("Rủ bạn AI"), false);
  });

  it("offers «Rủ bạn AI» without a buddy, and keeps three gestures for people", () => {
    const html = spaPage(MOCHI, false);
    assert.match(html, /data-testid="beda-buddy-invite"/);
    assert.equal(html.includes("beda-ai-badge"), false);
    assert.equal(html.includes("beda-friend-cheer"), false);
    assert.equal(html.includes("beda-friend-poke"), false);
  });
});

describe("the daily gift toast", () => {
  it("shows the companion's message and the +5 xu badge", () => {
    const html = page(
      <BeDaGameView
        locale="vi"
        tab="care"
        sky="morning"
        coinsLabel="125"
        streakLabel="7"
        soundOn
        quests={[]}
        bubbleKind="washed"
        chestOpen={false}
        friendCount={0}
        selectedFriendId=""
        toast={{ kind: "gift", name: "Minh Anh", message: "Minh Anh tặng bạn 5 xu nè!", coins: 5 }}
        wavingId={null}
        look={DEFAULT_GAME_LOOK}
        wornIds={[]}
        hearts={1}
        streakKept
        giftTaken={false}
        player={player}
        burst={0}
        homeHref="/check-in"
        onTab={() => undefined}
        onToggleSound={() => undefined}
        onSelectFriend={() => undefined}
        onFriendAction={() => undefined}
        onClaim={() => undefined}
        onLook={() => true}
      />,
    );
    assert.match(html, /class="beda-toast is-gift"/);
    assert.match(html, /Minh Anh tặng bạn 5 xu nè!/);
    assert.match(html, /<b class="beda-toast-xu">\+5 xu<\/b>/);
  });
});
