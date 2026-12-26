/**
 * «Đi dạo cùng»: the player strolls a short way behind an AI companion.
 * Client only — the walker just aims at a moving spot and the usual move-to
 * frames go out.
 */
import { clampLobbyPoint } from "@/lib/mascot/game/lobby";
import { snapOutsideFountain } from "@/lib/mascot/game/walk";

export const FOLLOW_GAP_X = 0.065;
export const FOLLOW_GAP_Y = 0.012;
/** Companions step about 0.03 at a time. Smaller shifts are not a new direction. */
const TURN_DX = 0.01;

export type FollowTrail = {
  id: string;
  /** Where the companion was when the side was last chosen. */
  x: number;
  /** -1 stands to the companion's left, 1 to the right. */
  side: -1 | 1;
};

type Target = { id: string; x: number; y: number; facing: "left" | "right" };

/** Start on whichever side the player already is, so nobody crosses over. */
export function startFollow(target: Target, from: { x: number }): FollowTrail {
  const dx = from.x - target.x;
  const behind = target.facing === "right" ? -1 : 1;
  return { id: target.id, x: target.x, side: Math.abs(dx) > TURN_DX ? (dx < 0 ? -1 : 1) : behind };
}

/**
 * The spot to walk to now. The side flips only when the companion actually
 * walks the other way; turning to wave back does not send the player around.
 */
export function followSpot(trail: FollowTrail, target: Target): { trail: FollowTrail; spot: { x: number; y: number } } {
  const moved = target.x - trail.x;
  const next: FollowTrail =
    Math.abs(moved) > TURN_DX ? { id: trail.id, x: target.x, side: moved > 0 ? -1 : 1 } : trail;
  const spot = snapOutsideFountain(clampLobbyPoint(target.x + next.side * FOLLOW_GAP_X, target.y + FOLLOW_GAP_Y));
  return { trail: next, spot };
}

/** A companion's spot has to move this far before the player re-routes. */
const REROUTE = 0.012;

export type FollowPoint = { x: number; y: number };
export type FollowOrder = { kind: "go"; spot: FollowPoint } | { kind: "stop" } | { kind: "hold" };

/** Turns the latest spot into walk orders, shared by the Pixi and DOM lobby loops. */
export function createFollowDriver() {
  let goal: FollowPoint | null = null;
  return {
    step(spot: FollowPoint | null): FollowOrder {
      if (!spot) {
        if (!goal) return { kind: "hold" };
        goal = null;
        return { kind: "stop" };
      }
      if (goal && Math.hypot(spot.x - goal.x, spot.y - goal.y) < REROUTE) return { kind: "hold" };
      goal = { x: spot.x, y: spot.y };
      return { kind: "go", spot: goal };
    },
    /** The player took over. The walk they just asked for must not be cancelled. */
    release(): void {
      goal = null;
    },
  };
}
