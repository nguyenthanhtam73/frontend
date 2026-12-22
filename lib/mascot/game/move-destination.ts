import type { WalkPoint } from "@/lib/mascot/game/lobby-walk";

/** Final stand point while a multi-segment trip is still queued. */
export function travelEndpoint(travel: {
  goal: WalkPoint | null;
  route: readonly WalkPoint[];
}): WalkPoint | null {
  if (travel.route.length > 0) return travel.route[travel.route.length - 1]!;
  return travel.goal;
}

export function routeEndpoint(goal: WalkPoint | null, route: readonly WalkPoint[]): WalkPoint | null {
  if (route.length > 0) return route[route.length - 1]!;
  return goal;
}

export function isWalkingTo(travel: {
  goal: WalkPoint | null;
  route: readonly WalkPoint[];
}): boolean {
  return travel.goal !== null || travel.route.length > 0;
}

export function hasWalkGoal(goal: WalkPoint | null): boolean {
  return goal !== null;
}

/** Percent positions used by DOM markers (`left` / `top`). */
export function normToPercent(point: WalkPoint): { left: string; top: string } {
  return { left: `${point.x * 100}%`, top: `${point.y * 100}%` };
}

export const MOVE_DEST_ROOT_CLASS = "beda-move-dest";
export const MOVE_DEST_RIPPLE_CLASS = "beda-move-dest__ripple";
export const MOVE_DEST_RING_CLASS = "beda-move-dest__ring";
export const MOVE_DEST_TEST_ID = "beda-move-dest";