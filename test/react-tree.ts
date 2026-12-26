/** Walks a mini-dom tree by the props React stored on each node. */
import type { MiniNode } from "./mini-dom";

export type Found = { node: MiniNode; props: Record<string, unknown> };

export function findAll(root: MiniNode, match: (found: Found) => boolean): Found[] {
  const key = Object.keys(root).find((name) => name.startsWith("__reactProps$"));
  const found = { node: root, props: (key ? root[key] : {}) as Record<string, unknown> };
  return [...(match(found) ? [found] : []), ...root.childNodes.flatMap((child) => findAll(child, match))];
}
