import assert from "node:assert/strict";
import { after, afterEach, beforeEach, describe, it, mock } from "node:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { PathnameContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime";
import { NextIntlClientProvider } from "next-intl";
import { createRoot, type Root } from "react-dom/client";

import { CHIP_COLLAPSED_KEY } from "@/lib/mascot/diary-chip";
import { resetLoiSession } from "@/lib/mascot/loi-noi";
import { routineTodayQueryKey } from "@/lib/routine/today-query";
import { useAuthStore, type AuthUser } from "@/lib/stores/auth-store";
import { byTestId, click, installMiniDom, settle, type MiniNode } from "@/test/mini-dom";
import { savedRoutine, textOf, until } from "@/test/routine-harness";
import messages from "../../messages/vi.json";

const router = {
  push: () => {},
  replace: () => {},
  refresh: () => {},
  back: () => {},
  forward: () => {},
  prefetch: () => {},
};

const server = {
  routine: savedRoutine(),
  mood: "happy",
  levelUp: false,
  requests: [] as string[],
  unexpected: [] as string[],
};

/**
 * Stays installed for the whole process: a late request from a finished test
 * must never reach the real API.
 */
globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = new URL(String(input), "http://test.invalid");
  const request = `${init?.method ?? "GET"} ${url.pathname}`;
  server.requests.push(request);
  const ok = (data: unknown) =>
    new Response(JSON.stringify({ success: true, data }), { headers: { "Content-Type": "application/json" } });
  if (request === "GET /api/v1/me/mascot") {
    return ok({ mood: server.mood, intro_seen: true, level_up: server.levelUp });
  }
  if (request === "POST /api/v1/me/mascot/glow/seen") {
    server.levelUp = false;
    return ok({});
  }
  if (request === "GET /api/v1/me/streak") return ok({ current_streak: 1, longest_streak: 1 });
  if (request === "GET /api/v1/routines") return ok(server.routine);
  server.unexpected.push(request);
  return new Response("{}", { status: 404 });
}) as typeof fetch;

type Listener = (event: unknown) => void;

const listeners = new Map<string, Set<Listener>>();
let host: MiniNode;
let root: Root;
let client: QueryClient;

function install() {
  host = installMiniDom();
  listeners.clear();
  Object.assign(document, {
    querySelector: () => null,
    addEventListener: (type: string, listener: Listener) => {
      const set = listeners.get(type) ?? new Set();
      set.add(listener);
      listeners.set(type, set);
    },
    removeEventListener: (type: string, listener: Listener) => listeners.get(type)?.delete(listener),
  });
  Object.assign(globalThis, {
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
    MutationObserver: class {
      observe() {}
      disconnect() {}
    },
  });
  // Today's opening line is already said, so the contextual line shows at once.
  localStorage.setItem("beda-loi-seen:2026-12-26:mo_app_sang:", "1");
}

const fire = (type: string, event: unknown) => listeners.get(type)?.forEach((listener) => listener(event));

async function mount(pathname: string) {
  const { BeDaDiaryChip } = await import("@/components/mascot/be-da-diary-chip");
  client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  root = createRoot(host as unknown as HTMLElement);
  root.render(
    <AppRouterContext.Provider value={router}>
      <PathnameContext.Provider value={pathname}>
        <NextIntlClientProvider locale="vi" messages={messages} timeZone="Asia/Ho_Chi_Minh">
          <QueryClientProvider client={client}>
            <BeDaDiaryChip />
          </QueryClientProvider>
        </NextIntlClientProvider>
      </PathnameContext.Provider>
    </AppRouterContext.Provider>,
  );
  await settle(() => has("be-da-diary-chip"));
}

function unmount() {
  root.unmount();
  client.clear();
}

const has = (testId: string) => byTestId(host, testId) != null;
const prop = (testId: string, name: string) => (byTestId(host, testId) as Record<string, unknown> | null)?.[name];

function node(testId: string, from: MiniNode = host): MiniNode | null {
  const key = Object.keys(from).find((name) => name.startsWith("__reactProps$"));
  if (key && (from[key] as Record<string, unknown>)["data-testid"] === testId) return from;
  for (const child of from.childNodes) {
    const found = node(testId, child);
    if (found) return found;
  }
  return null;
}

const text = (testId: string) => {
  const found = node(testId);
  return found ? textOf(found) : "";
};

async function says(expected: string) {
  await until(() => text("be-da-chip-bubble") === expected, `bubble «${expected}», got «${text("be-da-chip-bubble")}»`);
}

const count = (line: string, value: number) => line.replace("{count}", String(value));
const chip = messages.mascot.chip;

function done(routine = savedRoutine(), sessions: ("morning" | "evening")[] = ["morning", "evening"]) {
  const next = { ...routine };
  for (const session of sessions) next[session] = next[session].map((step) => ({ ...step, completed: true }));
  return next;
}

describe("floating diary Bé Da", { concurrency: false }, () => {
  beforeEach(() => {
    // 09:00 in Vietnam: the morning session is open.
    mock.timers.enable({ apis: ["Date"], now: Date.parse("2026-12-26T02:00:00Z") });
    install();
    resetLoiSession();
    Object.assign(server, { routine: savedRoutine(), mood: "happy", levelUp: false });
    server.requests.length = 0;
    useAuthStore.setState({
      user: { id: "u1", onboarding_completed: true, features: { mascot: true } } as AuthUser,
      loading: false,
    });
  });

  afterEach(async () => {
    unmount();
    await settle();
    mock.timers.reset();
  });

  after(() => {
    assert.deepEqual(server.unexpected, []);
  });

  for (const [path, line] of [
    ["/check-in", chip.bubble.checkIn.morning],
    ["/routine", chip.bubble.routine.morning],
    ["/progress", chip.bubble.progress.morning],
    ["/cabinet", chip.bubble.other.morning],
  ] as const) {
    it(`${path} speaks about its own page and today's morning steps`, async () => {
      await mount(path);
      if (path === "/routine") client.setQueryData(routineTodayQueryKey, server.routine);
      await says(count(line, 2));
      assert.equal(prop("be-da-chip-dot", "data-notice"), "steps");
      assert.equal(prop("be-da-chip-bubble", "data-shown"), "true");
    });
  }

  for (const [position, clearance] of [
    ["fixed", "108px"],
    ["sticky", "0px"],
  ] as const) {
    it(`leaves ${clearance} under her for a ${position} save bar`, async () => {
      const saveBar = { offsetHeight: 108, getBoundingClientRect: () => ({ left: 0, right: 390 }) };
      Object.assign(document, { querySelectorAll: () => [saveBar] });
      Object.assign(document.documentElement, { clientWidth: 390 });
      Object.assign(globalThis, { getComputedStyle: () => ({ position, bottom: "0px" }) });
      await mount("/routine");
      const style = () => prop("be-da-diary-chip", "style") as Record<string, string>;
      await until(() => style()["--be-da-clearance"] === clearance, `clearance ${clearance}`);
    });
  }

  for (const [where, top, shown] of [
    ["under it", 700, "false"],
    ["clear of it", 400, "true"],
  ] as const) {
    it(`${shown === "true" ? "speaks" : "stays quiet"} with a control ${where}`, async () => {
      const box = (at: number) => ({ left: 200, right: 380, top: at, bottom: at + 30 });
      const create = document.createElement.bind(document);
      Object.assign(document, {
        createElement: (name: string) =>
          Object.assign(create(name), { getBoundingClientRect: () => box(690) }),
        querySelectorAll: (selector: string) =>
          selector.startsWith("main ") ? [{ getBoundingClientRect: () => box(top) }] : [],
      });
      Object.assign(globalThis, { getComputedStyle: () => ({ position: "static" }) });
      await mount("/check-in");
      await says(count(chip.bubble.checkIn.morning, 2));
      await until(() => prop("be-da-chip-bubble", "data-shown") === shown, `data-shown ${shown}`);
    });
  }

  it("reads the editor's cache on /routine instead of asking again", async () => {
    await mount("/routine");
    client.setQueryData(routineTodayQueryKey, done(server.routine, ["morning"]));
    await says(count(chip.bubble.later, 1));
    client.setQueryData(routineTodayQueryKey, done(server.routine));
    await says(chip.bubble.routine.done);
    assert.equal(server.requests.includes("GET /api/v1/routines"), false);
  });

  it("asks for today once elsewhere", async () => {
    await mount("/check-in");
    await says(count(chip.bubble.checkIn.morning, 2));
    assert.equal(server.requests.filter((request) => request === "GET /api/v1/routines").length, 1);
  });

  it("dozes with floating zzz and says who is waiting", async () => {
    server.mood = "sleepy";
    await mount("/progress");
    await says(count(chip.bubble.dozingPending, 3));
    assert.equal(has("be-da-chip-zzz"), true);
    assert.match(String(prop("be-da-diary-chip", "className")), /is-dozing/);
  });

  it("has no dot once everything is done and claimed", async () => {
    server.routine = done();
    localStorage.setItem("beda-game-chest-morning", "2026-12-26");
    localStorage.setItem("beda-game-chest-evening", "2026-12-26");
    await mount("/check-in");
    await says(chip.bubble.checkIn.done);
    assert.equal(has("be-da-chip-dot"), false);
    assert.equal(has("be-da-chip-zzz"), false);
  });

  it("marks xu waiting for a finished session with a closed chest", async () => {
    server.routine = done();
    await mount("/check-in");
    await until(() => prop("be-da-chip-dot", "data-notice") === "gift", "gift dot");
    assert.match(String(prop("be-da-chip-toggle", "aria-label")), new RegExp(chip.notice.gift));
  });

  it("keeps a level-up dot until she is opened", async () => {
    server.levelUp = true;
    await mount("/check-in");
    await until(() => prop("be-da-chip-dot", "data-notice") === "levelUp", "level-up dot");
    await until(() => server.requests.includes("POST /api/v1/me/mascot/glow/seen"), "glow seen");
    await settle();
    assert.equal(prop("be-da-chip-dot", "data-notice"), "levelUp");
    click(host, "be-da-chip-toggle");
    await settle(() => has("be-da-chip-popover"));
    assert.equal(prop("be-da-chip-notice", "data-notice"), "levelUp");
    await settle(() => prop("be-da-chip-dot", "data-notice") === "steps");
    assert.equal(prop("be-da-chip-dot", "data-notice"), "steps");
  });

  it("opens a popover with mood, progress and the way to her room", async () => {
    server.routine = done(savedRoutine(), ["morning"]);
    await mount("/check-in");
    await says(count(chip.bubble.later, 1));
    assert.equal(prop("be-da-chip-toggle", "aria-expanded"), false);
    click(host, "be-da-chip-toggle");
    await settle(() => has("be-da-chip-popover"));

    assert.equal(prop("be-da-chip-toggle", "aria-expanded"), true);
    assert.match(String(prop("be-da-diary-chip", "className")), /is-tapped/);
    assert.equal(has("be-da-chip-bubble"), false);
    assert.match(text("be-da-chip-popover"), new RegExp(chip.mood.happy));
    assert.match(text("be-da-chip-morning"), /2\/2 bước/);
    assert.match(text("be-da-chip-evening"), /0\/1 bước/);
    assert.equal(prop("be-da-chip-room", "href"), "/be-da");
    assert.equal(text("be-da-chip-room"), "Vào phòng Bé Da →");
    assert.equal(text("be-da-chip-collapse"), "Thu gọn");
  });

  it("closes on a second tap, the close button, Escape and an outside press", async () => {
    await mount("/check-in");
    const open = async () => {
      click(host, "be-da-chip-toggle");
      await until(() => has("be-da-chip-popover"), "popover");
      await until(() => !!listeners.get("keydown")?.size, "key listener");
    };
    const closed = async () => {
      await until(() => !has("be-da-chip-popover"), "popover to close");
      await says(count(chip.bubble.checkIn.morning, 2));
    };

    await open();
    click(host, "be-da-chip-toggle");
    await closed();

    await open();
    click(host, "be-da-chip-close");
    await closed();

    await open();
    fire("keydown", { key: "Enter" });
    await settle();
    assert.equal(has("be-da-chip-popover"), true);
    fire("keydown", { key: "Escape" });
    await closed();

    await open();
    const popover = node("be-da-chip-popover")!;
    popover.contains = (target: unknown) => target === popover;
    fire("pointerdown", { target: popover });
    await settle();
    assert.equal(has("be-da-chip-popover"), true);
    fire("pointerdown", { target: {} });
    await closed();
  });

  it("stays collapsed across pages until expanded again", async () => {
    await mount("/routine");
    client.setQueryData(routineTodayQueryKey, server.routine);
    click(host, "be-da-chip-toggle");
    await settle(() => has("be-da-chip-collapse"));
    click(host, "be-da-chip-collapse");
    await settle(() => has("be-da-chip-expand"));

    assert.equal(localStorage.getItem(CHIP_COLLAPSED_KEY), "1");
    assert.equal(has("be-da-chip-popover"), false);
    assert.equal(has("be-da-chip-bubble"), false);
    assert.equal(has("be-da-chip-toggle"), false);
    assert.equal(prop("be-da-diary-chip", "data-collapsed"), "true");

    unmount();
    await mount("/progress");
    await until(() => has("be-da-chip-dot"), "dot on the tab");
    assert.equal(has("be-da-chip-expand"), true);
    assert.equal(has("be-da-chip-toggle"), false);
    assert.match(String(prop("be-da-chip-expand", "aria-label")), new RegExp(chip.expand));

    click(host, "be-da-chip-expand");
    await settle(() => has("be-da-chip-toggle"));
    assert.equal(localStorage.getItem(CHIP_COLLAPSED_KEY), null);
    assert.equal(has("be-da-chip-expand"), false);
  });
});
