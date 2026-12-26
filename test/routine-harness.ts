/**
 * A fake routine API plus waiting helpers for the tick-saving tests. Like the
 * server, a `tick_only` POST only moves completion flags on the stored steps.
 */
import type { RoutineDTO, RoutineStepDTO } from "@/lib/types/routine";

import type { MiniNode } from "./mini-dom";

export type RoutinePost = {
  save_kind?: string;
  morning: RoutineStepDTO[];
  evening: RoutineStepDTO[];
};

export function savedRoutine(patch: Partial<RoutineDTO> = {}): RoutineDTO {
  return {
    user_id: "u1",
    routine_date: "2026-12-26",
    morning: [
      { id: "am1", title: "Sữa rửa mặt", category: "cleanser", completed: false },
      { id: "am2", title: "Kem chống nắng", category: "spf", completed: false },
    ],
    evening: [{ id: "pm1", title: "Kem dưỡng ẩm", category: "moisturizer", completed: false }],
    notes: "",
    source: "manual",
    saved: true,
    ...patch,
  };
}

function reply(data: unknown, status = 200): Response {
  const body =
    status < 400
      ? { success: true, data }
      : { success: false, error: { code: "internal", message: "routine service unavailable" } };
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

/**
 * Replaces `fetch` for the rest of the test process; do not restore it. Effects
 * from a finished test can still send requests, and on a real network the API's
 * 401 clears the tokens of whichever test is running by then.
 */
export function fakeRoutineApi(initial: RoutineDTO = savedRoutine()) {
  const posts: RoutinePost[] = [];
  const held: ((ok: boolean) => void)[] = [];
  const api = {
    stored: initial,
    posts,
    failGet: false,
    failPost: false,
    /** Answer POSTs with this API error instead. */
    postError: null as { status: number; code: string; message: string } | null,
    /** Body of GET /routines/history. */
    history: { entries: [] as RoutineDTO[], streak_days: 0 },
    /** Body of GET /me/usage. */
    usage: {} as Record<string, unknown>,
    /** While true, POSTs wait for `release`. */
    hold: false,
    release(ok = true) {
      const next = held.shift();
      if (!next) throw new Error("no held POST");
      next(ok);
    },
  };

  function write(body: RoutinePost & Partial<RoutineDTO>): RoutineDTO {
    if (body.save_kind === "tick_only") {
      const overlay = (base: RoutineStepDTO[], live: RoutineStepDTO[]) =>
        base.map((s) => ({ ...s, completed: live.find((l) => l.id === s.id)?.completed ?? s.completed }));
      api.stored = {
        ...api.stored,
        morning: overlay(api.stored.morning, body.morning),
        evening: overlay(api.stored.evening, body.evening),
      };
    } else {
      api.stored = { ...api.stored, morning: body.morning, evening: body.evening, notes: body.notes ?? "", saved: true };
    }
    return api.stored;
  }

  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url.includes("/api/v1/routines/history")) return reply(api.history);
    if (url.includes("/api/v1/me/usage")) return reply(api.usage);
    if (!url.endsWith("/api/v1/routines")) return reply({});
    if (init?.method !== "POST") return api.failGet ? reply(null, 500) : reply(api.stored);

    const body = JSON.parse(String(init.body)) as RoutinePost;
    posts.push(body);
    if (api.postError) {
      const { status, ...error } = api.postError;
      return new Response(JSON.stringify({ success: false, error }), { status });
    }
    const answer = (ok: boolean) => (ok ? reply(write(body)) : reply(null, 500));
    if (api.hold) return new Promise<Response>((resolve) => held.push((ok) => resolve(answer(ok))));
    return answer(!api.failPost);
  }) as typeof fetch;

  return api;
}

export const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function until(done: () => boolean, label = "condition", ms = 4000): Promise<void> {
  const end = performance.now() + ms;
  while (performance.now() < end) {
    if (done()) return;
    await sleep(5);
  }
  throw new Error(`timed out waiting for ${label}`);
}

export function textOf(node: MiniNode): string {
  if (node.childNodes.length === 0) return String(node.textContent ?? "");
  return node.childNodes.map(textOf).join("");
}
