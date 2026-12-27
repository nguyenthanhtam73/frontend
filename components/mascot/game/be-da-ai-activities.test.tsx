/**
 * The AI companion activities on a stubbed API: quiz, lost item, wash timer,
 * friendship book, room visitor, the DaDiary exit, and «Mời vào phòng».
 * No `React.act`: the build runs these tests with NODE_ENV=production.
 */
import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { useState, type ReactNode } from "react";
import { NextIntlClientProvider } from "next-intl";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider, useQueryClient } from "@tanstack/react-query";

import { BeDaActivitiesPill, BeDaActivitiesSheet } from "@/components/mascot/game/be-da-activities";
import { DaDiaryExit } from "@/components/mascot/game/be-da-exit";
import { BeDaGameView } from "@/components/mascot/game/be-da-game-view";
import { BeDaLobbyAiInvite } from "@/components/mascot/game/be-da-lobby-ai-invite";
import { BeDaLostCard, BeDaLostMarker } from "@/components/mascot/game/be-da-lost-item";
import { BeDaRoomVisitor } from "@/components/mascot/game/be-da-room-visitor";
import { BeDaSpaRoom } from "@/components/mascot/game/be-da-spa-room";
import { useAiActivities, type AiActivities, type AiNotice } from "@/components/mascot/game/use-ai-activities";
import { AUTH_TOKEN_STORAGE_KEY } from "@/lib/auth-token";
import { AI_PERSONAS, AI_PERSONA_NAMES } from "@/lib/mascot/game/companion";
import { DEFAULT_GAME_LOOK } from "@/lib/mascot/game/look";
import { XU_SHOP_QUERY_KEY } from "@/lib/mascot/game/xu-shop";
import { defaultSnapshot, resolveBeDaView } from "@/lib/mascot/model";
import vi from "@/messages/vi.json";
import { byTestId, click, installMiniDom, settle, type MiniNode } from "@/test/mini-dom";
import { findAll } from "@/test/react-tree";

const CODE = "DA7K2M";
const calls: string[] = [];

type Route = (body: Record<string, unknown>) => Response;
let routes: Record<string, Route> = {};

const ok = (data: unknown, status = 200) => Response.json({ success: true, data }, { status });
const fail = (status: number, error: Record<string, unknown>) =>
  Response.json({ success: false, error: { message: "no", ...error } }, { status });

// Never restored: a late request from a finished test must not reach a real network.
globalThis.fetch = (async (input: unknown, init?: RequestInit) => {
  const path = new URL(String(input), "http://stub.invalid").pathname.replace("/api/v1/mascot/", "");
  const key = `${init?.method ?? "GET"} ${path}`;
  const body = String(init?.body ?? "");
  if (path.startsWith("ai-activities") || path.startsWith("rooms")) calls.push(`${key} ${body}`.trim());
  return routes[key]?.(body ? (JSON.parse(body) as Record<string, unknown>) : {}) ?? ok({});
}) as typeof fetch;

const companion = (persona: (typeof AI_PERSONAS)[number], level: number) => ({
  persona,
  name: AI_PERSONA_NAMES[persona],
  gender: persona === "be_gio" || persona === "be_mam" ? "male" : "female",
  look: { outfit: "outfit_hoodie", hair: "hair_high_pony", accessory: "" },
  level,
  points: level >= 5 ? 300 : 40,
  next_level_points: level >= 5 ? null : 80,
  daily_points: 10,
  daily_points_cap: 30,
  today_story: `Chuyện da của ${AI_PERSONA_NAMES[persona]}`,
  milestones: [
    { level: 2, points: 30, coins: 10, unlocked: level >= 2 },
    { level: 3, points: 80, coins: 15, unlocked: level >= 3 },
    { level: 4, points: 160, coins: 20, unlocked: level >= 4 },
    { level: 5, points: 280, coins: 30, unlocked: level >= 5 },
  ],
});

const quizOpen = {
  day: "2026-12-26",
  question_id: "q1",
  host_persona: "be_cam",
  host_name: "Chii",
  prompt: "Bôi lại kem chống nắng khi nào?",
  options: [
    { id: "a", label: "Mỗi 2 giờ" },
    { id: "b", label: "Một lần là đủ" },
    { id: "c", label: "Khi thấy rát" },
  ],
  answered: false,
};
const quizDone = {
  ...quizOpen,
  answered: true,
  selected_index: 1,
  correct: false,
  correct_index: 0,
  explanation: "Kem yếu dần theo giờ.",
  coins_awarded: 3,
};

const friendship = (persona: string, extra: Record<string, unknown> = {}) => ({
  persona,
  name: AI_PERSONA_NAMES[persona as keyof typeof AI_PERSONA_NAMES],
  level: 2,
  points: 50,
  points_added: 10,
  next_level_points: 80,
  daily_points: 20,
  daily_points_cap: 30,
  leveled_up: false,
  new_level: null,
  milestone_coins_awarded: 0,
  ...extra,
});

const summary = (over: Record<string, unknown> = {}) => ({
  day: "2026-12-26",
  coin_balance: 100,
  quiz: quizOpen,
  lost_item: {
    day: "2026-12-26",
    item_id: "pocket_mirror",
    item_name: "gương nhỏ",
    owner_persona: "be_tra",
    owner_name: "Thảo Vy",
    hint: "Gần ghế đá.",
    x: 0.58,
    y: 0.7,
    claimed: false,
  },
  wash_timer: { target_seconds: 60, min_seconds: 55, reward_coins: 5, daily_reward_claimed: false },
  companions: [...AI_PERSONAS].reverse().map((persona) => companion(persona, persona === "be_suong" ? 5 : 2)),
  room_visitor: {
    day: "2026-12-26",
    persona: "be_gio",
    name: "Gia Huy",
    gender: "male",
    look: { outfit: "outfit_boy_tee", hair: "hair_boy_short", accessory: "" },
    level: 2,
    greeting: "Tớ ghé chơi nè!",
    greeted_today: false,
  },
  ...over,
});

const notices: AiNotice[] = [];
let ai: AiActivities;
let client: QueryClient;

function Harness({ children }: { children: (ai: AiActivities) => ReactNode }) {
  ai = useAiActivities({ enabled: true, userId: "u1", notify: (notice) => notices.push(notice) });
  client = useQueryClient();
  return <div data-testid="harness">{children(ai)}</div>;
}

const roots: { unmount: () => void }[] = [];

function mount(node: ReactNode, { compact = false } = {}): MiniNode {
  const host = installMiniDom();
  class Observer {
    observe() {}
    disconnect() {}
  }
  Object.assign(globalThis, {
    ResizeObserver: Observer,
    MutationObserver: Observer,
    matchMedia: (query: string) => ({
      matches: compact && query.includes("max-width: 599px"),
      addEventListener() {},
      removeEventListener() {},
    }),
  });
  // The shared room's camera reads layout, which the mini DOM does not have.
  const doc = document as unknown as { createElement: (name: string) => object };
  const create = doc.createElement;
  const box = { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 };
  doc.createElement = (name) =>
    Object.assign(create(name), {
      append() {},
      closest: () => null,
      getBoundingClientRect: () => box,
      querySelectorAll: () => [],
      classList: { add() {}, remove() {}, toggle() {} },
    });
  Object.assign(globalThis, {
    getComputedStyle: () => ({ getPropertyValue: () => "", paddingRight: "0" }),
    requestAnimationFrame: () => 1,
    cancelAnimationFrame: () => {},
  });
  const exp = Math.floor(Date.now() / 1000) + 3600;
  localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, `x.${btoa(JSON.stringify({ exp }))}.x`);
  const root = createRoot(host as unknown as HTMLElement);
  roots.push(root);
  root.render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <NextIntlClientProvider locale="vi" messages={vi} timeZone="Asia/Ho_Chi_Minh">
        {node}
      </NextIntlClientProvider>
    </QueryClientProvider>,
  );
  return host;
}

afterEach(async () => {
  for (const root of roots.splice(0)) root.unmount();
  await settle();
  calls.length = 0;
  notices.length = 0;
  routes = {};
});

function text(node: MiniNode): string {
  if (node.childNodes.length === 0) return String((node as { nodeValue?: unknown }).nodeValue ?? node.textContent ?? "");
  return node.childNodes.map(text).join("");
}

const has = (host: MiniNode, testId: string) => byTestId(host, testId) != null;
const textOf = (host: MiniNode, testId: string) => {
  const found = findAll(host, ({ props }) => props["data-testid"] === testId)[0];
  return found ? text(found.node) : "";
};
const prop = (host: MiniNode, testId: string, name: string) =>
  (byTestId(host, testId) as Record<string, unknown> | null)?.[name];

async function until(check: () => boolean, rounds = 20) {
  for (let i = 0; i < rounds && !check(); i += 1) await settle(check);
  assert.ok(check(), "timed out");
}

function Sheet({ tab, onFind = () => undefined }: { tab?: "quiz" | "lost" | "wash" | "friends"; onFind?: () => void }) {
  return (
    <Harness>
      {(state) => (
        <BeDaActivitiesSheet locale="vi" ai={state} initialTab={tab} onClose={() => undefined} onFindItem={onFind} />
      )}
    </Harness>
  );
}

describe("the daily quiz", () => {
  it("answers once, marks right and wrong, explains, and syncs the server balance", async () => {
    routes = {
      "GET ai-activities": () => ok(summary()),
      "POST ai-activities/quiz/answer": () =>
        ok({ ...quizDone, coin_balance: 103, friendship: friendship("be_cam", { leveled_up: true, new_level: 3, milestone_coins_awarded: 15 }) }),
    };
    const host = mount(<Sheet tab="quiz" />);
    await until(() => has(host, "beda-quiz-option-2"));
    client.setQueryData(XU_SHOP_QUERY_KEY, { balance: 100 });
    assert.equal(has(host, "beda-quiz-result"), false);

    click(host, "beda-quiz-option-1");
    await until(() => has(host, "beda-quiz-result"));
    assert.ok(calls.includes('POST ai-activities/quiz/answer {"option_index":1}'));
    assert.equal(prop(host, "beda-quiz-option-0", "className"), "is-right");
    assert.equal(prop(host, "beda-quiz-option-1", "className"), "is-wrong");
    assert.match(textOf(host, "beda-quiz-reward"), /\+3 xu/);
    assert.match(textOf(host, "beda-quiz-result"), /Kem yếu dần theo giờ\./);
    assert.match(textOf(host, "beda-ai-xp"), /\+10/);
    assert.match(textOf(host, "beda-ai-levelup"), /Chii.*3.*\+15 xu/);
    for (const i of [0, 1, 2]) assert.equal(prop(host, `beda-quiz-option-${i}`, "disabled"), true);
    assert.deepEqual(client.getQueryData(XU_SHOP_QUERY_KEY), { balance: 103 });
  });

  it("shows today's result without a way to submit again", async () => {
    routes = { "GET ai-activities": () => ok(summary({ quiz: quizDone })) };
    const host = mount(<Sheet tab="quiz" />);
    await until(() => has(host, "beda-quiz-result"));
    for (const i of [0, 1, 2]) assert.equal(prop(host, `beda-quiz-option-${i}`, "disabled"), true);
    assert.equal(calls.some((call) => call.startsWith("POST")), false);
  });

  it("reloads the day on 409 already_answered", async () => {
    let answered = false;
    routes = {
      "GET ai-activities": () => ok(summary(answered ? { quiz: quizDone } : {})),
      "POST ai-activities/quiz/answer": () => {
        answered = true;
        return fail(409, { code: "already_answered" });
      },
    };
    const host = mount(<Sheet tab="quiz" />);
    await until(() => has(host, "beda-quiz-option-0"));
    click(host, "beda-quiz-option-0");
    await until(() => has(host, "beda-quiz-result"));
    assert.equal(prop(host, "beda-ai-error", "data-code"), "already_answered");
  });

  it("puts a dot on the pill only while the quiz or lost item is waiting", () => {
    const html = (claimed: boolean) =>
      renderToStaticMarkup(
        <NextIntlClientProvider locale="vi" messages={vi} timeZone="Asia/Ho_Chi_Minh">
          <BeDaActivitiesPill
            summary={
              {
                quiz: { answered: true },
                lostItem: { claimed },
              } as never
            }
            onOpen={() => undefined}
          />
        </NextIntlClientProvider>,
      );
    assert.match(html(false), /data-testid="beda-ai-dot"/);
    assert.doesNotMatch(html(true), /beda-ai-dot/);
  });
});

function Lost({ onOpenCard }: { onOpenCard?: () => void }) {
  const [card, setCard] = useState(false);
  return (
    <Harness>
      {(state) => {
        const item = state.summary?.lostItem;
        if (!item) return null;
        return (
          <>
            {item.claimed ? null : (
              <BeDaLostMarker
                item={item}
                highlight={false}
                onOpen={() => {
                  setCard(true);
                  onOpenCard?.();
                }}
              />
            )}
            {card ? (
              <BeDaLostCard
                locale="vi"
                item={item}
                owner={state.summary?.companions[item.ownerPersona!]}
                busy={state.busy === "lost"}
                failed={state.problem?.action === "lost"}
                onClaim={state.claimLost}
                onClose={() => setCard(false)}
              />
            ) : null}
          </>
        );
      }}
    </Harness>
  );
}

describe("the lost item on the map", () => {
  it("sits at its world spot, is claimed once from its card, and leaves the map", async () => {
    routes = {
      "GET ai-activities": () => ok(summary()),
      "POST ai-activities/lost-item/claim": () =>
        ok({
          item_name: "gương nhỏ",
          owner_name: "Thảo Vy",
          coins_awarded: 5,
          coin_balance: 105,
          already_claimed: false,
          reply_message: "Cảm ơn bạn nha!",
          friendship: friendship("be_tra"),
        }),
    };
    const host = mount(<Lost />);
    await until(() => has(host, "beda-lost-marker"));
    assert.equal(prop(host, "beda-lost-marker", "data-item"), "pocket_mirror");
    assert.deepEqual(prop(host, "beda-lost-marker", "style"), { left: "57.99999999999999%", top: "70%" });

    (prop(host, "beda-lost-marker", "onClick") as (event: { stopPropagation: () => void }) => void)({
      stopPropagation() {},
    });
    await until(() => has(host, "beda-lost-claim"));
    assert.equal(textOf(host, "beda-lost-claim"), "Nhặt gương nhỏ trả cho Thảo Vy");
    click(host, "beda-lost-claim");
    await until(() => has(host, "beda-lost-card-done"));
    assert.equal(has(host, "beda-lost-marker"), false);
    assert.match(textOf(host, "beda-ai-xp"), /\+10/);
    assert.deepEqual(notices, [{ kind: "gift", name: "Thảo Vy", message: "Cảm ơn bạn nha!", coins: 5 }]);
  });

  it("offers «Tìm đồ» in the sheet with the hint", async () => {
    let found = 0;
    routes = { "GET ai-activities": () => ok(summary()) };
    const host = mount(<Sheet tab="lost" onFind={() => (found += 1)} />);
    await until(() => has(host, "beda-lost-find"));
    assert.match(textOf(host, "beda-ai-panel-lost"), /Gần ghế đá\./);
    click(host, "beda-lost-find");
    assert.equal(found, 1);
  });
});

const session = (over: Record<string, unknown> = {}) => ({
  session_id: "wash-1",
  persona: "be_gio",
  persona_name: "Gia Huy",
  target_seconds: 2,
  min_seconds: 1,
  daily_reward_claimed: false,
  coaching_lines: [
    { at_second: 0, text: "Làm ướt mặt nhé." },
    { at_second: 1, text: "Xoa tròn nhẹ nhàng." },
  ],
  ...over,
});

async function startWash(host: MiniNode) {
  await until(() => has(host, "beda-wash-pick-be_gio"));
  for (const persona of AI_PERSONAS) assert.ok(has(host, `beda-wash-pick-${persona}`), persona);
  click(host, "beda-wash-pick-be_gio");
  await until(() => prop(host, "beda-wash-pick-be_gio", "aria-checked") === true);
  click(host, "beda-wash-start");
  await until(() => has(host, "beda-wash-running"));
  assert.ok(calls.includes('POST ai-activities/wash-timer/start {"persona":"be_gio"}'));
}

describe("the 60 second face wash", () => {
  it("holds the finish button until the server's minimum", async () => {
    routes = {
      "GET ai-activities": () => ok(summary()),
      "POST ai-activities/wash-timer/start": () => ok(session({ target_seconds: 60, min_seconds: 55 })),
    };
    const host = mount(<Sheet tab="wash" />);
    await startWash(host);
    assert.equal(prop(host, "beda-wash-complete", "disabled"), true);
    assert.equal(textOf(host, "beda-wash-left"), "60s");
    assert.match(textOf(host, "beda-wash-coach"), /Gia Huy: Làm ướt mặt nhé\./);
  });

  it("completes, pays +5 xu, and moves the coach on", async () => {
    routes = {
      "GET ai-activities": () => ok(summary()),
      "POST ai-activities/wash-timer/start": () => ok(session()),
      "POST ai-activities/wash-timer/complete": () =>
        ok({ persona: "be_gio", coins_awarded: 5, coin_balance: 105, reply_message: "Sạch tinh!", friendship: friendship("be_gio") }),
    };
    const host = mount(<Sheet tab="wash" />);
    await startWash(host);
    await until(() => prop(host, "beda-wash-complete", "disabled") === false);
    assert.match(textOf(host, "beda-wash-coach"), /Xoa tròn nhẹ nhàng\./);
    click(host, "beda-wash-complete");
    await until(() => has(host, "beda-wash-done"));
    assert.ok(calls.includes('POST ai-activities/wash-timer/complete {"session_id":"wash-1"}'));
    assert.match(textOf(host, "beda-wash-reward"), /\+5 xu/);
    assert.match(textOf(host, "beda-wash-done"), /Sạch tinh!/);
  });

  it("says the daily xu was taken on a replay", async () => {
    routes = {
      "GET ai-activities": () => ok(summary()),
      "POST ai-activities/wash-timer/start": () => ok(session({ daily_reward_claimed: true })),
      "POST ai-activities/wash-timer/complete": () =>
        ok({ persona: "be_gio", coins_awarded: 0, coin_balance: 100, reply_message: "Hay quá!" }),
    };
    const host = mount(<Sheet tab="wash" />);
    await startWash(host);
    await until(() => prop(host, "beda-wash-complete", "disabled") === false);
    click(host, "beda-wash-complete");
    await until(() => has(host, "beda-wash-done"));
    assert.equal(textOf(host, "beda-wash-reward"), "Đã nhận xu hôm nay — da sạch tinh tươm!");
  });

  it("waits out too_early and starts over on session_expired", async () => {
    let tries = 0;
    routes = {
      "GET ai-activities": () => ok(summary()),
      "POST ai-activities/wash-timer/start": () => ok(session()),
      "POST ai-activities/wash-timer/complete": () => {
        tries += 1;
        return tries === 1
          ? fail(400, { code: "too_early", remaining_seconds: 1 })
          : fail(409, { code: "session_expired" });
      },
    };
    const host = mount(<Sheet tab="wash" />);
    await startWash(host);
    await until(() => prop(host, "beda-wash-complete", "disabled") === false);
    click(host, "beda-wash-complete");
    await until(() => has(host, "beda-ai-error"));
    assert.equal(prop(host, "beda-ai-error", "data-code"), "too_early");
    assert.equal(prop(host, "beda-wash-complete", "disabled"), true);
    await until(() => prop(host, "beda-wash-complete", "disabled") === false);
    click(host, "beda-wash-complete");
    await until(() => has(host, "beda-wash-start"));
    assert.equal(prop(host, "beda-ai-error", "data-code"), "session_expired");
  });

  it("stays stopped when the answer lands after «Dừng lại»", async () => {
    let release: () => void = () => undefined;
    routes = {
      "GET ai-activities": () => ok(summary()),
      "POST ai-activities/wash-timer/start": () => ok(session()),
      "POST ai-activities/wash-timer/complete": () =>
        new Response(
          new ReadableStream({
            start(controller) {
              release = () => {
                const body = JSON.stringify({ success: true, data: { coins_awarded: 5, coin_balance: 105 } });
                controller.enqueue(new TextEncoder().encode(body));
                controller.close();
              };
            },
          }),
          { headers: { "content-type": "application/json" } },
        ),
    };
    const host = mount(<Sheet tab="wash" />);
    await startWash(host);
    await until(() => prop(host, "beda-wash-complete", "disabled") === false);
    click(host, "beda-wash-complete");
    await until(() => prop(host, "beda-wash-complete", "disabled") === true);
    click(host, "beda-wash-cancel");
    await until(() => has(host, "beda-wash-start"));
    release();
    await until(() => ai.summary?.coinBalance === 105);
    assert.equal(has(host, "beda-wash-done"), false);
    assert.ok(has(host, "beda-wash-start"));
  });
});

describe("the friendship book", () => {
  it("lists all six by persona with level, bar, milestones, and today's story", async () => {
    routes = { "GET ai-activities": () => ok(summary()) };
    const host = mount(<Sheet tab="friends" />);
    await until(() => has(host, "beda-book-be_may"));
    for (const persona of AI_PERSONAS) {
      const card = textOf(host, `beda-book-${persona}`);
      assert.ok(card.startsWith(AI_PERSONA_NAMES[persona]), `${persona}: ${card.slice(0, 20)}`);
      assert.ok(card.includes(`Chuyện da của ${AI_PERSONA_NAMES[persona]}`), persona);
    }
    assert.match(textOf(host, "beda-book-be_may"), /Cấp 2\/5.*40\/80.*10\/30/);
    assert.match(textOf(host, "beda-book-be_suong"), /Cấp 5\/5.*Thân thiết tối đa/);
    const unlocked = findAll(host, ({ props }) => props["data-unlocked"] === "1").length;
    assert.equal(unlocked, 5 * 1 + 4);
  });

  it("follows a lobby ai_friendship frame and toasts a level up", async () => {
    let reads = 0;
    routes = {
      "GET ai-activities": () => {
        reads += 1;
        // Later reads stall, so the assertions see the frame's own numbers.
        return reads === 1 ? ok(summary()) : new Response(new ReadableStream({ start() {} }));
      },
    };
    const host = mount(<Sheet tab="friends" />);
    await until(() => has(host, "beda-book-be_may"));
    client.setQueryData(XU_SHOP_QUERY_KEY, { balance: 100 });
    ai.onFriendshipFrame({
      from: "maymaymaymay",
      name: "Minh Anh",
      persona: "be_may",
      pointsAdded: 2,
      points: 82,
      level: 3,
      leveledUp: true,
      milestoneCoinsAwarded: 15,
      balance: 115,
    });
    await until(() => /Cấp 3\/5/.test(textOf(host, "beda-book-be_may")));
    assert.match(textOf(host, "beda-book-be_may"), /82\/160.*12\/30/);
    assert.deepEqual(client.getQueryData(XU_SHOP_QUERY_KEY), { balance: 115 });
    assert.deepEqual(notices, [{ kind: "ai-friend", name: "Minh Anh", points: 2, level: 3, leveledUp: true, coins: 15 }]);
  });
});

function Visitor() {
  return (
    <Harness>
      {(state) =>
        state.summary?.roomVisitor ? (
          <BeDaRoomVisitor
            locale="vi"
            visitor={state.summary.roomVisitor}
            busy={state.busy === "greet"}
            onGreet={() => void state.greet()}
          />
        ) : null
      }
    </Harness>
  );
}

describe("the room visitor", () => {
  it("greets once, swaps to the reply, and counts the server's xu once", async () => {
    routes = {
      "GET ai-activities": () => ok(summary()),
      "POST ai-activities/room-visitor/greet": () =>
        ok({
          persona: "be_gio",
          already_greeted: false,
          reply_message: "Hihi, vui quá!",
          coins_awarded: 15,
          coin_balance: 115,
          friendship: friendship("be_gio", { points_added: 5, leveled_up: true, new_level: 3, milestone_coins_awarded: 15 }),
        }),
    };
    const host = mount(<Visitor />);
    await until(() => has(host, "beda-visitor-greet"));
    client.setQueryData(XU_SHOP_QUERY_KEY, { balance: 100 });
    assert.equal(prop(host, "beda-visitor", "data-gender"), "male");
    assert.equal(textOf(host, "beda-visitor-bubble"), "Tớ ghé chơi nè!");
    assert.equal(textOf(host, "beda-visitor-greet"), "Chào Gia Huy");
    click(host, "beda-visitor-greet");
    await until(() => textOf(host, "beda-visitor-bubble") === "Hihi, vui quá!");
    assert.equal(has(host, "beda-visitor-greet"), false);
    assert.deepEqual(client.getQueryData(XU_SHOP_QUERY_KEY), { balance: 115 });
    assert.deepEqual(notices, [{ kind: "ai-friend", name: "Gia Huy", points: 5, level: 3, leveledUp: true, coins: 15 }]);
  });
});

const player = resolveBeDaView({ snapshot: defaultSnapshot(), missedDays: 0, sessionHappy: false, locale: "vi" });

const view = (props: Partial<Parameters<typeof BeDaGameView>[0]>) => (
  <BeDaGameView
    locale="vi"
    tab="care"
    sky="morning"
    coinsLabel="100"
    streakLabel="3"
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
    hearts={1}
    streakKept
    giftTaken={false}
    player={player}
    burst={0}
    homeHref="/dashboard"
    onTab={() => undefined}
    onToggleSound={() => undefined}
    onSelectFriend={() => undefined}
    onFriendAction={() => undefined}
    onClaim={() => undefined}
    onLook={() => true}
    {...props}
  />
);

const spa = (
  <BeDaSpaRoom
    locale="vi"
    player={player}
    look={DEFAULT_GAME_LOOK}
    soundOn
    selectedId=""
    youPose={null}
    room={{ code: CODE, count: 1, cap: 8, guests: [], notice: null }}
    onSelect={() => undefined}
    onAction={() => undefined}
    onLeave={() => undefined}
    onLobby={() => undefined}
    onToggleSound={() => undefined}
  />
);

const page = (node: ReactNode) =>
  renderToStaticMarkup(
    <QueryClientProvider client={new QueryClient()}>
      <NextIntlClientProvider locale="vi" messages={vi} timeZone="Asia/Ho_Chi_Minh">
        {node}
      </NextIntlClientProvider>
    </QueryClientProvider>,
  );

const exits = (html: string) => html.match(/<a [^>]*data-testid="beda-dadiary-exit"[^>]*>/g) ?? [];

describe("«Về DaDiary»", () => {
  it("is one link to the dashboard on the private room, the lobby, and the shared room", () => {
    for (const [name, html] of [
      ["private room", page(view({ tab: "care" }))],
      ["shared lobby", page(view({ tab: "lobby" }))],
      ["shared room", page(spa)],
    ] as const) {
      const links = exits(html);
      assert.equal(links.length, 1, name);
      assert.match(links[0]!, /href="\/(dashboard|check-in)"/, name);
      assert.match(links[0]!, /aria-label="Về DaDiary"/, name);
    }
  });

  it("stays on the phone shared room under the full header", async () => {
    routes = {};
    const host = mount(spa, { compact: true });
    await until(() => has(host, "beda-room-more"));
    assert.equal(prop(host, "beda-dadiary-exit", "href"), "/dashboard");
    assert.equal(prop(host, "beda-dadiary-exit", "className"), "beda-back beda-exit beda-spa-exit");
  });

  it("keeps the English prefix when asked", () => {
    const html = page(<DaDiaryExit href="/en/dashboard" />);
    assert.match(html, /href="\/en\/dashboard"/);
  });
});

const room = (members: number, aiPersona?: string) => ({
  code: CODE,
  name: "Phòng Cây Nhỏ",
  cap: 8,
  member_count: members,
  joined: true,
  created_at: new Date().toISOString(),
  ...(aiPersona
    ? { ai_buddy: { nickname: AI_PERSONA_NAMES[aiPersona as keyof typeof AI_PERSONA_NAMES], persona: aiPersona, is_bot: true } }
    : {}),
});

const went: string[] = [];
const invited: string[] = [];
const invite = () => (
  <BeDaLobbyAiInvite
    persona="be_gio"
    name="Gia Huy"
    onInvited={(code) => invited.push(code)}
    onOpenRoom={(code) => went.push(code)}
  />
);

async function ready(mine: unknown[], current?: unknown) {
  went.length = 0;
  invited.length = 0;
  routes = { ...routes, "GET rooms/mine": () => ok({ rooms: mine }), [`GET rooms/${CODE}`]: () => ok(current) };
  const host = mount(invite());
  await until(() => prop(host, "beda-friend-invite-room", "data-ready") === "1");
  return host;
}

describe("«Mời vào phòng»", () => {
  it("invites into the open room and offers the way in", async () => {
    routes = { [`POST rooms/${CODE}/ai-buddy`]: () => ok(room(2, "be_gio"), 201) };
    const host = await ready([room(2)], room(2));
    assert.equal(textOf(host, "beda-friend-invite-room"), "Mời vào phòng");
    click(host, "beda-friend-invite-room");
    await until(() => prop(host, "beda-friend-invite-room", "data-state") === "in-room");
    assert.ok(calls.includes(`POST rooms/${CODE}/ai-buddy {"persona":"be_gio"}`));
    assert.deepEqual(invited, [CODE]);
    assert.deepEqual(went, []);
    assert.equal(textOf(host, "beda-friend-invite-room"), "Đã ở trong phòng");
  });

  it("is disabled for a buddy already there or a full room", async () => {
    const here = await ready([room(2, "be_gio")], room(2, "be_gio"));
    assert.equal(textOf(here, "beda-friend-invite-room"), "Đã ở trong phòng");
    assert.equal(prop(here, "beda-friend-invite-room", "disabled"), true);
    const full = await ready([room(8)], room(8));
    assert.equal(textOf(full, "beda-friend-invite-room"), "Phòng đã đủ 8 người");
    assert.equal(prop(full, "beda-friend-invite-room", "disabled"), true);
  });

  it("names a different buddy already in the room and can open it", async () => {
    const host = await ready([room(2, "be_may")], room(2, "be_may"));
    assert.equal(prop(host, "beda-friend-invite-room", "data-state"), "other");
    assert.match(textOf(host, "beda-friend-invite-room"), /Minh Anh/);
    click(host, "beda-friend-open-room");
    assert.deepEqual(went, [CODE]);
  });

  it("creates a room, brings the buddy, and walks in", async () => {
    routes = {
      "POST rooms": () => ok(room(1), 201),
      [`POST rooms/${CODE}/ai-buddy`]: () => ok(room(1, "be_gio"), 201),
    };
    const host = await ready([]);
    click(host, "beda-friend-invite-room");
    await until(() => went.length > 0);
    assert.deepEqual(went, [CODE]);
    assert.deepEqual(
      calls.filter((call) => call.startsWith("POST")),
      ["POST rooms", `POST rooms/${CODE}/ai-buddy {"persona":"be_gio"}`],
    );
  });

  it("uses the room the server says the player is already in", async () => {
    routes = {
      "POST rooms": () => fail(409, { code: "already_in_room", room_code: CODE }),
      [`POST rooms/${CODE}/ai-buddy`]: () => ok(room(2, "be_gio"), 201),
    };
    const host = await ready([]);
    click(host, "beda-friend-invite-room");
    await until(() => invited.length > 0);
    assert.deepEqual(invited, [CODE]);
  });

  it("sits beside «Đi dạo cùng» on the lobby menu, and the toast opens the room", () => {
    const actor = {
      id: "giyoxxxxxxxx",
      nickname: "Gia Huy",
      x: 0.4,
      y: 0.6,
      facing: "right" as const,
      pose: null,
      look: { outfit: "outfit_boy_tee", hair: "hair_boy_short", clip: null },
      gender: "male" as const,
      sample: false,
      isBot: true as const,
      persona: "be_gio",
    };
    const html = page(
      view({
        tab: "lobby",
        actors: [actor] as never,
        selectedFriendId: actor.id,
        lobbyFriendActions: () => invite(),
        toast: { kind: "ai-invited", name: "Gia Huy", code: CODE },
        onJoinRoom: () => undefined,
      }),
    );
    for (const id of ["wave", "heart", "cheer", "poke", "outfit", "follow", "invite-room"]) {
      assert.ok(html.includes(`data-testid="beda-friend-${id}"`), id);
    }
    assert.match(html, /Đã rủ Gia Huy vào phòng chung!/);
    assert.match(html, /data-testid="beda-toast-open-room"[^>]*>Mở phòng</);
  });
});
