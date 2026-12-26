"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { followSpot, startFollow, type FollowTrail } from "@/lib/mascot/game/lobby-follow";
import type { LobbyActor } from "@/lib/mascot/game/lobby-live";

/**
 * «Đi dạo cùng» state. It ends on a manual walk (`stop`), on another Sảnh or a
 * dropped socket, when the companion leaves, and when the lobby unmounts.
 */
export function useFollowCompanion(input: {
  actors: readonly LobbyActor[];
  you: { x: number };
  hall: number;
  live: boolean;
}) {
  const { actors, you, hall, live } = input;
  const [followId, setFollowId] = useState("");
  const trailRef = useRef<FollowTrail | null>(null);
  const actorsRef = useRef(actors);
  actorsRef.current = actors;
  const followed = followId ? (actors.find((actor) => actor.id === followId) ?? null) : null;
  const gone = followId !== "" && !followed;

  const stop = useCallback(() => {
    if (!trailRef.current) return;
    trailRef.current = null;
    setFollowId("");
  }, []);

  function start(actor: LobbyActor) {
    trailRef.current = startFollow(actor, you);
    setFollowId(actor.id);
  }

  /** Read by the walk loop every frame. */
  const target = useCallback(() => {
    const trail = trailRef.current;
    if (!trail) return null;
    const companion = actorsRef.current.find((actor) => actor.id === trail.id);
    if (!companion) return null;
    const next = followSpot(trail, companion);
    trailRef.current = next.trail;
    return next.spot;
  }, []);

  useEffect(() => stop, [hall, live, stop]);
  useEffect(() => {
    if (gone) stop();
  }, [gone, stop]);

  return { followId, followed, start, stop, target };
}
