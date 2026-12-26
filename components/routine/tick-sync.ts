/**
 * Tick saving shared by /routine and the check-in bridge: writes run one at a
 * time, and ticks the server has not confirmed stay on top of its responses.
 */
import type { RoutineStepDTO } from "@/lib/types/routine";

import type { StepSection } from "./routine-helpers";

type Sections = { morning: RoutineStepDTO[]; evening: RoutineStepDTO[] };

type PendingTick = {
  section: StepSection;
  id: string;
  completed: boolean;
  /** Value to restore if the save fails. */
  before: boolean;
  rev: number;
};

/** Each job starts only after the previous one settles. */
export function createWriteQueue() {
  let tail: Promise<unknown> = Promise.resolve();
  return function enqueue<T>(job: () => Promise<T>): Promise<T> {
    const run = tail.then(job);
    tail = run.catch(() => undefined);
    return run;
  };
}

function setCompleted<T extends Sections>(routine: T, ticks: PendingTick[], pick: (t: PendingTick) => boolean): T {
  if (ticks.length === 0) return routine;
  const apply = (section: StepSection) =>
    routine[section].map((step) => {
      const tick = ticks.find((t) => t.section === section && t.id === step.id);
      return tick ? { ...step, completed: pick(tick) } : step;
    });
  return { ...routine, morning: apply("morning"), evening: apply("evening") };
}

export function createPendingTicks() {
  const ticks = new Map<string, PendingTick>();
  let rev = 0;

  return {
    get size() {
      return ticks.size;
    },
    add(section: StepSection, id: string, completed: boolean) {
      const key = `${section}:${id}`;
      const before = ticks.get(key)?.before ?? !completed;
      rev += 1;
      ticks.set(key, { section, id, completed, before, rev });
    },
    /** Take before sending: ticks up to this mark are in the request body. */
    mark: () => rev,
    overlay<T extends Sections>(routine: T): T {
      return setCompleted(routine, [...ticks.values()], (t) => t.completed);
    },
    confirm(mark: number, saved: Sections) {
      for (const [key, tick] of ticks) {
        if (tick.rev <= mark) {
          ticks.delete(key);
          continue;
        }
        const step = saved[tick.section].find((s) => s.id === tick.id);
        if (step) tick.before = !!step.completed;
      }
    },
    /** Undo the ticks a failed request carried. Newer taps stay pending. */
    rollback<T extends Sections>(mark: number, routine: T): { routine: T; sections: StepSection[] } {
      const failed = [...ticks.entries()].filter(([, tick]) => tick.rev <= mark);
      for (const [key] of failed) ticks.delete(key);
      const reverted = failed.map(([, tick]) => tick);
      return {
        routine: setCompleted(routine, reverted, (t) => t.before),
        sections: [...new Set(reverted.map((t) => t.section))],
      };
    },
    clear() {
      ticks.clear();
    },
  };
}
