import assert from "node:assert/strict";
import { afterEach, describe, it, mock } from "node:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createRoot, type Root } from "react-dom/client";

import { useRoutine, type RoutineMessages } from "@/components/routine/use-routine";
import { setAuthTokens } from "@/lib/auth-token";
import { installMiniDom } from "@/test/mini-dom";
import { fakeRoutineApi, savedRoutine, sleep, until } from "@/test/routine-harness";

const originalFetch = globalThis.fetch;
const msg: RoutineMessages = {
  needAuth: "needAuth",
  saveError: "saveError",
  saveSuccess: "saveSuccess",
  autoSaved: "autoSaved",
  autoSavedDirty: "autoSavedDirty",
  tickSaveError: "tickSaveError",
};
let root: Root | null = null;

type Hook = ReturnType<typeof useRoutine>;

async function mount(): Promise<() => Hook> {
  const host = installMiniDom();
  setAuthTokens("access", "refresh", { emit: false });
  let latest!: Hook;
  function Probe() {
    latest = useRoutine(msg);
    return null;
  }
  root = createRoot(host as unknown as HTMLElement);
  root.render(
    <QueryClientProvider client={new QueryClient()}>
      <Probe />
    </QueryClientProvider>,
  );
  await until(() => latest != null && latest.status !== "idle" && latest.status !== "loading", "load");
  return () => latest;
}

/** Lets React commit, so the hook value read next is current. */
const rendered = () => sleep(30);
const ticks = (r: Hook) => [...r.routine.morning, ...r.routine.evening].map((s) => !!s.completed);

describe("useRoutine tick saving", { concurrency: false }, () => {
  afterEach(() => {
    root?.unmount();
    root = null;
    mock.timers.reset();
    globalThis.fetch = originalFetch;
  });

  it("keeps a tick whose debounce fires while a manual save is in flight", async () => {
    const api = fakeRoutineApi();
    const r = await mount();
    r().setNotes("ghi chú mới");
    api.hold = true;
    const saving = r().save();
    await until(() => api.posts.length === 1, "manual POST");

    r().toggleComplete("morning", "am1");
    await sleep(900);
    assert.equal(api.posts.length, 1, "the tick waits its turn");

    api.hold = false;
    api.release();
    await saving;
    await rendered();
    await until(() => api.posts.length === 2, "tick POST");
    assert.equal(api.posts[1]!.save_kind, "tick_only");
    assert.equal(api.posts[1]!.morning[0]!.completed, true);
    await until(() => !r().autoSaving, "settled");
    assert.deepEqual(ticks(r()), [true, false, false]);
    assert.equal(api.stored.morning[0]!.completed, true);
    assert.equal(api.stored.notes, "ghi chú mới");
  });

  it("does not let the manual save response undo a tick made while it ran", async () => {
    const api = fakeRoutineApi();
    const r = await mount();
    r().setNotes("x");
    api.hold = true;
    const saving = r().save();
    await until(() => api.posts.length === 1, "manual POST");

    r().toggleComplete("morning", "am1");
    api.hold = false;
    api.release();
    await saving;
    await rendered();
    assert.deepEqual(ticks(r()), [true, false, false], "before the tick is even sent");
    await until(() => api.stored.morning[0]!.completed === true, "stored");
  });

  it("still sends a waiting tick when the manual save fails", async () => {
    const api = fakeRoutineApi();
    const r = await mount();
    r().setNotes("chưa lưu");
    r().toggleComplete("morning", "am2");
    api.hold = true;
    const saving = r().save();
    await until(() => api.posts.length === 1, "manual POST");
    api.hold = false;
    api.release(false);
    await saving;
    await rendered();

    await until(() => api.posts.length === 2, "tick POST");
    assert.equal(api.posts[1]!.save_kind, "tick_only");
    await until(() => api.stored.morning[1]!.completed === true, "stored");
    assert.equal(r().saveMsg?.kind, "err", "the save error stays on screen");
    assert.equal(r().dirty, true);
    assert.equal(r().routine.notes, "chưa lưu");
  });

  it("keeps a newer tick when an older tick response lands", async () => {
    const api = fakeRoutineApi();
    const r = await mount();
    api.hold = true;
    r().toggleComplete("morning", "am1");
    await until(() => api.posts.length === 1, "first tick");
    r().toggleComplete("morning", "am2");
    api.release();
    await until(() => api.posts.length === 2, "second tick");
    assert.deepEqual(ticks(r()), [true, true, false]);
    api.release();
    await until(() => !r().autoSaving, "settled");
    assert.deepEqual(ticks(r()), [true, true, false]);
  });

  it("keeps edits typed while a manual save was in flight", async () => {
    const api = fakeRoutineApi();
    const r = await mount();
    r().setNotes("một");
    api.hold = true;
    const saving = r().save();
    await until(() => api.posts.length === 1, "manual POST");
    r().setNotes("một hai");
    api.release();
    await saving;
    await rendered();
    assert.equal(r().routine.notes, "một hai");
    assert.equal(r().dirty, true);
  });

  it("rolls a failed tick back to what was last saved", async () => {
    const api = fakeRoutineApi();
    const r = await mount();
    api.failPost = true;
    r().toggleComplete("evening", "pm1");
    await until(() => r().tickError != null, "error");
    assert.deepEqual(ticks(r()), [false, false, false]);
    assert.deepEqual(r().tickError, { sections: ["evening"], text: "tickSaveError" });
  });

  it("rolls back and reports a failed first tick of the day", async () => {
    const api = fakeRoutineApi(savedRoutine({ saved: false }));
    const r = await mount();
    api.failPost = true;
    r().toggleComplete("morning", "am1");
    await until(() => r().tickError != null, "error");
    assert.equal(api.posts[0]!.save_kind, "manual_edit");
    assert.deepEqual(ticks(r()), [false, false, false]);
  });

  it("saves nothing until a load succeeds", async () => {
    const api = fakeRoutineApi();
    api.failGet = true;
    const r = await mount();
    assert.equal(r().loaded, false);
    assert.equal(r().status, "error");

    r().addStep("morning");
    await rendered();
    await r().save();
    r().toggleComplete("morning", r().routine.morning[0]!.id);
    await sleep(900);
    assert.equal(api.posts.length, 0);

    api.failGet = false;
    await r().reload();
    await until(() => r().loaded, "retry");
    assert.deepEqual(
      r().routine.morning.map((s) => s.id),
      ["am1", "am2"],
    );
  });
});
