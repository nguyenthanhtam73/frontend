/**
 * Friend invite links: the inviter's half and the public guest page, on a fake API.
 * No `React.act`: the build runs these tests with NODE_ENV=production.
 */
import assert from "node:assert/strict";
import { afterEach, describe, it, mock } from "node:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import { createRoot } from "react-dom/client";

import { CaroGuestScreen } from "@/components/mascot/game/be-da-caro-guest";
import { CaroLayer } from "@/components/mascot/game/be-da-caro-layer";
import { botCard, useCaro, type CaroController } from "@/components/mascot/game/use-caro";
import { AUTH_TOKEN_STORAGE_KEY } from "@/lib/auth-token";
import { readCaroEvent, type CaroEvent } from "@/lib/mascot/game/caro";
import { DEFAULT_GAME_LOOK } from "@/lib/mascot/game/look";
import vi from "@/messages/vi.json";
import {
  caroGuestMatchWire,
  caroInvitePreviewWire,
  caroInviteWire,
  caroMatchWire,
  caroResultWire,
  caroStatusWire,
} from "@/test/caro-fixtures";
import { byTestId, click, installMiniDom, settle, type MiniNode } from "@/test/mini-dom";
import { findAll } from "@/test/react-tree";

const CODE = "Ab3dEf6hIj9k";
const KEY = `caro_invite_token_${CODE}`;
const LINK = `/invites/${CODE}`;

type Reply = { status?: number; data?: unknown; code?: string };
type Sent = { method: string; path: string; body: unknown; guestToken: string | null };

let sent: Sent[] = [];
let routes: Record<string, () => Reply> = {};

// Never restored: a late request from a finished test must not reach a real network.
globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const path = new URL(String(input)).pathname.replace("/api/v1/mascot/caro", "");
  const method = init?.method ?? "GET";
  sent.push({
    method,
    path,
    body: init?.body ? JSON.parse(String(init.body)) : undefined,
    guestToken: new Headers(init?.headers).get("x-caro-guest-token"),
  });
  const { status = 200, data, code } = routes[`${method} ${path}`]?.() ?? { status: 404, code: "invite_not_found" };
  const body = code ? { success: false, error: { code } } : { success: true, data };
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}) as typeof fetch;

const roots: { unmount: () => void }[] = [];

afterEach(() => {
  roots.splice(0).forEach((root) => root.unmount());
  routes = {};
  mock.timers.reset();
});

function page(): MiniNode {
  const host = installMiniDom();
  Object.defineProperty(globalThis, "location", {
    configurable: true,
    writable: true,
    value: { search: "", origin: "https://dadiary.vn" },
  });
  sent = [];
  return host;
}

function render(host: MiniNode, children: ReactNode) {
  const root = createRoot(host as unknown as HTMLElement);
  roots.push(root);
  root.render(
    <QueryClientProvider client={new QueryClient()}>
      <NextIntlClientProvider locale="vi" messages={vi} timeZone="Asia/Ho_Chi_Minh">
        {children}
      </NextIntlClientProvider>
    </QueryClientProvider>,
  );
  return root;
}

const has = (host: MiniNode, testId: string) => byTestId(host, testId) != null;
const prop = (host: MiniNode, testId: string, name: string) =>
  (byTestId(host, testId) as Record<string, unknown> | null)?.[name];
const textOf = (host: MiniNode, testId: string): string => {
  const [found] = findAll(host, ({ props }) => props["data-testid"] === testId);
  const read = (node: MiniNode): string =>
    node.nodeType === 3
      ? String(node.nodeValue ?? node.textContent)
      : node.childNodes.map(read).join("") || String(node.textContent ?? "");
  return found ? read(found.node) : "";
};
const requests = (method: string, path: string) =>
  sent.filter((request) => request.method === method && request.path === path);

async function until(check: () => boolean, label: string) {
  for (let i = 0; i < 20 && !check(); i += 1) await settle(check);
  assert.ok(check(), label);
}

// ---------- inviter ----------

let caro: CaroController;

function Inviter() {
  caro = useCaro({ enabled: true, live: true });
  return <CaroLayer caro={caro} me={{ gender: "female", look: DEFAULT_GAME_LOOK }} locale="vi" />;
}

const socket = (op: "caro_invite_join" | "caro_invite_closed", patch: Record<string, unknown> = {}): CaroEvent =>
  readCaroEvent({
    op,
    invite: { code: CODE, match_id: "g1", guest_name: "Mai", expires_in_ms: op === "caro_invite_join" ? 60_000 : 0, ...patch },
  })!;

/** A signed-in player on the challenge sheet, about to invite a friend. */
async function inviter() {
  const host = page();
  const exp = Math.floor(Date.now() / 1000) + 3600;
  localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, `x.${btoa(JSON.stringify({ exp }))}.x`);
  routes = {
    "GET /status": () => ({ data: caroStatusWire() }),
    "POST /invites": () => ({ status: 201, data: caroInviteWire() }),
    [`GET ${LINK}`]: () => ({ data: caroInviteWire() }),
    ...routes,
  };
  caro = undefined as unknown as CaroController;
  render(host, <Inviter />);
  await until(() => caro?.status != null, "status");
  caro.open(botCard("be_may"));
  await until(() => has(host, "beda-caro-invite-open"), "invite button");
  return host;
}

async function shared() {
  const host = await inviter();
  click(host, "beda-caro-invite-open");
  await until(() => has(host, "beda-caro-invite"), "share sheet");
  return host;
}

function stubNavigator(value: { share?: (data: unknown) => Promise<void>; writeText?: (text: string) => Promise<void> }) {
  Object.defineProperty(navigator, "share", { configurable: true, value: value.share });
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: value.writeText ? { writeText: value.writeText } : undefined,
  });
}

describe("«Mời bạn đánh 1 ván» for the inviter", () => {
  it("creates a link from the sheet, then copies and shares it", async () => {
    const copied: string[] = [];
    const shares: unknown[] = [];
    stubNavigator({ writeText: async (text) => void copied.push(text), share: async (data) => void shares.push(data) });
    const host = await shared();
    const url = `https://dadiary.vn/caro/invite/${CODE}`;
    assert.equal(requests("POST", "/invites").length, 1);
    assert.equal(has(host, "beda-caro-sheet"), false);
    assert.equal(textOf(host, "beda-caro-invite-url"), url);
    assert.equal(
      textOf(host, "beda-caro-invite-note"),
      "Ván giao hữu 0 xu · Bạn bè mở link là đánh ngay, không cần tài khoản · Hạn 24 giờ",
    );
    assert.equal(textOf(host, "beda-caro-invite-share"), "Chia sẻ qua Zalo / Messenger");

    click(host, "beda-caro-invite-share");
    await until(() => shares.length === 1, "native share");
    assert.equal((shares[0] as { url: string }).url, url);
    assert.equal(copied.length, 0);

    click(host, "beda-caro-invite-copy");
    await until(() => textOf(host, "beda-caro-invite-copy").startsWith("Đã sao chép"), "copied");
    assert.deepEqual(copied, [url]);
    assert.equal(caro.keepSocket, true);
  });

  it("copies the link when the phone has no share sheet, and reuses a waiting link", async () => {
    const copied: string[] = [];
    stubNavigator({ writeText: async (text) => void copied.push(text) });
    const host = await shared();
    click(host, "beda-caro-invite-share");
    await until(() => textOf(host, "beda-caro-invite-share") === "Đã sao chép link!", "fallback copy");
    assert.deepEqual(copied, [`https://dadiary.vn/caro/invite/${CODE}`]);

    click(host, "beda-caro-invite-close");
    await until(() => !has(host, "beda-caro-invite"), "closed");
    caro.open(botCard("be_may"));
    await until(() => has(host, "beda-caro-invite-open"), "sheet again");
    click(host, "beda-caro-invite-open");
    await until(() => has(host, "beda-caro-invite"), "reopened");
    assert.equal(requests("POST", "/invites").length, 1);
  });

  it("cancels the link on request", async () => {
    routes = { [`DELETE ${LINK}`]: () => ({ data: caroInviteWire({ status: "canceled" }) }) };
    const host = await shared();
    click(host, "beda-caro-invite-cancel");
    await until(() => has(host, "beda-caro-invite-cancel-yes"), "confirm");
    click(host, "beda-caro-invite-cancel-yes");
    await until(() => !has(host, "beda-caro-invite"), "gone");
    assert.equal(requests("DELETE", LINK).length, 1);
    assert.equal(caro.keepSocket, false);
  });

  it("says so when links are created too fast", async () => {
    routes = { "POST /invites": () => ({ status: 429, code: "rate_limited" }) };
    const host = await inviter();
    click(host, "beda-caro-invite-open");
    await until(() => has(host, "beda-caro-problem"), "problem");
    assert.match(textOf(host, "beda-caro-problem"), /hơi nhanh/);
  });

  it("shows a banner on caro_invite_join and opens the match on «Vào đánh ngay»", async () => {
    routes = {
      [`POST ${LINK}/accept`]: () => ({
        data: caroMatchWire({
          match_id: "g1",
          mode: "pvp",
          you: "o",
          players: {
            x: { seat: "x", kind: "human", you: false, nickname: "Mai", is_guest: true },
            o: { seat: "o", kind: "human", you: true, nickname: "Lan" },
          },
        }),
      }),
    };
    const host = await shared();
    caro.onEvent(socket("caro_invite_join"));
    await until(() => has(host, "beda-caro-invite-guest"), "banner");
    assert.match(textOf(host, "beda-caro-invite-guest"), /Mai vừa mở link mời đánh 1 ván!/);
    assert.equal(textOf(host, "beda-caro-invite-accept"), "Vào đánh ngay");
    assert.equal(textOf(host, "beda-caro-invite-later"), "Để sau");

    click(host, "beda-caro-invite-accept");
    await until(() => has(host, "beda-caro-match"), "live board");
    assert.equal(requests("POST", `${LINK}/accept`).length, 1);
    assert.equal(has(host, "beda-caro-invite-guest"), false);
    assert.equal(has(host, "beda-caro-invite"), false);

    // A guest has no account to challenge again, so the rematch is a new link.
    caro.onEvent(
      readCaroEvent({
        op: "caro_match_end",
        match: caroMatchWire({
          match_id: "g1",
          mode: "pvp",
          you: "o",
          status: "finished",
          winner: "o",
          players: {
            x: { seat: "x", kind: "human", you: false, nickname: "Mai", is_guest: true },
            o: { seat: "o", kind: "human", you: true, nickname: "Lan" },
          },
        }),
      })!,
    );
    await until(() => has(host, "beda-caro-rematch"), "result");
    assert.equal(textOf(host, "beda-caro-rematch"), "Mời đánh ván nữa");
    click(host, "beda-caro-rematch");
    await until(() => has(host, "beda-caro-invite"), "new link");
    assert.equal(requests("POST", "/invites").length, 2);
  });

  it("drops the banner on caro_invite_closed or «Để sau»", async () => {
    const host = await shared();
    caro.onEvent(socket("caro_invite_join"));
    await until(() => has(host, "beda-caro-invite-guest"), "banner");
    assert.equal(has(host, "beda-caro-invite"), false, "the share sheet gives way to the banner");
    caro.onEvent(socket("caro_invite_closed"));
    await until(() => !has(host, "beda-caro-invite-guest"), "dismissed");

    caro.onEvent(socket("caro_invite_join", { match_id: "g2" }));
    await until(() => has(host, "beda-caro-invite-guest"), "banner again");
    click(host, "beda-caro-invite-later");
    await until(() => !has(host, "beda-caro-invite-guest"), "later");
    assert.equal(requests("POST", `${LINK}/accept`).length, 0);
  });

  it("finds a guest it missed while the app was in the background", async () => {
    let waiting = false;
    routes = {
      [`GET ${LINK}`]: () => ({
        data: caroInviteWire(
          waiting ? { status: "active", waiting_for_inviter: true, guest_name: "Mai", match_id: "g1" } : {},
        ),
      }),
    };
    const host = await shared();
    click(host, "beda-caro-invite-close");
    await until(() => !has(host, "beda-caro-invite"), "closed");
    waiting = true;
    caro.open(botCard("be_may"));
    await until(() => has(host, "beda-caro-invite-open"), "sheet");
    click(host, "beda-caro-invite-open");
    await until(() => has(host, "beda-caro-invite-guest"), "banner from re-read");
    await settle();
    assert.equal(requests("POST", "/invites").length, 1, "no second link while a guest waits");
  });
});

// ---------- guest ----------

const guestPage = () => <CaroGuestScreen code={CODE} locale="vi" />;

function nameField(host: MiniNode, value: string) {
  (prop(host, "caro-guest-name", "onChange") as (event: { target: { value: string } }) => void)({ target: { value } });
}

function submit(host: MiniNode) {
  (prop(host, "caro-guest-preview", "onSubmit") as (event: { preventDefault: () => void }) => void)({
    preventDefault() {},
  });
}

const joinReply = (patch: Parameters<typeof caroGuestMatchWire>[0] = {}) => () => ({
  status: 201,
  data: { ...caroGuestMatchWire(patch), guest_token: "guest-jwt" },
});

describe("the public /caro/invite/[code] page", () => {
  it("previews the invite with no account and joins with a nickname", async () => {
    routes = { [`GET ${LINK}`]: () => ({ data: caroInvitePreviewWire() }), [`POST ${LINK}/join`]: joinReply() };
    const host = page();
    render(host, guestPage());
    await until(() => has(host, "caro-guest-preview"), "preview");
    assert.match(textOf(host, "caro-guest-preview"), /Lan mời bạn đánh 1 ván Cờ Caro!/);
    assert.equal(textOf(host, "caro-guest-badge"), "0 xu · Không cần tài khoản");
    assert.equal(prop(host, "caro-guest-name", "placeholder"), "Tên của bạn (tuỳ chọn)");
    assert.equal(prop(host, "caro-guest-name", "maxLength"), 24);
    assert.equal(textOf(host, "caro-guest-join"), "Vào đánh ngay");

    nameField(host, "  Mai  ");
    await settle();
    submit(host);
    await until(() => has(host, "caro-guest-match"), "board");
    assert.deepEqual(requests("POST", `${LINK}/join`)[0]?.body, { mode: "auto", guest_name: "Mai" });
    assert.equal(sessionStorage.getItem(KEY), "guest-jwt");
    assert.equal(textOf(host, "caro-guest-mode"), "Đang đánh trực tiếp với Lan");
  });

  it("resumes after a reload by sending the stored token on join", async () => {
    routes = {
      [`GET ${LINK}`]: () => ({ data: caroInvitePreviewWire({ status: "active" }) }),
      [`POST ${LINK}/join`]: joinReply({ stones: { "4,4": "x" }, turn: "o" }),
    };
    const host = page();
    sessionStorage.setItem(KEY, "guest-jwt");
    render(host, guestPage());
    await until(() => has(host, "caro-guest-match"), "resumed");
    assert.equal(requests("POST", `${LINK}/join`)[0]?.guestToken, "guest-jwt");
    assert.equal(prop(host, "beda-caro-cell-4-4", "data-stone"), "x");
    assert.equal(has(host, "caro-guest-preview"), false);
  });

  it("counts down 15s for the inviter, then plays Bé Da by itself", async () => {
    mock.timers.enable({ apis: ["Date"], now: Date.now() });
    const waiting = { status: "waiting", turn: "", turn_deadline: null };
    routes = {
      [`GET ${LINK}`]: () => ({ data: caroInvitePreviewWire() }),
      [`POST ${LINK}/join`]: joinReply(waiting),
      [`GET ${LINK}/match`]: () => ({ data: caroGuestMatchWire(waiting) }),
      [`POST ${LINK}/fallback-bot`]: () => ({ data: caroGuestMatchWire({ is_bot_fallback: true, mode: "bot" }) }),
    };
    const host = page();
    render(host, guestPage());
    await until(() => has(host, "caro-guest-preview"), "preview");
    submit(host);
    await until(() => has(host, "caro-guest-waiting"), "waiting");
    assert.match(textOf(host, "caro-guest-waiting"), /Đang gọi Lan vào bàn/);
    assert.equal(textOf(host, "caro-guest-countdown"), "15");
    assert.equal(textOf(host, "caro-guest-bot"), "Đánh ngay với Bé Da");
    assert.equal(requests("POST", `${LINK}/fallback-bot`).length, 0);

    // Real timers still run, so wait the countdown out for real.
    mock.timers.reset();
    await new Promise((resolve) => setTimeout(resolve, 15_100));
    await until(() => has(host, "caro-guest-match"), "bot match");
    assert.equal(requests("POST", `${LINK}/fallback-bot`)[0]?.guestToken, "guest-jwt");
    assert.equal(textOf(host, "caro-guest-mode"), "Đang đánh giao hữu với Bé Da");
  });

  it("plays Bé Da at once on tap", async () => {
    const waiting = { status: "waiting", turn: "", turn_deadline: null };
    routes = {
      [`GET ${LINK}`]: () => ({ data: caroInvitePreviewWire() }),
      [`POST ${LINK}/join`]: joinReply(waiting),
      [`GET ${LINK}/match`]: () => ({ data: caroGuestMatchWire(waiting) }),
      [`POST ${LINK}/fallback-bot`]: () => ({ data: caroGuestMatchWire({ is_bot_fallback: true, mode: "bot" }) }),
    };
    const host = page();
    render(host, guestPage());
    await until(() => has(host, "caro-guest-preview"), "preview");
    submit(host);
    await until(() => has(host, "caro-guest-bot"), "waiting");
    click(host, "caro-guest-bot");
    await until(() => has(host, "caro-guest-match"), "bot match");
  });

  it("moves, polls for the reply, and offers sign-up when the match ends", async () => {
    let board = caroGuestMatchWire();
    routes = {
      [`GET ${LINK}`]: () => ({ data: caroInvitePreviewWire() }),
      [`POST ${LINK}/join`]: joinReply(),
      [`GET ${LINK}/match`]: () => ({ data: board }),
      [`POST ${LINK}/moves`]: () => {
        board = caroGuestMatchWire({ stones: { "4,4": "x" }, turn: "o" });
        return { data: board };
      },
    };
    const host = page();
    render(host, guestPage());
    await until(() => has(host, "caro-guest-preview"), "preview");
    submit(host);
    await until(() => has(host, "caro-guest-match"), "board");

    click(host, "beda-caro-cell-4-4");
    await until(() => prop(host, "beda-caro-cell-4-4", "data-stone") === "x", "placed");
    assert.deepEqual(requests("POST", `${LINK}/moves`)[0]?.body, { row: 4, col: 4 });
    assert.equal(requests("POST", `${LINK}/moves`)[0]?.guestToken, "guest-jwt");

    board = caroGuestMatchWire({
      stones: { "4,4": "x", "5,5": "o" },
      status: "finished",
      winner: "x",
      end_reason: "five_in_row",
      result: caroResultWire({ outcome: "win" }),
    });
    await new Promise((resolve) => setTimeout(resolve, 1100));
    await until(() => has(host, "caro-guest-result"), "result card from a poll");
    assert.equal(prop(host, "caro-guest-result", "data-outcome"), "win");
    assert.equal(textOf(host, "caro-guest-register"), "Đăng ký nhận Bé Da & lưu xu");
    assert.match(String(prop(host, "caro-guest-register", "href")), /\/register$/);
    assert.equal(textOf(host, "caro-guest-login"), "Đã có tài khoản? Đăng nhập");
    assert.match(String(prop(host, "caro-guest-login", "href")), /\/login$/);

    const polls = requests("GET", `${LINK}/match`).length;
    await new Promise((resolve) => setTimeout(resolve, 1200));
    assert.equal(requests("GET", `${LINK}/match`).length, polls, "polling stops");
  });

  it("forfeits after a confirm", async () => {
    routes = {
      [`POST ${LINK}/join`]: joinReply(),
      [`POST ${LINK}/forfeit`]: () => ({
        data: caroGuestMatchWire({ status: "finished", winner: "o", end_reason: "forfeit" }),
      }),
    };
    const host = page();
    sessionStorage.setItem(KEY, "guest-jwt");
    render(host, guestPage());
    await until(() => has(host, "caro-guest-forfeit"), "board");
    click(host, "caro-guest-forfeit");
    await until(() => has(host, "caro-guest-forfeit-yes"), "confirm");
    click(host, "caro-guest-forfeit-yes");
    await until(() => has(host, "caro-guest-result"), "result");
    assert.equal(prop(host, "caro-guest-result", "data-outcome"), "loss");
  });

  it("explains a dead link and offers to explore DaDiary", async () => {
    for (const [status, code, title] of [
      [404, "invite_not_found", /Không tìm thấy lời mời/],
      [410, "invite_expired", /đã hết hạn/],
      [410, "invite_canceled", /đã bị huỷ/],
      [409, "invite_already_used", /đã được dùng/],
    ] as const) {
      routes = { [`GET ${LINK}`]: () => ({ status, code }) };
      const host = page();
      const root = render(host, guestPage());
      await until(() => has(host, "caro-guest-dead"), code);
      assert.match(textOf(host, "caro-guest-dead"), title);
      assert.equal(textOf(host, "caro-guest-explore"), "Khám phá DaDiary");
      root.unmount();
      roots.pop();
    }
  });

  it("treats a used preview and a lost guest session as dead ends", async () => {
    routes = { [`GET ${LINK}`]: () => ({ data: caroInvitePreviewWire({ status: "completed" }) }) };
    const host = page();
    sessionStorage.setItem(KEY, "old");
    render(host, guestPage());
    await until(() => has(host, "caro-guest-dead"), "used");
    assert.equal(sessionStorage.getItem(KEY), null);
  });
});
