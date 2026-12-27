/**
 * The caro controller and layer on a fake API.
 * No `React.act`: the build runs these tests with NODE_ENV=production.
 */
import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";
import { useLayoutEffect } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";

import { CaroFace } from "@/components/mascot/game/be-da-caro-face";
import { CaroLayer } from "@/components/mascot/game/be-da-caro-layer";
import { CARO_TWO_TAP_KEY } from "@/components/mascot/game/be-da-caro-match";
import { useCountdown } from "@/components/mascot/game/be-da-caro-parts";
import { BeDaLobby } from "@/components/mascot/game/be-da-lobby";
import { botCard, useCaro, type CaroController } from "@/components/mascot/game/use-caro";
import { AUTH_TOKEN_STORAGE_KEY } from "@/lib/auth-token";
import {
  CARO_LOSER_EXPRESSIONS,
  CARO_WINNER_EXPRESSIONS,
  readCaroChallenge,
  readCaroMatch,
} from "@/lib/mascot/game/caro";
import { caroHoldsSeat } from "@/lib/mascot/game/caro-hold";
import type { LobbyActor } from "@/lib/mascot/game/lobby-live";
import { DEFAULT_GAME_LOOK } from "@/lib/mascot/game/look";
import { defaultSnapshot, resolveBeDaView } from "@/lib/mascot/model";
import en from "@/messages/en.json";
import vi from "@/messages/vi.json";
import { caroChallengeWire, caroMatchWire, caroResultWire, caroStatusWire } from "@/test/caro-fixtures";
import { byTestId, click, installMiniDom, settle, type MiniNode } from "@/test/mini-dom";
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
let earned = 0;

function Harness() {
  caro = useCaro({ enabled: true, live: true });
  return (
    <CaroLayer
      caro={caro}
      me={{ gender: "female", look: DEFAULT_GAME_LOOK }}
      locale="vi"
      onEarnXu={() => {
        earned += 1;
      }}
    />
  );
}

const roots: { unmount: () => void }[] = [];

afterEach(() => {
  roots.splice(0).forEach((root) => root.unmount());
  routes = {};
});

async function mount(status: Record<string, unknown> = {}) {
  const host = installMiniDom();
  const exp = Math.floor(Date.now() / 1000) + 3600;
  localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, `x.${btoa(JSON.stringify({ exp }))}.x`);
  calls = [];
  earned = 0;
  routes = { "GET /status": () => ({ data: caroStatusWire(status) }), ...routes };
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

const has = (host: MiniNode, testId: string) => byTestId(host, testId) != null;
const prop = (host: MiniNode, testId: string, name: string) =>
  (byTestId(host, testId) as Record<string, unknown> | null)?.[name];
const textOf = (host: MiniNode, testId: string): string => {
  const [found] = findAll(host, ({ props }) => props["data-testid"] === testId);
  const read = (node: MiniNode): string =>
    node.nodeType === 3 ? String(node.textContent) : node.childNodes.map(read).join("") || String(node.textContent ?? "");
  return found ? read(found.node) : "";
};
const posts = (path: string) => calls.filter((call) => call.method === "POST" && call.path === path);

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

    click(host, "beda-caro-stake-10");
    await until(() => prop(host, "beda-caro-stake-10", "aria-checked") === true, "selected");
    click(host, "beda-caro-submit");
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
    click(host, "beda-caro-submit");
    await until(() => has(host, "beda-caro-outgoing"), "waiting");
    assert.deepEqual(posts("/challenges")[0]?.body, { target: "abcdefghjkmn", stake: 0 });
    assert.equal(caroHoldsSeat(), true);
    click(host, "beda-caro-cancel");
    await until(() => !has(host, "beda-caro-outgoing"), "cancelled");
    assert.ok(calls.some((call) => call.method === "DELETE" && call.path === "/challenges/c1"));
  });

  it("points to today's quests when the xu runs short", async () => {
    const host = await mount({ balance_xu: 3 });
    await openSheet(host);
    click(host, "beda-caro-stake-5");
    await until(() => has(host, "beda-caro-earn"), "earn button");
    assert.equal(prop(host, "beda-caro-submit", "disabled"), true);
    assert.match(textOf(host, "beda-caro-problem"), /ván này cần 5 xu/);
    click(host, "beda-caro-earn");
    await until(() => !has(host, "beda-caro-sheet"), "sheet closes");
    assert.equal(earned, 1);
    assert.equal(posts("/matches").length, 0);
  });

  it("suggests a 0 xu match when the server says the pair hit its daily limit", async () => {
    routes = {
      "POST /challenges": () => ({ status: 409, error: { code: "opponent_daily_limit", limit: 3 } }),
    };
    const host = await mount();
    caro.open({ kind: "player", id: "abcdefghjkmn", name: "Lan", gender: "female", look: DEFAULT_GAME_LOOK }, 5);
    await until(() => has(host, "beda-caro-sheet"), "sheet");
    click(host, "beda-caro-submit");
    await until(() => has(host, "beda-caro-casual"), "casual button");
    assert.match(textOf(host, "beda-caro-problem"), /đủ 3 ván góp xu/);
    click(host, "beda-caro-casual");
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
    click(host, "beda-caro-submit");
    await until(() => has(host, "beda-caro-resume-problem"), "resume offer");
    assert.equal(has(host, "beda-caro-match"), false);
    click(host, "beda-caro-resume-problem");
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
    click(host, "beda-caro-accept");
    await until(() => has(host, "beda-caro-match"), "match");
    assert.equal(has(host, "beda-caro-incoming"), false);
  });

  it("stays in the hall while a challenge waits for an answer", async () => {
    routes = { "POST /challenges/c1/decline": () => ({ data: { declined: true } }) };
    const host = await mount();
    assert.equal(caro.keepSocket, false);
    caro.onEvent({ op: "caro_challenge", challenge: challenge() });
    await until(() => caro.keepSocket, "kept for the banner");
    click(host, "beda-caro-decline");
    await until(() => !caro.keepSocket, "released");
  });

  it("declines, and keeps the earn button when accepting fails for lack of xu", async () => {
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
    click(host, "beda-caro-decline");
    await until(() => !has(host, "beda-caro-incoming"), "declined");
    assert.equal(posts("/challenges/c1/decline").length, 1);

    caro.onEvent({ op: "caro_challenge", challenge: { ...challenge(), challengeId: "c2" } });
    await until(() => has(host, "beda-caro-incoming"), "second banner");
    click(host, "beda-caro-accept");
    await until(() => has(host, "beda-caro-earn"), "earn button in the toast");
    click(host, "beda-caro-earn");
    assert.equal(earned, 1);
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
    click(host, "beda-caro-submit");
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

    click(host, "beda-caro-cell-4-4");
    click(host, "beda-caro-cell-0-0");
    await until(() => prop(host, "beda-caro-cell-0-0", "data-stone") === "x", "stone placed");
    assert.deepEqual(posts("/matches/m1/moves").map((call) => call.body), [{ row: 0, col: 0 }]);
    assert.match(textOf(host, "beda-caro-status"), /Bé Mây đang nghĩ/);
  });

  it("needs two taps on the same square when the 2-tap mode is on", async () => {
    const host = await playing();
    routes["POST /matches/m1/moves"] = () => ({ data: caroMatchWire({ stones: { "2,3": "x" }, turn: "o", turn_deadline: null }) });
    click(host, "beda-caro-two-tap");
    await until(() => prop(host, "beda-caro-two-tap", "aria-checked") === true, "switch on");
    assert.equal(localStorage.getItem(CARO_TWO_TAP_KEY), "1");

    click(host, "beda-caro-cell-1-1");
    await settle();
    click(host, "beda-caro-cell-2-3");
    await until(() => String(prop(host, "beda-caro-cell-2-3", "className")).includes("is-aimed"), "aimed");
    assert.equal(posts("/matches/m1/moves").length, 0);
    click(host, "beda-caro-cell-2-3");
    await until(() => posts("/matches/m1/moves").length === 1, "sent");
    assert.deepEqual(posts("/matches/m1/moves")[0]?.body, { row: 2, col: 3 });
  });

  it("opens and closes the ? rules without leaving the board", async () => {
    const host = await playing();
    assert.equal(has(host, "beda-caro-rules"), false);
    click(host, "beda-caro-rules-toggle");
    await until(() => has(host, "beda-caro-rules"), "rules");
    const rules = textOf(host, "beda-caro-rules");
    for (const part of [/5 quân liên tiếp/, /20 giây/, /2 lượt liên tiếp/, /60 xu/]) assert.match(rules, part);
    assert.ok(has(host, "beda-caro-board"));
    click(host, "beda-caro-rules-close");
    await until(() => !has(host, "beda-caro-rules"), "closed");
  });

  it("warns after the first timeout and confirms before giving up", async () => {
    const host = await playing({ timeout_warning: true, timeout_player: "x", stake: 5, pot: 10 });
    routes["POST /matches/m1/forfeit"] = () => ({
      data: caroMatchWire({ status: "finished", winner: "o", end_reason: "forfeit" }),
    });
    assert.ok(has(host, "beda-caro-warning"));
    click(host, "beda-caro-forfeit");
    await until(() => has(host, "beda-caro-forfeit-confirm"), "confirm");
    assert.equal(posts("/matches/m1/forfeit").length, 0);
    click(host, "beda-caro-forfeit-yes");
    await until(() => has(host, "beda-caro-result"), "result");
    assert.equal(prop(host, "beda-caro-result", "data-outcome"), "loss");
  });

  it("minimizes to a resume pill and keeps holding the seat", async () => {
    const host = await playing();
    click(host, "beda-caro-minimize");
    await until(() => has(host, "beda-caro-resume"), "pill");
    assert.equal(has(host, "beda-caro-match"), false);
    assert.equal(caroHoldsSeat(), true);
    click(host, "beda-caro-resume");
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
    click(host, "beda-caro-close");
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
    const host = await playing({ is_boss_match: true });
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
    assert.match(markup({}), /data-testid="beda-caro-challenge"[^>]*>.*Thách đấu góp xu/);
    assert.match(markup({ isBot: true, persona: "be_may" }), /data-testid="beda-caro-challenge"/);
    assert.doesNotMatch(markup({ sample: true }), /data-testid="beda-caro-challenge"/);
  });

  it("crowns only the players the server crowns", () => {
    assert.match(markup({ hasCaroCrown: true }), /data-testid="beda-caro-crown"/);
    assert.doesNotMatch(markup({}), /data-testid="beda-caro-crown"/);
  });
});
