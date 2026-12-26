/**
 * The presence hook on a fake lobby socket, with the real invite button and card.
 * No `React.act`: the build runs these tests with NODE_ENV=production.
 */
import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { NextIntlClientProvider } from "next-intl";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";

import { BeDaLobby } from "@/components/mascot/game/be-da-lobby";
import { LobbyInviteButton, LobbyInviteStack } from "@/components/mascot/game/be-da-lobby-invite";
import { useLobbyPresence } from "@/components/mascot/game/use-lobby-presence";
import type { LobbyInvitePanel } from "@/components/mascot/game/use-lobby-invites";
import { apiBaseUrl } from "@/lib/api";
import { AUTH_TOKEN_STORAGE_KEY } from "@/lib/auth-token";
import type { LobbyActor } from "@/lib/mascot/game/lobby-live";
import { DEFAULT_GAME_LOOK } from "@/lib/mascot/game/look";
import { defaultSnapshot, resolveBeDaView } from "@/lib/mascot/model";
import vi from "@/messages/vi.json";
import { byTestId, click, installMiniDom, settle, type MiniNode } from "@/test/mini-dom";
import { findAll } from "@/test/react-tree";

const ME = "zzzzzzzzzzzz";
const MOCHI = "abcdefghjkmn";

// Never restored: a late request from a finished test must not reach a real network.
globalThis.fetch = (async () =>
  new Response(JSON.stringify({ success: true, data: {} }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  })) as typeof fetch;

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

  receive(body: Record<string, unknown>) {
    this.onmessage?.({ data: JSON.stringify({ v: 1, channel: "lobby", ...body }) });
  }

  drop() {
    this.readyState = 3;
    this.onclose?.();
  }

  frames(op: string) {
    return this.sent.filter((frame) => frame.op === op);
  }
}

const mochi = {
  id: MOCHI,
  nickname: "Mochi",
  outfit: "default",
  hair: "default",
  accessory: "",
  gender: "male",
  x: 0.3,
  y: 0.6,
  facing: "right",
  action: "idle",
};

const hello = (lobby = 1) => ({
  op: "hello",
  session_id: ME,
  lobby,
  cap: 50,
  counts: [{ lobby: 1, count: 2 }],
  people: [mochi],
});

let panel: LobbyInvitePanel;
let switchHall: (lobby: number) => boolean;

function Harness({ active, entered, created }: { active: boolean; entered: string[]; created: string[] }) {
  const presence = useLobbyPresence({
    active,
    look: DEFAULT_GAME_LOOK,
    onEnterRoom: (code) => entered.push(code),
  });
  panel = presence.invites;
  switchHall = presence.switchHall;
  return (
    <div data-testid="harness" data-live={presence.live}>
      <LobbyInviteButton state={panel.buttonFor(MOCHI)} onInvite={() => panel.invite(MOCHI, "Mochi")} />
      <LobbyInviteStack panel={panel} locale="vi" onCreateRoom={() => created.push("create")} />
    </div>
  );
}

const roots: { unmount: () => void }[] = [];

async function join() {
  const host = installMiniDom();
  const api = new URL(apiBaseUrl);
  Object.assign(location, { hostname: api.hostname, protocol: api.protocol });
  Object.assign(globalThis, { WebSocket: FakeSocket });
  const exp = Math.floor(Date.now() / 1000) + 3600;
  localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, `x.${btoa(JSON.stringify({ exp }))}.x`);
  FakeSocket.all = [];
  const entered: string[] = [];
  const created: string[] = [];
  const root = createRoot(host as unknown as HTMLElement);
  roots.push(root);
  const render = (active: boolean) =>
    root.render(
      <NextIntlClientProvider locale="vi" messages={vi} timeZone="Asia/Ho_Chi_Minh">
        <Harness active={active} entered={entered} created={created} />
      </NextIntlClientProvider>,
    );
  render(true);
  await settle(() => FakeSocket.all.length > 0);
  const socket = FakeSocket.all[0]!;
  socket.open();
  socket.receive(hello());
  await settle(() => byTestId(host, "harness")?.["data-live" as keyof object] === (true as never));
  return { host, socket, entered, created, render };
}

/** All text React rendered under this node. */
function text(node: MiniNode): string {
  if (node.nodeType === 3) return String((node as { nodeValue?: unknown }).nodeValue ?? node.textContent ?? "");
  if (node.childNodes.length === 0) return String(node.textContent ?? "");
  return node.childNodes.map(text).join("");
}

function textOfTestId(host: MiniNode, testId: string): string {
  const found = findAll(host, ({ props }) => props["data-testid"] === testId)[0];
  return found ? text(found.node) : "";
}

/** The socket sends at most 2 frames a second, so a frame can wait behind join and move-to. */
async function sentFrames(socket: FakeSocket, op: string) {
  for (let i = 0; i < 10 && socket.frames(op).length === 0; i += 1) {
    await settle(() => socket.frames(op).length > 0);
  }
  return socket.frames(op);
}

const has = (host: MiniNode, testId: string) => byTestId(host, testId) != null;
const prop = (host: MiniNode, testId: string, name: string) =>
  (byTestId(host, testId) as Record<string, unknown> | null)?.[name];
const buttonState = (host: MiniNode) => prop(host, "beda-friend-invite", "data-state");
const noticeKind = (host: MiniNode) => prop(host, "beda-invite-notice", "data-kind");

async function invite(host: MiniNode) {
  click(host, "beda-friend-invite");
  await settle(() => buttonState(host) === "sending");
}

const invitation = (expiresInMs = 60_000, inviteId = "inv1") => ({
  op: "invite_received",
  invite_id: inviteId,
  from: MOCHI,
  person: mochi,
  expires_in_ms: expiresInMs,
});

async function showCard(socket: FakeSocket, host: MiniNode, expiresInMs?: number) {
  socket.receive(invitation(expiresInMs));
  await settle(() => has(host, "beda-invite-received"));
}

afterEach(async () => {
  for (const root of roots.splice(0)) root.unmount();
  await settle();
});

describe("inviting from the Shared Lobby", () => {
  it("sends one invite, stays pending, and frees the button after expires_in_ms", async () => {
    const { host, socket } = await join();
    assert.match(textOfTestId(host, "beda-friend-invite"), /Mời vào phòng chung/);

    click(host, "beda-friend-invite");
    await settle(() => buttonState(host) === "sending");
    assert.throws(() => click(host, "beda-friend-invite"), /disabled/);
    assert.deepEqual(await sentFrames(socket, "invite"), [{ v: 1, channel: "lobby", op: "invite", target: MOCHI }]);

    socket.receive({ op: "invite_sent", invite_id: "inv1", target: MOCHI, expires_in_ms: 150 });
    await settle(() => buttonState(host) === "sent");
    assert.match(textOfTestId(host, "beda-friend-invite"), /Đã mời · chờ 1s/);
    assert.equal(noticeKind(host), "sent");
    assert.match(textOfTestId(host, "beda-invite-notice"), /Đã gửi lời mời tới Mochi/);

    await settle(() => buttonState(host) === "idle");
    assert.equal(buttonState(host), "idle");
  });

  it("explains every refusal in Vietnamese", async () => {
    const cases: [string, RegExp, number?][] = [
      ["no_active_room", /Bạn chưa có phòng chung nào đang mở/],
      ["room_ended", /Phòng chung của bạn đã kết thúc/],
      ["room_full", /đã đủ 8\/8 người/],
      ["target_in_room", /Bạn này đang ở phòng chung khác rồi/],
      ["already_in_same_room", /Bạn này đã ở cùng phòng với bạn rồi/],
      ["unknown_target", /Không còn thấy bạn này trong sảnh/],
      ["unavailable", /Chưa gửi được lời mời/],
      ["invite_cooldown", /Đợi 30 giây nữa/, 30_000],
      ["invite_rate_limited", /mời hơi nhanh\. Đợi 9 giây/, 9_000],
    ];
    for (const [code, copy, retry] of cases) {
      const { host, socket } = await join();
      await invite(host);
      socket.receive({ op: "error", code, target: MOCHI, ...(retry ? { retry_after_ms: retry } : {}) });
      await settle(() => noticeKind(host) === code);
      assert.match(textOfTestId(host, "beda-invite-notice"), copy, code);
      assert.equal(buttonState(host), retry ? "wait" : "idle", code);
      assert.equal(has(host, "beda-invite-create"), code === "no_active_room" || code === "room_ended", code);
      roots.splice(0).forEach((root) => root.unmount());
    }
  });

  it("offers to create a shared room when there is none", async () => {
    const { host, socket, created } = await join();
    await invite(host);
    socket.receive({ op: "error", code: "no_active_room", target: MOCHI });
    await settle(() => has(host, "beda-invite-create"));
    click(host, "beda-invite-create");
    await settle(() => !has(host, "beda-invite-notice"));
    assert.deepEqual(created, ["create"]);
    assert.equal(has(host, "beda-invite-notice"), false);
  });

  it("tells the inviter when the invite is accepted or declined", async () => {
    for (const [op, copy] of [
      ["invite_accepted", /Mochi đã vào phòng chung của bạn/],
      ["invite_declined", /Mochi hẹn bạn lần sau/],
    ] as const) {
      const { host, socket, entered } = await join();
      await invite(host);
      socket.receive({ op: "invite_sent", invite_id: "inv1", target: MOCHI, expires_in_ms: 60_000 });
      socket.receive({ op, invite_id: "inv1", from: MOCHI, person: mochi });
      await settle(() => noticeKind(host) === op.slice("invite_".length));
      assert.match(textOfTestId(host, "beda-invite-notice"), copy);
      assert.deepEqual(entered, []);
      roots.splice(0).forEach((root) => root.unmount());
    }
  });
});

describe("being invited", () => {
  it("shows the card, accepts once, and enters the room on invite_joined", async () => {
    const { host, socket, entered, render } = await join();
    await showCard(socket, host);
    assert.match(textOfTestId(host, "beda-invite-received"), /Mochi rủ bạn vào phòng chung/);
    assert.match(textOfTestId(host, "beda-invite-received"), /còn 60s/);
    assert.ok(findAll(host, ({ props }) => props["data-testid"] === "be-da-figure").length > 0);
    assert.match(textOfTestId(host, "beda-invite-accept"), /Vào phòng chung/);
    assert.match(textOfTestId(host, "beda-invite-decline"), /Để sau/);

    click(host, "beda-invite-accept");
    await settle(() => prop(host, "beda-invite-accept", "disabled") === true);
    assert.equal(prop(host, "beda-invite-decline", "disabled"), true);
    assert.throws(() => click(host, "beda-invite-accept"), /disabled/);
    assert.deepEqual(await sentFrames(socket, "invite-reply"), [
      { v: 1, channel: "lobby", op: "invite-reply", invite_id: "inv1", decision: "accept" },
    ]);
    assert.deepEqual(entered, []);

    socket.receive({ op: "invite_joined", invite_id: "inv1", room_code: "DA7K2M" });
    await settle(() => entered.length > 0);
    assert.deepEqual(entered, ["DA7K2M"]);
    // Still "joining" while the route changes, then gone once the lobby is left.
    assert.equal(prop(host, "beda-invite-accept", "disabled"), true);
    render(false);
    await settle(() => !has(host, "beda-invite-received"));
    assert.equal(has(host, "beda-invite-received"), false);
  });

  it("sends decline and dismisses", async () => {
    const { host, socket, entered } = await join();
    await showCard(socket, host);
    click(host, "beda-invite-decline");
    await settle(() => !has(host, "beda-invite-received"));
    assert.equal((await sentFrames(socket, "invite-reply"))[0]?.decision, "decline");
    assert.equal(has(host, "beda-invite-received"), false);
    assert.deepEqual(entered, []);
  });

  it("auto-dismisses after expires_in_ms", async () => {
    const { host, socket } = await join();
    await showCard(socket, host, 120);
    assert.ok(has(host, "beda-invite-received"));
    await settle(() => !has(host, "beda-invite-received"));
    assert.equal(has(host, "beda-invite-received"), false);
  });

  it("dismisses the card with feedback on each reply error", async () => {
    for (const [code, copy] of [
      ["invite_expired", /Lời mời đã hết hạn/],
      ["room_full", /vừa đủ 8\/8 người/],
      ["room_ended", /Phòng đó đã kết thúc/],
      ["already_in_room", /đang ở một phòng chung khác/],
      ["room_not_found", /Không tìm thấy phòng đó/],
      ["unavailable", /Chưa vào được phòng/],
    ] as const) {
      const { host, socket, entered } = await join();
      await showCard(socket, host);
      click(host, "beda-invite-accept");
      socket.receive({ op: "error", code, invite_id: "inv1" });
      await settle(() => !has(host, "beda-invite-received"));
      assert.equal(has(host, "beda-invite-received"), false, code);
      assert.match(textOfTestId(host, "beda-invite-notice"), copy, code);
      assert.deepEqual(entered, [], code);
      roots.splice(0).forEach((root) => root.unmount());
    }
  });
});

describe("clearing pending invites", () => {
  async function pending() {
    const joined = await join();
    await invite(joined.host);
    joined.socket.receive({ op: "invite_sent", invite_id: "out", target: MOCHI, expires_in_ms: 60_000 });
    await showCard(joined.socket, joined.host);
    await settle(() => buttonState(joined.host) === "sent");
    return joined;
  }

  const cleared = (host: MiniNode) =>
    !has(host, "beda-invite-received") && !has(host, "beda-invite-notice") && buttonState(host) === "idle";

  it("on disconnect", async () => {
    const { host, socket } = await pending();
    socket.drop();
    await settle(() => cleared(host));
    assert.ok(cleared(host));
  });

  it("on hall switch", async () => {
    const { host, socket } = await pending();
    switchHall(2);
    socket.receive(hello(2));
    await settle(() => cleared(host));
    assert.ok(cleared(host));
  });

  it("on leaving the lobby or entering a room", async () => {
    const { host, socket, render } = await pending();
    render(false);
    await settle(() => cleared(host));
    assert.ok(cleared(host));
    assert.equal(socket.frames("leave").length, 1);
  });
});

describe("the lobby tap menu", () => {
  const actor = (patch: Partial<LobbyActor>): LobbyActor => ({
    id: MOCHI,
    nickname: "Mochi",
    look: DEFAULT_GAME_LOOK,
    gender: "female",
    x: 0.3,
    y: 0.6,
    facing: "right",
    pose: null,
    sample: false,
    ...patch,
  });
  const stub: LobbyInvitePanel = {
    incoming: null,
    notice: null,
    now: 0,
    buttonFor: () => ({ kind: "idle", seconds: 0 }),
    invite: () => undefined,
    reply: () => undefined,
    dismissNotice: () => undefined,
  };

  function markup(friend: LobbyActor, live: boolean) {
    return renderToStaticMarkup(
      <NextIntlClientProvider locale="vi" messages={vi} timeZone="Asia/Ho_Chi_Minh">
        <BeDaLobby
          sky="day"
          locale="vi"
          player={resolveBeDaView({ snapshot: defaultSnapshot(), missedDays: 0, sessionHappy: true, locale: "vi" })}
          dragLabel="Kéo để đi"
          look={DEFAULT_GAME_LOOK}
          actors={[friend]}
          you={{ x: 0.5, y: 0.6, facing: "right", pose: null, nickname: "Bạn" }}
          live={live}
          hall={1}
          hallFull={false}
          nextHall={null}
          nicknameError={false}
          onWalk={() => undefined}
          onNickname={() => true}
          onSwitchHall={() => undefined}
          selectedId={friend.id}
          onSelect={() => undefined}
          onAction={() => undefined}
          invites={stub}
        />
      </NextIntlClientProvider>,
    );
  }

  it("adds the invite button beside the gestures for a live person only", () => {
    const live = markup(actor({}), true);
    assert.match(live, /data-testid="beda-friend-invite"/);
    assert.match(live, /Mời vào phòng chung/);
    assert.doesNotMatch(markup(actor({ sample: true }), true), /beda-friend-invite/);
    assert.doesNotMatch(markup(actor({}), false), /beda-friend-invite/);
  });
});
