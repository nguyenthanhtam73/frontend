/** Where an AI companion's speech bubble sits. All numbers are screen pixels inside the scene frame. */

export const SPEECH_BUBBLE_MS = 4000;

const EDGE = 8;
const HEAD_GAP = 8;
/** Room for the name pill when the bubble has to go under the speaker's feet. */
const UNDER_FEET = 30;
const TAIL_INSET = 14;

export type BubbleBox = { left: number; top: number; right: number; bottom: number };

export type BubbleSpot = {
  left: number;
  top: number;
  /** Tail x, measured from the bubble's left edge. */
  tail: number;
  below: boolean;
};

function overlaps(a: BubbleBox, b: BubbleBox): boolean {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

/**
 * Above the head when it fits, under the feet when the HUD is in the way.
 * Stays inside `frame`, steps off `obstacles` (HUD, tap card, nav), and hides
 * when the speaker is off screen.
 */
export function placeSpeechBubble(input: {
  anchorX: number;
  headY: number;
  feetY: number;
  width: number;
  height: number;
  frame: BubbleBox;
  obstacles?: readonly BubbleBox[];
}): BubbleSpot | null {
  const { anchorX, headY, feetY, width, height, frame } = input;
  const obstacles = input.obstacles ?? [];
  if (anchorX < frame.left || anchorX > frame.right || feetY < frame.top || headY > frame.bottom) return null;
  const minLeft = frame.left + EDGE;
  const left = Math.max(minLeft, Math.min(anchorX - width / 2, frame.right - EDGE - width));
  const fits = (top: number) => {
    if (top < frame.top + EDGE || top + height > frame.bottom - EDGE) return false;
    const box = { left, top, right: left + width, bottom: top + height };
    return !obstacles.some((other) => overlaps(box, other));
  };
  const above = headY - HEAD_GAP - height;
  const under = feetY + UNDER_FEET;
  let top = above;
  let below = false;
  if (!fits(above)) {
    if (fits(under)) {
      top = under;
      below = true;
    } else {
      // Neither side of the speaker is clear: take the free slot nearest the head.
      const edges = [
        frame.top + EDGE,
        frame.bottom - EDGE - height,
        ...obstacles.flatMap((box) => [box.bottom + 4, box.top - 4 - height]),
      ].filter(fits);
      if (edges.length === 0) return null;
      top = edges.reduce((best, next) => (Math.abs(next - above) < Math.abs(best - above) ? next : best));
      below = top > headY;
    }
  }
  const tail = Math.max(TAIL_INSET, Math.min(anchorX - left, width - TAIL_INSET));
  return { left: Math.round(left), top: Math.round(top), tail: Math.round(tail), below };
}
