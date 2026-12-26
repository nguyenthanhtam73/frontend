import {
  LOBBY_BOUNDS,
  LOBBY_FOUNTAIN,
  adoptServerPoint,
  createWalker,
  snapOutsideFountain,
  lobbyWorldSpeed,
  followRemote,
  forgetRemotes,
  stepWalker,
  stepWalkerAnalog,
  type Bounds,
  type Obstacle,
  type Point,
  type RemoteBook,
  type RemoteMotion,
  type RemoteTarget,
  type Walker,
} from "@/lib/mascot/game/walk";

export { snapOutsideFountain };

export type { RemoteBook };

export function emptyRemoteBook(): RemoteBook {
  return new Map();
}

/** Other people walk toward the positions the current sync already delivers. */
export function stepRemotes(
  book: RemoteBook,
  actors: readonly (RemoteTarget & { id: string })[],
  now: number,
  worldW: number,
  worldH: number,
  reduced: boolean,
  scope = 0,
): Map<string, RemoteMotion> {
  const drawn = new Map<string, RemoteMotion>();
  for (const actor of actors) {
    drawn.set(actor.id, followRemote(book, actor.id, actor, { now, worldW, worldH, reduced, scope }));
  }
  forgetRemotes(book, now);
  return drawn;
}

export function stepLocal(
  walker: Walker,
  dt: number,
  bounds: Bounds,
  obstacle: Obstacle | null,
  worldPx: number,
  reduced: boolean,
): Walker {
  const speed = lobbyWorldSpeed(worldPx, 1);
  return stepWalker(walker, dt, obstacle, bounds, reduced, speed, true);
}

export function stepLocalAnalog(
  walker: Walker,
  dt: number,
  dir: Point & { magnitude: number },
  bounds: Bounds,
  obstacle: Obstacle | null,
  worldPx: number,
  reduced: boolean,
): Walker {
  const speed = lobbyWorldSpeed(worldPx, 1);
  return stepWalkerAnalog(walker, dt, dir, obstacle, bounds, reduced, speed);
}

export function placeLocal(walker: Walker, server: Point | null, owned: boolean): void {
  if (!server || walker.goal) return;
  const next = snapOutsideFountain(adoptServerPoint(walker, server, owned));
  if (next.x === walker.x && next.y === walker.y) return;
  walker.x = next.x;
  walker.y = next.y;
  walker.vx = 0;
  walker.vy = 0;
}

export function lobbyWalker(at: Point): Walker {
  return createWalker(snapOutsideFountain(at));
}

export { LOBBY_BOUNDS, LOBBY_FOUNTAIN };
