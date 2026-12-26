"use client";

import { useEffect, useRef } from "react";

import type { SpeechBubbles } from "@/components/mascot/game/use-speech-bubbles";
import { placeSpeechBubble, type BubbleBox } from "@/lib/mascot/game/speech-bubble";

/** Where the speaker is on screen, in viewport coordinates. */
export type SpeakerAnchor = { x: number; headY: number; feetY: number };

/** HUD and controls a bubble must not cover. */
const OBSTACLES = [
  ".beda-back",
  ".beda-hud > *",
  ".beda-spa-head > *",
  ".beda-exit",
  ".beda-spa-buddy",
  ".beda-spa-mute",
  ".beda-zoom",
  ".beda-spa-entry > *",
  ".beda-room-pill",
  ".beda-invite-stack > *",
  ".beda-toast",
  ".beda-friend-card",
  ".beda-ai-pill",
  ".beda-lost-card",
  ".beda-follow-chip",
  ".beda-room-bar",
  ".beda-nav",
].join(",");

/**
 * Speech bubbles drawn over the scene and re-placed every frame, so they follow
 * a walking speaker and never slide under the HUD or off the screen.
 */
export function BeDaSpeechLayer({
  bubbles,
  anchor,
}: {
  bubbles: SpeechBubbles;
  anchor: (speaker: string, frame: HTMLElement) => SpeakerAnchor | null;
}) {
  const layerRef = useRef<HTMLDivElement>(null);
  const anchorRef = useRef(anchor);
  anchorRef.current = anchor;
  const speakers = Object.keys(bubbles);
  const open = speakers.length > 0;

  useEffect(() => {
    if (!open || typeof window.requestAnimationFrame !== "function") return;
    let frameId = 0;
    const place = () => {
      frameId = window.requestAnimationFrame(place);
      const layer = layerRef.current;
      const frame = layer?.parentElement;
      if (!layer || !frame) return;
      const base = frame.getBoundingClientRect();
      const root = frame.closest(".beda-game") ?? frame;
      const local = (box: DOMRect): BubbleBox => ({
        left: box.left - base.left,
        top: box.top - base.top,
        right: box.right - base.left,
        bottom: box.bottom - base.top,
      });
      const obstacles = Array.from(root.querySelectorAll<HTMLElement>(OBSTACLES))
        .map((el) => el.getBoundingClientRect())
        .filter((box) => box.width > 0 && box.height > 0)
        .map(local);
      const view = { left: 0, top: 0, right: base.width, bottom: base.height };
      for (const bubble of layer.querySelectorAll<HTMLElement>("[data-speech-for]")) {
        const at = anchorRef.current(bubble.dataset.speechFor ?? "", frame);
        const spot = at
          ? placeSpeechBubble({
              anchorX: at.x - base.left,
              headY: at.headY - base.top,
              feetY: at.feetY - base.top,
              width: bubble.offsetWidth,
              height: bubble.offsetHeight,
              frame: view,
              obstacles,
            })
          : null;
        if (!spot) {
          bubble.style.visibility = "hidden";
          continue;
        }
        bubble.style.visibility = "visible";
        bubble.style.left = `${spot.left}px`;
        bubble.style.top = `${spot.top}px`;
        bubble.style.setProperty("--tail", `${spot.tail}px`);
        bubble.dataset.below = spot.below ? "1" : "0";
        obstacles.push({
          left: spot.left,
          top: spot.top,
          right: spot.left + bubble.offsetWidth,
          bottom: spot.top + bubble.offsetHeight,
        });
      }
    };
    place();
    return () => window.cancelAnimationFrame(frameId);
  }, [open]);

  return (
    <div ref={layerRef} className="beda-speech-layer" aria-live="polite">
      {speakers.map((speaker) => (
        <div
          key={`${speaker}:${bubbles[speaker]!.key}`}
          className="beda-speech"
          data-speech-for={speaker}
          data-testid="beda-speech"
        >
          {bubbles[speaker]!.text}
        </div>
      ))}
    </div>
  );
}

/** A figure drawn in the DOM. A headband bow starts about a seventh down the 220×250 art. */
export function anchorFromArt(art: Element | null | undefined): SpeakerAnchor | null {
  if (!art) return null;
  const box = art.getBoundingClientRect();
  if (box.width <= 0 || box.height <= 0) return null;
  return { x: box.left + box.width / 2, headY: box.top + box.height * 0.14, feetY: box.bottom };
}
