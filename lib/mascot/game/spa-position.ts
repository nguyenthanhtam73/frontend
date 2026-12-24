import { SPA_FURNITURE, clampPoint, ellipseContains, snapOutsideSpaFurniture, type Bounds, type Point } from "@/lib/mascot/game/walk";

/** Where your Bé Da last stood in a room, so re-entering does not send her back to the door. */
export type SpaMemory = { code: string; userId?: string | null };

type PositionStore = Pick<Storage, "getItem" | "setItem">;

export function spaPositionKey({ code, userId }: SpaMemory): string {
  return `beda-spa-pos:${code.toUpperCase()}${userId ? `:${userId}` : ""}`;
}

function localStore(): PositionStore | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

/** The saved point, or null when there is none worth trusting. */
export function readSpaPosition(memory: SpaMemory, store: PositionStore | null = localStore()): Point | null {
  if (!memory.code) return null;
  try {
    const saved = JSON.parse(store?.getItem(spaPositionKey(memory)) ?? "null") as Partial<Point> | null;
    const { x, y } = saved ?? {};
    if (typeof x !== "number" || typeof y !== "number") return null;
    return x >= 0 && x <= 1 && y >= 0 && y <= 1 ? { x, y } : null;
  } catch {
    return null;
  }
}

export function writeSpaPosition(memory: SpaMemory, point: Point, store: PositionStore | null = localStore()): void {
  if (!memory.code || !Number.isFinite(point.x) || !Number.isFinite(point.y)) return;
  try {
    store?.setItem(spaPositionKey(memory), JSON.stringify({ x: point.x, y: point.y }));
  } catch {
    /* Private mode or a full quota only costs the memory. */
  }
}

/** The closest spot inside the floor that is not inside furniture or the DaDiary pot. */
export function walkableSpaPoint(point: Point, bounds: Bounds): Point {
  let next = clampPoint(snapOutsideSpaFurniture(clampPoint(point, bounds)), bounds);
  for (const piece of SPA_FURNITURE) {
    if (!ellipseContains(next, piece)) continue;
    // The floor edge pushed it back in, so step out sideways instead.
    const depth = (next.y - piece.y) / piece.ry;
    const reach = piece.rx * Math.sqrt(Math.max(0, 1 - depth * depth)) * 1.04;
    next = clampPoint({ x: next.x < piece.x ? piece.x - reach : piece.x + reach, y: next.y }, bounds);
  }
  return next;
}
