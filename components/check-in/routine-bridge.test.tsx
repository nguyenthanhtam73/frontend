import assert from "node:assert/strict";
import { afterEach, describe, it, mock } from "node:test";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { NextIntlClientProvider } from "next-intl";
import { createRoot, type Root } from "react-dom/client";

import { RoutineBridge } from "@/components/check-in/routine-bridge";
import { setAuthTokens } from "@/lib/auth-token";
import { sessionGate } from "@/lib/routine/session-window";
import vi from "@/messages/vi.json";
import { byTestId, click, installMiniDom, type MiniNode } from "@/test/mini-dom";
import { fakeRoutineApi, savedRoutine, sleep, textOf, until } from "@/test/routine-harness";

const originalFetch = globalThis.fetch;
const router = { push() {}, replace() {}, refresh() {}, back() {}, forward() {}, prefetch() {} };
let root: Root | null = null;

/** Freeze only the clock, at a Vietnam wall time. */
function atVietnamTime(time: string) {
  mock.timers.enable({ apis: ["Date"], now: new Date(`2026-12-26T${time}:00+07:00`) });
}

async function mount(suggestedMorning: string[] = []): Promise<MiniNode> {
  const host = installMiniDom();
  setAuthTokens("access", "refresh", { emit: false });
  root = createRoot(host as unknown as HTMLElement);
  root.render(
    <AppRouterContext.Provider value={router}>
      <NextIntlClientProvider locale="vi" messages={vi} timeZone="Asia/Ho_Chi_Minh">
        <RoutineBridge suggestedMorning={suggestedMorning} suggestedEvening={[]} hasAuth />
      </NextIntlClientProvider>
    </AppRouterContext.Provider>,
  );
  return host;
}

const step = (host: MiniNode, id: string) => byTestId(host, `routine-bridge-step-${id}`);
const loaded = (host: MiniNode) => until(() => step(host, "morning-0") != null, "steps");

describe("RoutineBridge tick saving", { concurrency: false }, () => {
  afterEach(() => {
    root?.unmount();
    root = null;
    mock.timers.reset();
    globalThis.fetch = originalFetch;
  });

  it("saves a tick as tick_only", async () => {
    atVietnamTime("08:00");
    const api = fakeRoutineApi();
    const host = await mount();
    await loaded(host);

    click(host, "routine-bridge-step-morning-0");
    await until(() => api.posts.length === 1, "tick POST");
    assert.equal(api.posts[0]!.save_kind, "tick_only");
    assert.equal(api.posts[0]!.morning[0]!.completed, true);
    await until(() => step(host, "morning-0")?.["aria-pressed"] === true, "ticked");
  });

  it("creates today's entry with the first tick, then sends tick_only", async () => {
    atVietnamTime("08:00");
    const api = fakeRoutineApi(savedRoutine({ saved: false }));
    const host = await mount();
    await loaded(host);

    api.hold = true;
    click(host, "routine-bridge-step-morning-0");
    await until(() => api.posts.length === 1, "first POST");
    await sleep(20);
    click(host, "routine-bridge-step-morning-1");
    await sleep(600);
    assert.equal(api.posts.length, 1, "the second save waits for the first");

    api.hold = false;
    api.release();
    await until(() => api.posts.length === 2, "second POST");
    assert.deepEqual(
      api.posts.map((p) => p.save_kind),
      ["manual_edit", "tick_only"],
    );
    await until(() => api.stored.morning.every((s) => s.completed), "both stored");
    assert.equal(step(host, "morning-0")?.["aria-pressed"], true);
    assert.equal(step(host, "morning-1")?.["aria-pressed"], true);
  });

  it("puts the tick back and says so in Vietnamese when saving fails", async () => {
    atVietnamTime("08:00");
    const api = fakeRoutineApi();
    api.failPost = true;
    const host = await mount();
    await loaded(host);

    click(host, "routine-bridge-step-morning-0");
    await until(() => step(host, "morning-0")?.["aria-pressed"] === true, "optimistic tick");
    await until(() => byTestId(host, "routine-bridge-tick-error-morning") != null, "error");
    assert.equal(step(host, "morning-0")?.["aria-pressed"], false);
    const shown = textOf(host);
    assert.ok(shown.includes(vi.checkIn.routineBridge.saveError));
    assert.doesNotMatch(shown, /routine service unavailable|backend|\bAPI\b/i);
  });

  it("locks the evening in the morning window", async () => {
    atVietnamTime("08:00");
    fakeRoutineApi();
    const host = await mount();
    await loaded(host);

    assert.equal(step(host, "morning-0")?.disabled, false);
    assert.equal(step(host, "evening-0")?.disabled, true);
    assert.ok(textOf(host).includes(vi.checkIn.routineBridge.eveningEarly));
  });

  for (const [time, note] of [
    ["16:00", vi.checkIn.routineBridge.morningLate],
    ["02:00", vi.checkIn.routineBridge.morningEarly],
  ] as const) {
    it(`locks the morning at ${time}, like /routine`, async () => {
      atVietnamTime(time);
      assert.notEqual(sessionGate("morning").phase, "open");
      assert.equal(sessionGate("evening").phase, "open");
      fakeRoutineApi();
      const host = await mount();
      await loaded(host);

      assert.equal(step(host, "morning-0")?.disabled, true);
      assert.equal(step(host, "evening-0")?.disabled, false);
      assert.ok(textOf(host).includes(note));
    });
  }

  it("refuses a tap once the window has closed under an open page", async () => {
    atVietnamTime("15:59");
    const api = fakeRoutineApi();
    const host = await mount();
    await loaded(host);

    mock.timers.setTime(new Date("2026-12-26T16:00:00+07:00").getTime());
    click(host, "routine-bridge-step-morning-0");
    await until(() => step(host, "morning-0")?.disabled === true, "locked");
    await sleep(600);
    assert.equal(api.posts.length, 0);
    assert.equal(step(host, "morning-0")?.["aria-pressed"], false);
  });

  it("does not offer to replace steps it could not load, and retries", async () => {
    atVietnamTime("08:00");
    const api = fakeRoutineApi();
    api.failGet = true;
    const host = await mount(["Sữa rửa mặt dịu"]);
    await until(() => byTestId(host, "routine-bridge-retry") != null, "retry");
    assert.equal(byTestId(host, "routine-bridge-apply")?.disabled, true);

    api.failGet = false;
    click(host, "routine-bridge-retry");
    await loaded(host);
    assert.equal(byTestId(host, "routine-bridge-apply")?.disabled, false);
    assert.equal(api.posts.length, 0);
  });
});
