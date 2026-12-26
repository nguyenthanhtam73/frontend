"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";

import { GameIcon } from "@/components/mascot/game/icons";
import type { AiPersona } from "@/lib/mascot/game/companion";
import { normalizeRoomCode } from "@/lib/mascot/game/spa-room";
import {
  addAiBuddy,
  aiBuddyProblem,
  createSpaRoom,
  getSpaRoom,
  listMySpaRooms,
  roomLockFromError,
  type AiBuddyProblem,
  type SpaRoomRecord,
} from "@/lib/mascot/game/spa-room-api";
import { pickActiveRoom } from "@/lib/mascot/game/spa-room";

/** The player's open shared room with a fresh roster, or null. */
async function findMyRoom(): Promise<SpaRoomRecord | null> {
  const active = pickActiveRoom(await listMySpaRooms());
  return active ? getSpaRoom(active.code) : null;
}

/**
 * «Mời vào phòng» on a lobby companion. Invites into the open room, or makes
 * one and walks in together.
 */
export function BeDaLobbyAiInvite({
  persona,
  name,
  onInvited,
  onOpenRoom,
}: {
  persona: AiPersona;
  name: string;
  /** The companion joined the player's open room. */
  onInvited: (code: string) => void;
  onOpenRoom: (code: string) => void;
}) {
  const t = useTranslations("mascot");
  /** `undefined` until the first look-up lands. */
  const [room, setRoom] = useState<SpaRoomRecord | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<AiBuddyProblem | null>(null);
  const busyRef = useRef(false);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    void findMyRoom()
      .then((found) => {
        if (alive.current) setRoom(found);
      })
      .catch(() => {
        if (alive.current) setRoom(null);
      });
    return () => {
      alive.current = false;
    };
  }, []);

  /** The open room after a refusal that means our copy was stale. */
  async function reload() {
    const found = await findMyRoom().catch(() => null);
    if (alive.current) setRoom(found);
  }

  async function inviteTo(code: string) {
    try {
      const next = await addAiBuddy(code, persona);
      if (!alive.current) return;
      setRoom(next);
      onInvited(code);
    } catch (err) {
      const reason = aiBuddyProblem(err);
      if (!alive.current) return;
      setProblem(reason);
      if (reason === "ai_buddy_exists" || reason === "room_full" || reason === "room_ended") await reload();
    }
  }

  async function createAndGo() {
    let created: SpaRoomRecord;
    try {
      created = await createSpaRoom();
    } catch (err) {
      const lock = roomLockFromError(err);
      if (lock) await inviteTo(lock.code);
      else if (alive.current) setProblem("generic");
      return;
    }
    const code = normalizeRoomCode(created.code);
    if (!code) {
      if (alive.current) setProblem("generic");
      return;
    }
    // The room exists now, so go in even when the companion could not follow.
    await addAiBuddy(code, persona).catch(() => undefined);
    onOpenRoom(code);
  }

  async function invite() {
    if (busyRef.current || room === undefined) return;
    busyRef.current = true;
    setBusy(true);
    setProblem(null);
    try {
      if (room) await inviteTo(room.code);
      else await createAndGo();
    } finally {
      busyRef.current = false;
      if (alive.current) setBusy(false);
    }
  }

  const buddy = room?.aiBuddy ?? null;
  const here = buddy?.persona === persona;
  const full = !!room && !buddy && room.memberCount >= room.cap;
  const state = here ? "in-room" : buddy ? "other" : full ? "full" : "invite";
  const label =
    state === "in-room"
      ? t("game.ai.invite.inRoom")
      : state === "other"
        ? t("game.ai.invite.otherBuddy", { name: buddy!.nickname || t("game.aiCompanion") })
        : state === "full"
          ? t("game.ai.invite.full", { cap: room!.cap })
          : busy
            ? t("game.aiBuddyJoining")
            : t("game.ai.invite.button");

  return (
    <>
      <button
        type="button"
        className="beda-action is-invite"
        data-testid="beda-friend-invite-room"
        data-state={state}
        data-ready={room === undefined ? "0" : "1"}
        aria-label={state === "invite" && !busy ? t("game.ai.invite.aria", { name }) : undefined}
        disabled={state !== "invite" || busy || room === undefined}
        onClick={() => void invite()}
      >
        {state === "invite" ? <GameIcon name="door" /> : null}
        {label}
      </button>
      {state === "other" ? (
        <button type="button" className="beda-ai-link" data-testid="beda-friend-open-room" onClick={() => onOpenRoom(room!.code)}>
          {t("game.ai.invite.open")}
        </button>
      ) : null}
      {problem && state === "invite" ? (
        <p className="beda-buddy-error" role="alert" data-testid="beda-friend-invite-error">
          {t(`game.aiBuddyError.${problem}`)}
        </p>
      ) : null}
    </>
  );
}
