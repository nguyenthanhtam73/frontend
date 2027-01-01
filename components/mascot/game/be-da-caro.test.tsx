/**
 * The caro controller and layer on a fake API.
 * No `React.act`: the build runs these tests with NODE_ENV=production.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, it } from "node:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";
import { useLayoutEffect } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";

import { CaroFace } from "@/components/mascot/game/be-da-caro-face";
import { CaroLayer } from "@/components/mascot/game/be-da-caro-layer";
import { CARO_TWO_TAP_KEY } from "@/components/mascot/game/be-da-caro-match";
import { useCountdown } from "@/components/mascot/game/be-da-caro-parts";
import { CaroLobbyHud } from "@/components/mascot/game/be-da-caro-quest";
import { BeDaLobby } from "@/components/mascot/game/be-da-lobby";
import { botCard, useCaro, type CaroController } from "@/components/mascot/game/use-caro";
import { AUTH_TOKEN_STORAGE_KEY } from "@/lib/auth-token";
import {
  CARO_LEADERBOARD_PUBLIC,
  CARO_LOSER_EXPRESSIONS,
  CARO_WINNER_EXPRESSIONS,
  canShowCaroLeaderboard,
  readCaroChallenge,
  readCaroMatch,
} from "@/lib/mascot/game/caro";
import { caroHoldsSeat } from "@/lib/mascot/game/caro-hold";
import type { LobbyActor } from "@/lib/mascot/game/lobby-live";
import { DEFAULT_GAME_LOOK } from "@/lib/mascot/game/look";
import { defaultSnapshot, resolveBeDaView } from "@/lib/mascot/model";
import en from "@/messages/en.json";
import vi from "@/messages/vi.json";
import {
  caroChallengeWire,
  caroLeaderboardWire,
  caroMatchWire,
  caroQuestWire,
  caroRankRowWire,
  caroResultWire,
  caroStatusWire,
} from "@/test/caro-fixtures";
import { byTestId, installMiniDom, settle, type MiniNode } from "@/test/mini-dom";
import { findAll } from "@/test/react-tree";

type Reply = { status?: number; data?: unknown; error?: Record<string, unknown> };
type Call = { method: string; path: string; body: unknown };

let calls: Call[] = [];
let routes: Record<string, () => Reply> = {};

// Never restored: a late request from a finished test must not reach a real network.
globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const path = new URL(String(input)).pathname.replace("/api/v1/mascot/caro", "");
  const method = init?.method ?? "GET";
  calls.push({ method, path, body: init?.body ? JSON.parse(String(init.body)) : undefined });
  const reply = routes[`${method} ${path}`]?.() ?? { status: 404, error: { code: "match_not_found" } };
  const body = reply.error ? { success: false, error: reply.error } : { success: true, data: reply.data };
  return new Response(JSON.stringify(body), {
    status: reply.status ?? 200,
    headers: { "Content-Type": "application/json" },
  });
}) as typeof fetch;

let caro: CaroController;
let isAdmin = false;

function Harness() {
  caro = useCaro({ enabled: true, live: true, isAdmin });
  return (
    <>
      <CaroLobbyHud caro={caro} />
      <CaroLayer caro={caro} me={{ gender: "female", look: DEFAULT_GAME_LOOK }} locale="vi" />
    </>
  );
}

const roots: { unmount: () => void }[] = [];

afterEach(() => {
  roots.splice(0).forEach((root) => root.unmount());
  routes = {};
  isAdmin = false;
});

async function mount(status: Record<string, unknown> = {}) {
  const host = installMiniDom();
  const exp = Math.floor(Date.now() / 1000) + 3600;
  localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, `x.${btoa(JSON.stringify({ exp }))}.x`);
  calls = [];
  routes = { "GET /status": () => ({ data: caroStatusWire(status) }), ...routes };
  caro = undefined as unknown as CaroController;
  const root = createRoot(host as unknown as HTMLElement);
  roots.push(root);
  root.render(
    <QueryClientProvider client={new QueryClient()}>
      <NextIntlClientProvider locale="vi" messages={vi} timeZone="Asia/Ho_Chi_Minh">
        <Harness />
      </NextIntlClientProvider>
    </QueryClientProvider>,
  );
  await settle(() => caro?.status != null);
  return host;
}

const docBody = (host: MiniNode) => (host.ownerDocument as { body: MiniNode }).body;

const has = (host: MiniNode, testId: string) => byTestId(docBody(host), testId) != null;
const prop = (host: MiniNode, testId: string, name: string) =>
  (byTestId(docBody(host), testId) as Record<string, unknown> | null)?.[name];
const textOf = (host: MiniNode, testId: string): string => {
  const [found] = findAll(docBody(host), ({ props }) => props["data-testid"] === testId);
  const read = (node: MiniNode): string =>
    // React updates a live text node through `nodeValue`.
    node.nodeType === 3 ? String(node.nodeValue ?? node.textContent) : node.childNodes.map(read).join("") || String(node.textContent ?? "");
  return found ? read(found.node) : "";
};
const posts = (path: string) => calls.filter((call) => call.method === "POST" && call.path === path);

function tap(host: MiniNode, testId: string): void {
  const props = byTestId(docBody(host), testId);
  if (!props?.onClick) throw new Error(`nothing to click: ${testId}`);
  if (props.disabled) throw new Error(`disabled: ${testId}`);
  props.onClick();
}

async function until(check: () => boolean, label: string) {
  await settle(check);
  assert.ok(check(), label);
}

async function openSheet(host: MiniNode) {
  caro.open(botCard("be_may"));
  await until(() => has(host, "beda-caro-sheet"), "sheet");
}

async function playing(match: Record<string, unknown> = {}) {
  routes = { "GET /status": () => ({ data: caroStatusWire({ active_match: caroMatchWire(match) }) }) };
  const host = await mount({ active_match: caroMatchWire(match) });
  await until(() => has(host, "beda-caro-match"), "match");
  return host;
}

describe("the challenge sheet", () => {
  it("shows the wallet, the four stakes, and starts a match against a companion", async () => {
    routes = {
      "POST /matches": () => ({ status: 201, data: caroMatchWire({ stake: 10, pot: 20 }) }),
    };
    const host = await mount();
    await openSheet(host);
    for (const stake of [0, 5, 10, 20]) assert.ok(has(host, `beda-caro-stake-${stake}`), `stake ${stake}`);
    assert.match(textOf(host, "beda-caro-balance"), /40/);
    assert.match(textOf(host, "beda-caro-daily"), /10\/60 xu/);

    tap(host, "beda-caro-stake-10");
    await until(() => prop(host, "beda-caro-stake-10", "aria-checked") === true, "selected");
    tap(host, "beda-caro-submit");
    await until(() => has(host, "beda-caro-match"), "match opens");
    assert.deepEqual(posts("/matches")[0]?.body, { persona: "be_may", stake: 10 });
    assert.match(textOf(host, "beda-caro-pot"), /Hũ 20 xu/);
  });

  it("sends a challenge to a live player, shows the wait, and cancels it", async () => {
    routes = {
      "POST /challenges": () => ({ status: 201, data: caroChallengeWire({ to: { id: "abcdefghjkmn", nickname: "Lan" } }) }),
      "DELETE /challenges/c1": () => ({ data: { cancelled: true } }),
    };
    const host = await mount();
    caro.open({ kind: "player", id: "abcdefghjkmn", name: "Lan", gender: "female", look: DEFAULT_GAME_LOOK });
    await until(() => has(host, "beda-caro-sheet"), "sheet");
    tap(host, "beda-caro-submit");
    await until(() => has(host, "beda-caro-outgoing"), "waiting");
    assert.deepEqual(posts("/challenges")[0]?.body, { target: "abcdefghjkmn", stake: 0 });
    assert.equal(caroHoldsSeat(), true);
    tap(host, "beda-caro-cancel");
    await until(() => !has(host, "beda-caro-outgoing"), "cancelled");
    assert.ok(calls.some((call) => call.method === "DELETE" && call.path === "/challenges/c1"));
  });

  it("sends her to care for her skin when the xu runs short, and keeps 0 xu one tap away", async () => {
    const host = await mount({ balance_xu: 7 });
    await openSheet(host);
    assert.equal(has(host, "beda-caro-problem"), false);
    assert.equal(prop(host, "beda-caro-stake-10", "data-short"), "true");

    tap(host, "beda-caro-stake-10");
    await until(() => has(host, "beda-caro-problem"), "banner");
    assert.equal(prop(host, "beda-caro-submit", "disabled"), true);
    assert.match(textOf(host, "beda-caro-problem"), /Thiếu xu rồi! Chăm da hoặc check-in hôm nay/);
    assert.match(textOf(host, "beda-caro-earn-balance"), /7 xu, ván này cần 10 xu/);
    assert.match(String(prop(host, "beda-caro-earn-routine", "href")), /\/routine$/);
    assert.match(String(prop(host, "beda-caro-earn-checkin", "href")), /\/check-in$/);
    assert.match(textOf(host, "beda-caro-earn-routine"), /Chăm da sáng tối →/);
    assert.match(textOf(host, "beda-caro-earn-checkin"), /Check-in hôm nay →/);

    tap(host, "beda-caro-casual");
    await until(() => prop(host, "beda-caro-stake-0", "aria-checked") === true, "0 xu");
    assert.equal(has(host, "beda-caro-problem"), false);
    assert.equal(posts("/matches").length, 0);
  });

  it("shows the way to earn as soon as the wallet cannot cover any stake", async () => {
    const host = await mount({ balance_xu: 3 });
    await openSheet(host);
    assert.ok(has(host, "beda-caro-earn-routine"));
    assert.ok(has(host, "beda-caro-earn-checkin"));
    assert.equal(has(host, "beda-caro-casual"), false);
    assert.equal(prop(host, "beda-caro-submit", "disabled"), false);
  });

  it("suggests a 0 xu match when the server says the pair hit its daily limit", async () => {
    routes = {
      "POST /challenges": () => ({ status: 409, error: { code: "opponent_daily_limit", limit: 3 } }),
    };
    const host = await mount();
    caro.open({ kind: "player", id: "abcdefghjkmn", name: "Lan", gender: "female", look: DEFAULT_GAME_LOOK }, 5);
    await until(() => has(host, "beda-caro-sheet"), "sheet");
    tap(host, "beda-caro-submit");
    await until(() => has(host, "beda-caro-casual"), "casual button");
    assert.match(textOf(host, "beda-caro-problem"), /đủ 3 ván góp xu/);
    tap(host, "beda-caro-casual");
    await until(() => prop(host, "beda-caro-stake-0", "aria-checked") === true, "0 xu");
    assert.equal(has(host, "beda-caro-problem"), false);
  });

  it("offers to resume on already_in_match", async () => {
    routes = {
      "POST /matches": () => ({ status: 409, error: { code: "already_in_match", match_id: "m7" } }),
      "GET /matches/m7": () => ({ data: caroMatchWire({ match_id: "m7" }) }),
    };
    const host = await mount();
    await openSheet(host);
    tap(host, "beda-caro-submit");
    await until(() => has(host, "beda-caro-resume-problem"), "resume offer");
    assert.equal(has(host, "beda-caro-match"), false);
    tap(host, "beda-caro-resume-problem");
    await until(() => has(host, "beda-caro-match"), "resumed");
  });
});

describe("incoming challenges", () => {
  const challenge = () => readCaroChallenge(caroChallengeWire())!;

  it("accepts from the banner", async () => {
    routes = {
      "POST /challenges/c1/accept": () => ({
        status: 201,
        data: caroMatchWire({
          mode: "pvp",
          you: "o",
          players: {
            x: { seat: "x", kind: "human", you: false, nickname: "Lan", id: "abcdefghjkmn" },
            o: { seat: "o", kind: "human", you: true, nickname: "Bạn" },
          },
        }),
      }),
    };
    const host = await mount();
    caro.onEvent({ op: "caro_challenge", challenge: challenge() });
    await until(() => has(host, "beda-caro-incoming"), "banner");
    assert.match(textOf(host, "beda-caro-incoming-seconds"), /^(29|30)s$/);
    tap(host, "beda-caro-accept");
    await until(() => has(host, "beda-caro-match"), "match");
    assert.equal(has(host, "beda-caro-incoming"), false);
  });

  it("stays in the hall while a challenge waits for an answer", async () => {
    routes = { "POST /challenges/c1/decline": () => ({ data: { declined: true } }) };
    const host = await mount();
    assert.equal(caro.keepSocket, false);
    caro.onEvent({ op: "caro_challenge", challenge: challenge() });
    await until(() => caro.keepSocket, "kept for the banner");
    tap(host, "beda-caro-decline");
    await until(() => !caro.keepSocket, "released");
  });

  it("declines, and keeps the way to earn when accepting fails for lack of xu", async () => {
    routes = {
      "POST /challenges/c1/decline": () => ({ data: { declined: true } }),
      "POST /challenges/c2/accept": () => ({
        status: 409,
        error: { code: "insufficient_xu", required_xu: 10, balance_xu: 2 },
      }),
    };
    const host = await mount();
    caro.onEvent({ op: "caro_challenge", challenge: challenge() });
    await until(() => has(host, "beda-caro-incoming"), "banner");
    tap(host, "beda-caro-decline");
    await until(() => !has(host, "beda-caro-incoming"), "declined");
    assert.equal(posts("/challenges/c1/decline").length, 1);

    caro.onEvent({ op: "caro_challenge", challenge: { ...challenge(), challengeId: "c2" } });
    await until(() => has(host, "beda-caro-incoming"), "second banner");
    tap(host, "beda-caro-accept");
    await until(() => has(host, "beda-caro-earn-routine"), "earn links in the toast");
    assert.ok(has(host, "beda-caro-earn-checkin"));
  });

  it("offers skincare or a 0 xu rematch when she cannot cover the stake", async () => {
    routes = {
      "POST /challenges/c1/decline": () => ({ data: { declined: true } }),
      "POST /challenges": () => ({
        status: 201,
        data: caroChallengeWire({ challenge_id: "c9", stake: 0, to: { id: "abcdefghjkmn", nickname: "Lan" } }),
      }),
    };
    const host = await mount({ balance_xu: 2 });
    caro.onEvent({ op: "caro_challenge", challenge: challenge() });
    await until(() => has(host, "beda-caro-incoming"), "banner");
    assert.equal(prop(host, "beda-caro-accept", "disabled"), true);
    assert.ok(has(host, "beda-caro-earn-routine"));
    assert.ok(has(host, "beda-caro-earn-checkin"));
    assert.match(textOf(host, "beda-caro-casual"), /Rủ lại ván vui 0 xu/);

    tap(host, "beda-caro-casual");
    await until(() => has(host, "beda-caro-outgoing"), "0 xu challenge sent");
    assert.equal(posts("/challenges/c1/decline").length, 1);
    assert.deepEqual(posts("/challenges")[0]?.body, { target: "abcdefghjkmn", stake: 0 });
    assert.equal(has(host, "beda-caro-incoming"), false);
  });

  it("drops a challenge when it expires and tells the challenger about a decline", async () => {
    routes = {
      "POST /challenges": () => ({ status: 201, data: caroChallengeWire() }),
    };
    const host = await mount();
    caro.onEvent({ op: "caro_challenge", challenge: { ...challenge(), expiresAt: Date.now() - 500 } });
    await until(() => !has(host, "beda-caro-incoming"), "expired");

    caro.open({ kind: "player", id: "zzzzzzzzzzzz", name: "Bạn", gender: "female", look: DEFAULT_GAME_LOOK });
    await until(() => has(host, "beda-caro-sheet"), "sheet");
    tap(host, "beda-caro-submit");
    await until(() => has(host, "beda-caro-outgoing"), "waiting");
    caro.onEvent({ op: "caro_challenge_declined", challenge: challenge() });
    await until(() => has(host, "beda-caro-toast"), "notice");
    assert.equal(has(host, "beda-caro-outgoing"), false);
    assert.match(textOf(host, "beda-caro-toast"), /từ chối/);
  });
});

describe("the turn countdown", () => {
  it("never shows more than the time left when a new deadline arrives", async () => {
    const host = installMiniDom();
    const root = createRoot(host as unknown as HTMLElement);
    roots.push(root);
    const shown: number[] = [];
    function Probe({ deadline }: { deadline: number | null }) {
      const seconds = Math.ceil(useCountdown(deadline) / 1000);
      useLayoutEffect(() => {
        if (deadline != null) shown.push(seconds);
      });
      return null;
    }
    root.render(<Probe deadline={null} />);
    await new Promise((resolve) => setTimeout(resolve, 1200));
    root.render(<Probe deadline={Date.now() + 20_000} />);
    await until(() => shown.length > 0, "rendered");
    assert.deepEqual([...new Set(shown)], [20]);
  });
});

describe("the standard board", () => {
  it("restores the match from /status and places a stone with one tap", async () => {
    const host = await playing({ stones: { "4,4": "o" }, last_move: { row: 4, col: 4 } });
    routes["POST /matches/m1/moves"] = () => ({
      data: caroMatchWire({ stones: { "4,4": "o", "0,0": "x" }, turn: "o", turn_deadline: null, last_move: { row: 0, col: 0 } }),
    });
    assert.equal(prop(host, "beda-caro-board", "data-boss"), "false");
    assert.equal(has(host, "beda-caro-boss-plaque"), false);
    assert.ok(has(host, "beda-caro-last"));
    assert.equal(findAll(host, ({ props }) => String(props["data-testid"] ?? "").startsWith("beda-caro-cell-")).length, 100);
    assert.match(textOf(host, "beda-caro-status"), /Lượt của bạn · 1[34]s/);
    assert.match(textOf(host, "beda-caro-pot"), /Ván vui · 0 xu/);
    assert.equal(caroHoldsSeat(), true);

    tap(host, "beda-caro-cell-4-4");
    tap(host, "beda-caro-cell-0-0");
    await until(() => prop(host, "beda-caro-cell-0-0", "data-stone") === "x", "stone placed");
    assert.deepEqual(posts("/matches/m1/moves").map((call) => call.body), [{ row: 0, col: 0 }]);
    assert.match(textOf(host, "beda-caro-status"), /Bé Mây đang nghĩ/);
  });

  it("needs two taps on the same square when the 2-tap mode is on", async () => {
    const host = await playing();
    routes["POST /matches/m1/moves"] = () => ({ data: caroMatchWire({ stones: { "2,3": "x" }, turn: "o", turn_deadline: null }) });
    tap(host, "beda-caro-two-tap");
    await until(() => prop(host, "beda-caro-two-tap", "aria-checked") === true, "switch on");
    assert.equal(localStorage.getItem(CARO_TWO_TAP_KEY), "1");

    tap(host, "beda-caro-cell-1-1");
    await settle();
    tap(host, "beda-caro-cell-2-3");
    await until(() => String(prop(host, "beda-caro-cell-2-3", "className")).includes("is-aimed"), "aimed");
    assert.equal(posts("/matches/m1/moves").length, 0);
    tap(host, "beda-caro-cell-2-3");
    await until(() => posts("/matches/m1/moves").length === 1, "sent");
    assert.deepEqual(posts("/matches/m1/moves")[0]?.body, { row: 2, col: 3 });
  });

  it("opens and closes the ? rules without leaving the board", async () => {
    const host = await playing();
    assert.equal(has(host, "beda-caro-rules"), false);
    tap(host, "beda-caro-rules-toggle");
    await until(() => has(host, "beda-caro-rules"), "rules");
    const rules = textOf(host, "beda-caro-rules");
    for (const part of [/5 quân liên tiếp/, /20 giây/, /2 lượt liên tiếp/, /60 xu/]) assert.match(rules, part);
    assert.ok(has(host, "beda-caro-board"));
    tap(host, "beda-caro-rules-close");
    await until(() => !has(host, "beda-caro-rules"), "closed");
  });

  it("warns after the first timeout and confirms before giving up", async () => {
    const host = await playing({ timeout_warning: true, timeout_player: "x", stake: 5, pot: 10 });
    routes["POST /matches/m1/forfeit"] = () => ({
      data: caroMatchWire({ status: "finished", winner: "o", end_reason: "forfeit" }),
    });
    assert.ok(has(host, "beda-caro-warning"));
    tap(host, "beda-caro-forfeit");
    await until(() => has(host, "beda-caro-forfeit-confirm"), "confirm");
    assert.equal(posts("/matches/m1/forfeit").length, 0);
    tap(host, "beda-caro-forfeit-yes");
    await until(() => has(host, "beda-caro-result"), "result");
    assert.equal(prop(host, "beda-caro-result", "data-outcome"), "loss");
  });

  it("minimizes to a resume pill and keeps holding the seat", async () => {
    const host = await playing();
    tap(host, "beda-caro-minimize");
    await until(() => has(host, "beda-caro-resume"), "pill");
    assert.equal(has(host, "beda-caro-match"), false);
    assert.equal(caroHoldsSeat(), true);
    tap(host, "beda-caro-resume");
    await until(() => has(host, "beda-caro-match"), "back");
  });

  it("follows socket frames and releases the seat at the end", async () => {
    const host = await playing();
    const end = readCaroMatch(
      caroMatchWire({
        status: "finished",
        stones: { "0,0": "x", "0,1": "x", "0,2": "x", "0,3": "x", "0,4": "x" },
        winning_cells: [0, 1, 2, 3, 4].map((col) => ({ row: 0, col })),
        winner: "x",
        end_reason: "five_in_row",
        expressions: { winner: "smug_eyebrow", loser: "pouty" },
        result: caroResultWire(),
      }),
    )!;
    caro.onEvent({ op: "caro_match_end", match: end });
    await until(() => has(host, "beda-caro-result"), "result");
    assert.equal(prop(host, "beda-caro-result", "data-outcome"), "win");
    assert.match(String(prop(host, "beda-caro-cell-0-0", "className")), /is-win/);
    assert.match(textOf(host, "beda-caro-payout"), /\+10 xu/);
    assert.equal(caroHoldsSeat(), false);
    tap(host, "beda-caro-close");
    await until(() => !has(host, "beda-caro-match"), "closed");
  });
});

describe("the hidden Boss board", () => {
  it("draws the plaque, entrance flash, and framed board", async () => {
    const host = await playing({ is_boss_match: true });
    assert.equal(prop(host, "beda-caro-board", "data-boss"), "true");
    assert.ok(has(host, "beda-caro-boss-plaque"));
    assert.ok(has(host, "beda-caro-boss-flash"));
    assert.match(String(prop(host, "beda-caro-match", "className")), /is-boss/);
  });

  it("celebrates the first Boss win of the day", async () => {
    let crowned = false;
    routes = {
      "GET /status": () => ({
        data: caroStatusWire({
          active_match: crowned ? null : caroMatchWire({ is_boss_match: true }),
          has_caro_crown: crowned,
          boss_bonus_claimed_today: crowned,
        }),
      }),
    };
    const host = await mount({ active_match: caroMatchWire({ is_boss_match: true }) });
    await until(() => has(host, "beda-caro-match"), "match");
    caro.onEvent({
      op: "caro_match_end",
      match: readCaroMatch(
        caroMatchWire({
          status: "finished",
          is_boss_match: true,
          winner: "x",
          end_reason: "five_in_row",
          result: caroResultWire({ boss_first_win_bonus: 5, has_caro_crown: true }),
        }),
      )!,
    });
    crowned = true;
    await until(() => has(host, "beda-caro-boss-bonus"), "bonus");
    assert.match(textOf(host, "beda-caro-boss-bonus"), /\+5 xu thưởng thêm/);
    assert.equal(caro.status?.hasCaroCrown, true);
  });
});

describe("result faces", () => {
  it("draws every expression for both genders", () => {
    for (const gender of ["female", "male"] as const) {
      const drawn = new Set<string>();
      for (const expression of [...CARO_WINNER_EXPRESSIONS, ...CARO_LOSER_EXPRESSIONS, null]) {
        const markup = renderToStaticMarkup(
          <CaroFace expression={expression} gender={gender} look={DEFAULT_GAME_LOOK} label="Bé Da" />,
        );
        assert.match(markup, new RegExp(`data-expression="${expression ?? "calm"}"`));
        assert.match(markup, new RegExp(`data-gender="${gender}"`));
        drawn.add(markup.replace(/data-expression="[^"]*"/, ""));
      }
      assert.equal(drawn.size, 7, `${gender}: each face is drawn differently`);
    }
  });

  it("has a line for each expression in both languages", () => {
    for (const expression of [...CARO_WINNER_EXPRESSIONS, ...CARO_LOSER_EXPRESSIONS]) {
      assert.ok(vi.mascot.game.caro.quote[expression], `vi ${expression}`);
      assert.ok(en.mascot.game.caro.quote[expression], `en ${expression}`);
    }
    assert.equal(vi.mascot.game.caro.quote.smug_eyebrow, "Ủa, đánh thiệt chưa vậy?");
  });

  it("renders a draw with null expressions", async () => {
    const host = await playing();
    caro.onEvent({
      op: "caro_match_end",
      match: readCaroMatch(
        caroMatchWire({
          status: "finished",
          winner: "draw",
          end_reason: "draw",
          expressions: null,
          result: caroResultWire({ outcome: "draw", net_xu: 0 }),
        }),
      )!,
    });
    await until(() => has(host, "beda-caro-result"), "result");
    assert.equal(prop(host, "beda-caro-result", "data-outcome"), "draw");
    assert.equal(has(host, "beda-caro-quote"), false);
    assert.equal(findAll(host, ({ props }) => props["data-expression"] === "calm").length, 2);
  });
});

describe("the daily quest", () => {
  const ready = caroQuestWire({ wins_today: 2, completed: true, can_claim: true });
  const claimed = caroQuestWire({ wins_today: 2, completed: true, claimed: true, claimed_at: "2026-12-27T10:00:00+07:00" });

  it("spells out the reward on the lobby bar and opens the sheet on tap", async () => {
    const host = await mount({ daily_quest: caroQuestWire() });
    assert.equal(textOf(host, "beda-caro-hud-quest"), "🎁 Thắng 1 ván +10 xu");
    tap(host, "beda-caro-hud-quest");
    await until(() => has(host, "beda-caro-sheet"), "sheet");
    assert.equal(caro.sheet?.opponent.kind, "bot");
    assert.equal(posts("/matches").length, 0);
    assert.equal(prop(host, "beda-caro-quest", "data-state"), "progress");
    assert.equal(textOf(host, "beda-caro-quest-count"), "0/1");
    assert.equal(has(host, "beda-caro-claim"), false);
  });

  it("claims once, moves the wallet, and settles into the done state", async () => {
    let done = false;
    routes = {
      "GET /status": () => ({
        data: caroStatusWire({ balance_xu: done ? 13 : 3, daily_quest: done ? claimed : ready }),
      }),
      "POST /daily-quest/claim": () => {
        done = true;
        return { data: { claimed: true, reward_xu: 10, balance_xu: 13, daily_quest: claimed } };
      },
    };
    const host = await mount();
    await openSheet(host);
    assert.equal(prop(host, "beda-caro-quest", "data-state"), "ready");
    assert.match(textOf(host, "beda-caro-claim"), /Nhận \+10 xu/);

    tap(host, "beda-caro-claim");
    void caro.claimQuest();
    await until(() => prop(host, "beda-caro-quest", "data-state") === "claimed", "claimed");
    assert.equal(posts("/daily-quest/claim").length, 1);
    assert.equal(posts("/daily-quest/claim")[0]?.body, undefined);
    assert.match(textOf(host, "beda-caro-quest"), /✓ Đã nhận \+10 xu hôm nay/);
    assert.match(textOf(host, "beda-caro-balance"), /13/);
    assert.match(textOf(host, "beda-caro-toast"), /\+10 xu/);
    assert.equal(has(host, "beda-caro-hud-claim"), false);
  });

  it("claims from the lobby bar, then takes the pill away", async () => {
    let done = false;
    routes = {
      "GET /status": () => ({ data: caroStatusWire({ daily_quest: done ? claimed : ready }) }),
      "POST /daily-quest/claim": () => {
        done = true;
        return { data: { claimed: true, reward_xu: 10, balance_xu: 50, daily_quest: claimed } };
      },
    };
    const host = await mount({ daily_quest: ready });
    assert.equal(textOf(host, "beda-caro-hud-claim"), "🎁 Nhận +10 xu");
    tap(host, "beda-caro-hud-claim");
    await until(() => caro.status?.balanceXu === 50, "wallet");
    assert.equal(caro.status?.dailyQuest?.claimed, true);
    await until(() => !has(host, "beda-caro-hud-claim"), "claim pill gone");
    assert.equal(has(host, "beda-caro-hud-quest"), false);
    assert.equal(has(host, "beda-caro-hud"), false, "nothing left for a regular player");
  });

  it("keeps only the board button for an admin once claimed", async () => {
    isAdmin = true;
    const host = await mount({ daily_quest: claimed });
    assert.ok(has(host, "beda-caro-ranks-open"));
    assert.equal(has(host, "beda-caro-hud-quest"), false);
    assert.equal(has(host, "beda-caro-hud-claim"), false);
  });

  it("marks the quest done when the server says it was already claimed", async () => {
    let asked = false;
    routes = {
      "GET /status": () => ({ data: caroStatusWire({ daily_quest: asked ? claimed : ready }) }),
      "POST /daily-quest/claim": () => {
        asked = true;
        return { status: 409, error: { code: "daily_quest_already_claimed" } };
      },
    };
    const host = await mount();
    tap(host, "beda-caro-hud-claim");
    await until(() => has(host, "beda-caro-toast"), "notice");
    assert.match(textOf(host, "beda-caro-toast"), /đã nhận xu nhiệm vụ/);
    assert.equal(caro.status?.dailyQuest?.claimed, true);
  });

  it("puts the claim button on the winning result card", async () => {
    let quest = caroQuestWire();
    let balance = 40;
    routes = {
      "GET /status": () => ({
        data: caroStatusWire({ active_match: caroMatchWire(), daily_quest: quest, balance_xu: balance }),
      }),
      "POST /daily-quest/claim": () => {
        quest = claimed;
        balance = 60;
        return { data: { claimed: true, reward_xu: 10, balance_xu: 60, daily_quest: claimed } };
      },
    };
    const host = await mount();
    await until(() => has(host, "beda-caro-match"), "match");
    quest = ready;
    balance = 50;
    caro.onEvent({
      op: "caro_match_end",
      match: readCaroMatch(
        caroMatchWire({
          status: "finished",
          winner: "x",
          end_reason: "five_in_row",
          result: caroResultWire({ daily_quest_ready: true }),
        }),
      )!,
    });
    await until(() => has(host, "beda-caro-result-claim"), "claim on the result");
    assert.match(textOf(host, "beda-caro-result-claim"), /🎁 Hoàn thành nhiệm vụ ngày · Nhận \+10 xu/);

    tap(host, "beda-caro-result-claim");
    await until(() => has(host, "beda-caro-result-claimed"), "claimed on the result");
    assert.equal(posts("/daily-quest/claim").length, 1);
    assert.match(textOf(host, "beda-caro-payout"), /60/);
  });

  it("keeps the result card quiet when the win is not the quest win", async () => {
    const host = await playing();
    caro.onEvent({
      op: "caro_match_end",
      match: readCaroMatch(
        caroMatchWire({ status: "finished", winner: "x", end_reason: "five_in_row", result: caroResultWire() }),
      )!,
    });
    await until(() => has(host, "beda-caro-result"), "result");
    assert.equal(has(host, "beda-caro-result-claim"), false);
  });
});

describe("the weekly leaderboard for a regular player", () => {
  it("has no button on the lobby or the sheet, never opens, and never fetches", async () => {
    const host = await mount({ daily_quest: caroQuestWire() });
    assert.equal(has(host, "beda-caro-ranks-open"), false);
    assert.equal(textOf(host, "beda-caro-hud-quest"), "🎁 Thắng 1 ván +10 xu");
    await openSheet(host);
    assert.equal(has(host, "beda-caro-sheet-ranks"), false);

    caro.showLeaderboard(true);
    await settle();
    assert.equal(caro.leaderboardOpen, false);
    assert.equal(has(host, "beda-caro-ranks"), false);
    assert.equal(calls.some((call) => call.path === "/leaderboard"), false);
  });

  it("is one constant away from everyone", () => {
    assert.equal(CARO_LEADERBOARD_PUBLIC, false);
    assert.equal(canShowCaroLeaderboard(false), false);
    assert.equal(canShowCaroLeaderboard(true), true);
  });
});

describe("the weekly leaderboard for an admin", () => {
  beforeEach(() => {
    isAdmin = true;
  });
  const weekly = {
    week_key: "2026-12-21",
    resets_at: "2026-12-28T00:00:00+07:00",
    wins: 0,
    current_streak: 0,
    best_streak: 0,
    rank: 0,
    badge: "",
  };

  it("puts the streak, then the rank, on the lobby button", async () => {
    const streak = await mount({ weekly: { ...weekly, current_streak: 4, rank: 7 } });
    assert.equal(textOf(streak, "beda-caro-hud-pill"), "🔥4");
    roots.splice(0).forEach((root) => root.unmount());
    routes = {};
    const ranked = await mount({ weekly: { ...weekly, rank: 7 } });
    assert.equal(textOf(ranked, "beda-caro-hud-pill"), "#7");
    roots.splice(0).forEach((root) => root.unmount());
    routes = {};
    const idle = await mount({ weekly });
    assert.equal(has(idle, "beda-caro-hud-pill"), false);
  });

  it("lists the top rows, highlights you, and resets on Monday", async () => {
    routes = {
      "GET /leaderboard": () => ({
        data: caroLeaderboardWire({
          top: [
            caroRankRowWire(1, "Lan", { wins: 9, current_streak: 4, best_streak: 6 }),
            caroRankRowWire(2, "Mai"),
            caroRankRowWire(3, "Vy"),
            caroRankRowWire(4, "Bạn Tâm", { is_you: true }),
          ],
          me: caroRankRowWire(4, "Bạn Tâm", { is_you: true }),
        }),
      }),
    };
    const host = await mount();
    tap(host, "beda-caro-ranks-open");
    await until(() => has(host, "beda-caro-rank-1"), "rows");
    assert.match(textOf(host, "beda-caro-ranks"), /Bảng xếp hạng Caro tuần/);
    assert.match(textOf(host, "beda-caro-ranks"), /Làm mới Thứ Hai 00:00 giờ VN/);
    assert.match(textOf(host, "beda-caro-rank-1"), /🥇.*Lan.*🔥4.*9 thắng/);
    assert.match(textOf(host, "beda-caro-rank-2"), /🥈/);
    assert.match(textOf(host, "beda-caro-rank-3"), /🥉/);
    assert.match(textOf(host, "beda-caro-rank-4"), /#4/);
    assert.equal(prop(host, "beda-caro-rank-4", "data-you"), true);
    assert.equal(prop(host, "beda-caro-rank-1", "data-you"), false);
    assert.equal(prop(host, "beda-caro-ranks-me", "data-rank"), 4);
    tap(host, "beda-caro-ranks-close");
    await until(() => !has(host, "beda-caro-ranks"), "closed");
  });

  it("opens from the challenge sheet, with an empty board and an unranked footer", async () => {
    routes = { "GET /leaderboard": () => ({ data: caroLeaderboardWire() }) };
    const host = await mount();
    await openSheet(host);
    tap(host, "beda-caro-sheet-ranks");
    await until(() => has(host, "beda-caro-ranks-empty"), "empty");
    assert.match(textOf(host, "beda-caro-ranks-me"), /Chưa xếp hạng — thắng 1 ván để lên bảng!/);
    assert.equal(textOf(host, "beda-caro-me-wins"), "0");
    assert.match(textOf(host, "beda-caro-me-streak"), /0/);
    assert.equal(textOf(host, "beda-caro-me-best"), "0");
    assert.ok(has(host, "beda-caro-sheet"));
  });

  it("retries after a failed load", async () => {
    let failing = true;
    routes = {
      "GET /leaderboard": () =>
        failing ? { status: 500, error: { code: "internal" } } : { data: caroLeaderboardWire() },
    };
    const host = await mount();
    tap(host, "beda-caro-ranks-open");
    assert.equal(has(host, "beda-caro-ranks-error"), false);
    await until(() => has(host, "beda-caro-ranks-error"), "error");
    failing = false;
    tap(host, "beda-caro-ranks-retry");
    await until(() => has(host, "beda-caro-ranks-empty"), "loaded");
  });

  it("portals the ranks scrim onto the document body", async () => {
    routes = { "GET /leaderboard": () => ({ data: caroLeaderboardWire() }) };
    const host = await mount();
    tap(host, "beda-caro-ranks-open");
    await until(() => has(host, "beda-caro-ranks-scrim"), "scrim");
    const [scrim] = findAll(docBody(host), ({ props }) => props["data-testid"] === "beda-caro-ranks-scrim");
    assert.equal(scrim?.node.parentNode, docBody(host));
    assert.ok(has(host, "beda-caro-ranks-body"));
    const [dialog] = findAll(docBody(host), ({ props }) => props["data-testid"] === "beda-caro-ranks");
    const [body] = findAll(docBody(host), ({ props }) => props["data-testid"] === "beda-caro-ranks-body");
    const [me] = findAll(docBody(host), ({ props }) => props["data-testid"] === "beda-caro-ranks-me");
    assert.equal(me?.node.parentNode, dialog?.node);
    assert.notEqual(me?.node.parentNode, body?.node);
  });
});

describe("caro modal layout css", () => {
  const css = fs.readFileSync(
    path.join(path.dirname(fileURLToPath(import.meta.url)), "be-da-caro.css"),
    "utf8",
  );

  it("centers sheets from 720px width without a min-height gate and scrolls rank rows in the body", () => {
    assert.doesNotMatch(css, /@media \(min-width: 720px\) and \(min-height: 720px\)/);
    assert.match(css, /\.beda-caro-ranks-body[\s\S]*overflow-y: auto/);
    assert.match(css, /\.beda-caro-ranks[\s\S]*max-height: calc\(100dvh - 32px\)/);
    assert.match(css, /\.beda-caro-sheet[\s\S]*max-height: calc\(100dvh - 32px\)/);
  });
});

describe("the shared lobby", () => {
  function markup(patch: Partial<LobbyActor>) {
    const friend: LobbyActor = {
      id: "abcdefghjkmn",
      nickname: "Lan",
      look: DEFAULT_GAME_LOOK,
      x: 0.3,
      y: 0.6,
      facing: "right",
      pose: null,
      walking: false,
      sample: false,
      ...patch,
    };
    return renderToStaticMarkup(
      <NextIntlClientProvider locale="vi" messages={vi} timeZone="Asia/Ho_Chi_Minh">
        <BeDaLobby
          sky="morning"
          locale="vi"
          player={resolveBeDaView({ snapshot: defaultSnapshot(), missedDays: 0, sessionHappy: true, locale: "vi" })}
          dragLabel="Kéo để đi"
          look={DEFAULT_GAME_LOOK}
          actors={[friend]}
          you={{ x: 0.5, y: 0.6, facing: "right", pose: null, nickname: "Bạn" }}
          live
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
          onChallenge={() => undefined}
        />
      </NextIntlClientProvider>,
    );
  }

  it("offers the challenge on live players and companions", () => {
    assert.match(markup({}), /data-testid="beda-caro-challenge"[^>]*>.*Solo cờ caro/);
    assert.match(markup({ isBot: true, persona: "be_may" }), /data-testid="beda-caro-challenge"/);
    assert.doesNotMatch(markup({ sample: true }), /data-testid="beda-caro-challenge"/);
  });

  it("wears the weekly crown and the streak overhead, next to the Boss crown", () => {
    const all = markup({ caroWeeklyRank: 2, caroWinStreak: 5, hasCaroCrown: true });
    assert.match(all, /data-testid="beda-caro-winner-head"/);
    assert.match(all, /class="beda-caro-medal is-2"/);
    assert.match(all, /aria-label="Top 2 cờ caro tuần"/);
    assert.match(all, /🔥(<!-- -->)?5/);
    assert.match(all, /data-testid="beda-caro-crown"/);
    assert.match(all, /data-testid="beda-caro-winner-card"/);
    assert.doesNotMatch(markup({}), /data-testid="beda-caro-winner-/);
    assert.doesNotMatch(markup({ caroWinStreak: 2 }), /data-testid="beda-caro-streak"/);
  });

  it("crowns only the players the server crowns", () => {
    assert.match(markup({ hasCaroCrown: true }), /data-testid="beda-caro-crown"/);
    assert.doesNotMatch(markup({}), /data-testid="beda-caro-crown"/);
  });
});
