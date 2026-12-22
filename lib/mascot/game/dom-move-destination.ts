import type { WalkPoint } from "@/lib/mascot/game/lobby-walk";
import {
  MOVE_DEST_RING_CLASS,
  MOVE_DEST_RIPPLE_CLASS,
  MOVE_DEST_ROOT_CLASS,
  MOVE_DEST_TEST_ID,
  normToPercent,
} from "@/lib/mascot/game/move-destination";

export type DomMoveDestParts = {
  root: HTMLElement;
  ripple: HTMLElement;
  ring: HTMLElement;
};

export function createDomMoveDest(doc: Document = document): DomMoveDestParts {
  const root = doc.createElement("span");
  root.className = MOVE_DEST_ROOT_CLASS;
  root.dataset.testid = MOVE_DEST_TEST_ID;
  root.setAttribute("aria-hidden", "true");
  root.hidden = true;
  const ripple = doc.createElement("span");
  ripple.className = MOVE_DEST_RIPPLE_CLASS;
  const ring = doc.createElement("span");
  ring.className = MOVE_DEST_RING_CLASS;
  root.append(ripple, ring);
  return { root, ripple, ring };
}

export function ensureDomMoveDest(host: HTMLElement): DomMoveDestParts {
  const found = host.querySelector<HTMLElement>(`.${MOVE_DEST_ROOT_CLASS}`);
  if (found) {
    const ripple = found.querySelector<HTMLElement>(`.${MOVE_DEST_RIPPLE_CLASS}`);
    const ring = found.querySelector<HTMLElement>(`.${MOVE_DEST_RING_CLASS}`);
    if (ripple && ring) return { root: found, ripple, ring };
  }
  const built = createDomMoveDest(host.ownerDocument);
  host.append(built.root);
  return built;
}

export function placeDomMoveDest(parts: DomMoveDestParts, point: WalkPoint) {
  const pos = normToPercent(point);
  parts.root.style.left = pos.left;
  parts.root.style.top = pos.top;
}

/** Show or hide the floor marker. A new tap passes `rippleKey` to replay the ripple. */
export function paintDomMoveDest(
  parts: DomMoveDestParts,
  point: WalkPoint | null,
  opts: { reduced: boolean; rippleKey?: number },
) {
  if (!point) {
    parts.root.hidden = true;
    parts.ripple.classList.remove("is-on");
    parts.root.dataset.reduced = opts.reduced ? "1" : "0";
    return;
  }
  placeDomMoveDest(parts, point);
  parts.root.hidden = false;
  parts.root.dataset.reduced = opts.reduced ? "1" : "0";
  if (opts.rippleKey != null) {
    parts.ripple.dataset.key = String(opts.rippleKey);
    parts.ripple.classList.remove("is-on");
    void parts.ripple.offsetWidth;
    parts.ripple.classList.add("is-on");
  }
}