"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { SPEECH_BUBBLE_MS } from "@/lib/mascot/game/speech-bubble";

export type SpeechBubble = { text: string; key: number };
export type SpeechBubbles = Readonly<Record<string, SpeechBubble>>;

/** One bubble per speaker. A newer line replaces the old one and restarts its clock. */
export function useSpeechBubbles() {
  const [bubbles, setBubbles] = useState<Record<string, SpeechBubble>>({});
  const timers = useRef(new Map<string, number>());
  const seq = useRef(0);

  const clear = useCallback(() => {
    for (const id of timers.current.values()) window.clearTimeout(id);
    timers.current.clear();
    setBubbles((prev) => (Object.keys(prev).length === 0 ? prev : {}));
  }, []);

  const drop = useCallback((speaker: string) => {
    window.clearTimeout(timers.current.get(speaker));
    timers.current.delete(speaker);
    setBubbles((prev) => {
      if (!(speaker in prev)) return prev;
      const next = { ...prev };
      delete next[speaker];
      return next;
    });
  }, []);

  const say = useCallback(
    (speaker: string, text: string) => {
      window.clearTimeout(timers.current.get(speaker));
      seq.current += 1;
      const key = seq.current;
      setBubbles((prev) => ({ ...prev, [speaker]: { text, key } }));
      timers.current.set(
        speaker,
        window.setTimeout(() => drop(speaker), SPEECH_BUBBLE_MS),
      );
    },
    [drop],
  );

  useEffect(() => {
    const pending = timers.current;
    return () => {
      for (const id of pending.values()) window.clearTimeout(id);
      pending.clear();
    };
  }, []);

  return { bubbles: bubbles as SpeechBubbles, say, drop, clear };
}
