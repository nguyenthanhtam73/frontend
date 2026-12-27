"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type { KeyboardEvent, MouseEvent } from "react";
import { useTranslations } from "next-intl";

import { RoomStride } from "@/components/mascot/game/room-stride";
import { BeDaDrawWait, BeDaPixiStage, useDrawRetry } from "@/components/mascot/game/be-da-pixi-stage";
import { LOBBY_ENTRANCE_VEIL_MS, lobbyEntranceVeilVisible } from "@/lib/mascot/game/lobby-entrance";
import { clearBedaReady, noteBedaReady } from "@/lib/mascot/beda-ready";
import { SpaProblemLine } from "@/components/mascot/game/be-da-spa-room";
import { AiBadge } from "@/components/mascot/game/be-da-ai-badge";
import { BeDaLostMarker } from "@/components/mascot/game/be-da-lost-item";
import { BeDaFriendCard, type FriendCardAction } from "@/components/mascot/game/be-da-friend-card";
import { BeDaSpeechLayer, anchorFromArt } from "@/components/mascot/game/be-da-speech-layer";
import type { SpeechBubbles } from "@/components/mascot/game/use-speech-bubbles";
import { LobbyInviteButton, LobbyInviteStack } from "@/components/mascot/game/be-da-lobby-invite";
import type { LobbyInvitePanel } from "@/components/mascot/game/use-lobby-invites";
import { GameIcon } from "@/components/mascot/game/icons";
import { gameDress, type GameLook } from "@/lib/mascot/game/look";
import type { AiLostItem } from "@/lib/mascot/game/ai-activities-api";
import {
  SAMPLE_LOBBY_FRIENDS,
  lobbyNeutralView,
  lobbyTagNudgePx,
  sampleFriendView,
  type LobbySpot,
} from "@/lib/mascot/game/lobby";
import { isSessionId, type LobbyActor } from "@/lib/mascot/game/lobby-live";
import { CaroWinnerBadges } from "@/components/mascot/game/be-da-caro-badges";
import { CaroChallengeButton, CaroCrownBadge } from "@/components/mascot/game/be-da-caro-parts";
import type { CaroTarget } from "@/components/mascot/game/use-caro";
import { isAiPersona } from "@/lib/mascot/game/companion";
import type { CaroWeeklyRank } from "@/lib/mascot/game/caro";
import { lookArt, playerActorArt } from "@/lib/game/core/art";
import type { ShellSnapshot } from "@/lib/game/core/types";
import { BedaVirtualJoystick } from "@/components/mascot/game/beda-virtual-joystick";
import { useBedaSpawnPulse } from "@/components/mascot/game/use-beda-spawn";
import { useLobbyMotion } from "@/components/mascot/game/use-lobby-motion";
import { useFollowCompanion } from "@/components/mascot/game/use-follow-companion";
import { ZERO_JOYSTICK_DRIVE, type JoystickDrive } from "@/lib/mascot/game/virtual-joystick";
import {
  SPA_CODE_ALPHABET,
  SPA_ROOM_CODE_LENGTH,
  formatRoomEndDate,
  normalizeRoomCode,
  type RoomClock,
  type SpaNotice,
} from "@/lib/mascot/game/spa-room";
import type { GamePose } from "@/lib/mascot/game/look";
import type { LobbyYou } from "@/components/mascot/game/use-lobby-presence";
import type { SkyPeriod } from "@/lib/mascot/game/sky";
import type { BeDaView } from "@/lib/mascot/model";

function actorMotion(pose: GamePose | null, walking: boolean): "idle" | "walk" | "wave" {
  if (walking) return "walk";
  if (pose === "wave" || pose === "cheer" || pose === "poke") return "wave";
  return "idle";
}

/** Today's lost item on the map, while it is still unclaimed. */
export type LobbyLost = {
  item: AiLostItem;
  /** Bumps when the player asks to be shown where it is. */
  focus: number;
  onOpen: () => void;
};

function actorArt(actor: LobbyActor): string[] {
  const sample = SAMPLE_LOBBY_FRIENDS.find((friend) => friend.id === actor.id);
  const base = actor.sample && sample ? sampleFriendView(sample) : lobbyNeutralView();
  const view = actor.gender === "male" ? { ...base, gender: "male" as const } : base;
  return lookArt(view, actor.look, true);
}

const NO_BUBBLES: SpeechBubbles = {};

function lobbyAnchor(speaker: string, frame: HTMLElement) {
  const scene = frame.closest<HTMLElement>(".beda-lobby");
  const person = Array.from(scene?.querySelectorAll<HTMLElement>("[data-friend-id]") ?? []).find(
    (el) => el.dataset.friendId === speaker,
  );
  if (!scene || !person || person.style.display === "none") return null;
  if (scene.dataset.engine !== "pixi") return anchorFromArt(person.querySelector(".beda-friend-art"));
  // The canvas has no DOM box. The runtime keeps this element just under the feet.
  const rise = Number(person.dataset.rise);
  if (!rise || !person.style.left) return null;
  const box = person.getBoundingClientRect();
  const feetY = box.top - 6;
  return { x: box.left + box.width / 2, headY: feetY - rise, feetY };
}

const TREES = [
  { x: 4, y: 20, s: 0.8 },
  { x: 16, y: 26, s: 0.7 },
  { x: 30, y: 22, s: 0.85 },
  { x: 70, y: 24, s: 0.9 },
  { x: 84, y: 32, s: 0.75 },
  { x: 96, y: 28, s: 1 },
  { x: 8, y: 78, s: 1.1 },
  { x: 98, y: 82, s: 1.05 },
];

const FLOWERS = [
  { x: 12, y: 70 },
  { x: 26, y: 88 },
  { x: 64, y: 74 },
  { x: 80, y: 90 },
];

export function BeDaLobby({
  sky,
  player,
  locale,
  look,
  dragLabel,
  selectedId,
  actors,
  you,
  live,
  sampleHall = false,
  spawnSettled = true,
  hall,
  hallFull,
  nextHall,
  nicknameError,
  onSelect,
  onAction,
  onWalk,
  onNickname,
  onSwitchHall,
  onCreateRoom,
  onJoinRoom,
  myRooms = [],
  creatingRoom = false,
  createProblem = null,
  activeRoom = null,
  invites = null,
  hideYouFigure = false,
  loaderGender = player.gender,
  bubbles = NO_BUBBLES,
  lost = null,
  friendActions,
  onChallenge,
  youCrown = false,
  youCaroRank = null,
  youCaroStreak = null,
  caroHud = null,
  children,
}: {
  sky: SkyPeriod;
  player: BeDaView;
  locale: string;
  look: GameLook;
  hideYouFigure?: boolean;
  /** `null` while the account's gender is unknown. */
  loaderGender?: BeDaView["gender"] | null;
  dragLabel: string;
  selectedId: string;
  actors: readonly LobbyActor[];
  you: LobbyYou;
  live: boolean;
  /** True when the sample hall is shown (no live socket expected). */
  sampleHall?: boolean;
  spawnSettled?: boolean;
  hall: number;
  hallFull: boolean;
  nextHall: number | null;
  nicknameError: boolean;
  onSelect: (id: string) => void;
  onAction: (kind: FriendCardAction) => void;
  onWalk: (x: number, y: number) => void;
  onNickname: (value: string) => boolean;
  onSwitchHall: (lobby: number) => void;
  onCreateRoom?: () => void;
  onJoinRoom?: (code: string) => void;
  myRooms?: readonly string[];
  creatingRoom?: boolean;
  createProblem?: SpaNotice;
  /** The one room this account is still in. Hides create, join, and find. */
  activeRoom?: RoomClock | null;
  /** Room invites over the lobby socket. Only live people can be invited. */
  invites?: LobbyInvitePanel | null;
  /** AI companions' speech bubbles, keyed by session id. */
  bubbles?: SpeechBubbles;
  lost?: LobbyLost | null;
  /** More actions on a companion's card, under «Đi dạo cùng». */
  friendActions?: (actor: LobbyActor) => ReactNode;
  /** «Solo cờ caro» on an opponent's card. */
  onChallenge?: (target: CaroTarget) => void;
  /** You hold today's Boss crown. */
  youCrown?: boolean;
  /** Your own weekly Top 3 and win streak, worn like everyone else's. */
  youCaroRank?: CaroWeeklyRank | null;
  youCaroStreak?: number | null;
  /** Weekly caro board and daily quest, under the room buttons. */
  caroHud?: ReactNode;
  /** Extra controls above the canvas. */
  children?: ReactNode;
}) {
  const tLobby = useTranslations("mascot");
  const frameRef = useRef<HTMLDivElement>(null);
  const worldRef = useRef<HTMLDivElement>(null);
  const offsetRef = useRef(0);
  const liftRef = useRef(0);
  const seenSelect = useRef<string | null>(null);
  const [pixi, setPixi] = useState(true);
  const [framed, setFramed] = useState(false);
  const [cameraSettled, setCameraSettled] = useState(false);
  const [veilClock, setVeilClock] = useState(0);
  const veilStartedRef = useRef(performance.now());
  const [entranceOpenGen, setEntranceOpenGen] = useState(0);
  const told = useRef(false);
  const drawRetry = useDrawRetry(pixi && !framed);
  function tell(engine: "pixi" | "dom") {
    noteBedaReady(engine, window, document.body, told);
  }
  useEffect(() => {
    return () => {
      clearBedaReady(document.body);
    };
  }, []);
  const [roomNote, setRoomNote] = useState(false);
  const snapRef = useRef<ShellSnapshot>({ scene: "lobby", sky, sprites: [] });
  const [showHint, setShowHint] = useState(true);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(you.nickname);
  const [entering, setEntering] = useState(false);
  const [roomDraft, setRoomDraft] = useState("");
  const [roomError, setRoomError] = useState(false);
  const night = sky === "night" || sky === "evening";
  const spots: LobbySpot[] = [
    ...actors.map((actor) => ({ id: actor.id, x: actor.x, y: actor.y })),
    { id: "you", x: you.x, y: you.y },
  ];
  const selected = actors.find((actor) => actor.id === selectedId) ?? null;
  const follow = useFollowCompanion({ actors, you, hall, live });
  const stickDrive = useRef<JoystickDrive>({ ...ZERO_JOYSTICK_DRIVE });
  const entranceVeil =
    pixi &&
    lobbyEntranceVeilVisible({
      sampleHall,
      arrivalSettled: spawnSettled,
      pixiFramed: framed,
      cameraSettled,
      veilStartedAt: veilStartedRef.current,
      now: veilClock > 0 ? veilClock : performance.now(),
    });
  const youSpawnKey = `you-h${hall}-e${entranceOpenGen}`;
  const spawnPulse = useBedaSpawnPulse([...actors.map((actor) => actor.id), youSpawnKey]);
  const wasVeilRef = useRef(true);

  useEffect(() => {
    veilStartedRef.current = performance.now();
    setCameraSettled(false);
    setVeilClock(performance.now());
    delete document.body.dataset.bedaLobbyCameraSettled;
  }, [hall]);

  useEffect(() => {
    return () => {
      delete document.body.dataset.bedaLobbyCameraSettled;
    };
  }, []);

  useEffect(() => {
    if (!pixi || !spawnSettled) {
      setCameraSettled(false);
      delete document.body.dataset.bedaLobbyCameraSettled;
      return;
    }
    const readSettled = () => document.body.dataset.bedaLobbyCameraSettled === "1";
    const bump = () => setVeilClock(performance.now());
    if (readSettled()) {
      setCameraSettled(true);
      bump();
      return;
    }
    setCameraSettled(false);
    const obs = new MutationObserver(() => {
      if (!readSettled()) return;
      setCameraSettled(true);
      bump();
      obs.disconnect();
    });
    obs.observe(document.body, { attributes: true, attributeFilter: ["data-beda-lobby-camera-settled"] });
    const fallback = window.setTimeout(() => {
      if (readSettled()) setCameraSettled(true);
      bump();
    }, LOBBY_ENTRANCE_VEIL_MS + 50);
    return () => {
      obs.disconnect();
      window.clearTimeout(fallback);
    };
  }, [pixi, spawnSettled, framed, you.x, you.y, hall]);

  useEffect(() => {
    if (!entranceVeil) return;
    const id = window.setTimeout(() => setVeilClock(performance.now()), LOBBY_ENTRANCE_VEIL_MS);
    return () => window.clearTimeout(id);
  }, [entranceVeil]);

  useEffect(() => {
    if (wasVeilRef.current && !entranceVeil) setEntranceOpenGen((value) => value + 1);
    wasVeilRef.current = entranceVeil;
  }, [entranceVeil]);
  const motion = useLobbyMotion({
    frameRef,
    worldRef,
    you,
    actors,
    onWalk,
    stickRef: stickDrive,
    enabled: !pixi,
    spawnSettled,
    hall,
    getFollow: follow.target,
    onManualWalk: follow.stop,
    onEmptyTap: () => {
      setShowHint(false);
      onSelect("");
    },
  });
  useEffect(() => {
    if (pixi) return;
    motion.current.recenter();
  }, [hall, pixi]);

  const lostFocus = lost?.focus ?? 0;
  const seenFocus = useRef(0);
  useEffect(() => {
    if (!lost || lostFocus === seenFocus.current || (pixi && !framed)) return;
    seenFocus.current = lostFocus;
    motion.current.focus(lost.item.x, lost.item.y);
  }, [lost, lostFocus, pixi, framed, motion]);

  snapRef.current = {
    scene: "lobby",
    sky,
    lobbyHall: hall,
    lobbySpawnSettled: spawnSettled,
    sprites: [
      ...actors.map((actor) => ({
        id: actor.id,
        x: actor.x,
        y: actor.y,
        facing: actor.facing,
        art: actorArt(actor),
        local: false as const,
        motion: actorMotion(actor.pose, actor.walking),
      })),
      {
        id: "you",
        x: you.x,
        y: you.y,
        facing: you.facing,
        art: playerActorArt(player, look),
        local: true as const,
        motion: actorMotion(you.pose, false),
      },
    ],
  };

  useEffect(() => {
    if (!nicknameError) return;
    setDraft(you.nickname);
    setEditing(true);
  }, [nicknameError, you.nickname]);

  const paint = (offset: number) => {
    const frame = frameRef.current;
    const world = worldRef.current;
    if (!frame || !world) return;
    const max = Math.max(0, world.offsetWidth - frame.clientWidth);
    const next = Math.min(max, Math.max(0, offset));
    const dx = next - offsetRef.current;
    offsetRef.current = next;
    motion.current.panBy(-dx, 0);
  };

  const revealSelected = () => {
    if (pixi) return;
    const frame = frameRef.current;
    const world = worldRef.current;
    if (!frame || !world || !selected) return;
    const el = world.querySelector<HTMLElement>(`[data-friend-id="${selected.id}"]`);
    if (!el) return;
    const frameBox = frame.getBoundingClientRect();
    const box = el.getBoundingClientRect();
    if (box.left >= frameBox.left + 12 && box.right <= frameBox.right - 12) return;
    const dx = box.left + box.width / 2 - (frameBox.left + frameBox.width / 2);
    paint(offsetRef.current + dx);
  };

  const settleLift = () => {
    if (pixi) return;
    const frame = frameRef.current;
    const world = worldRef.current;
    if (!frame || !world) return;
    const nav = frame.closest(".beda-game")?.querySelector<HTMLElement>(".beda-nav");
    if (!nav) return;
    const navTop = nav.getBoundingClientRect().top;
    let extra = Number.NEGATIVE_INFINITY;
    world.querySelectorAll<HTMLElement>(".beda-friend").forEach((el) => {
      const bottom = el.getBoundingClientRect().bottom + 6;
      extra = Math.max(extra, bottom - (navTop - 2));
    });
    if (!Number.isFinite(extra)) return;
    const current = liftRef.current;
    let next = current;
    if (extra > 0.5) next = current + Math.ceil(extra);
    else if (extra < -2) next = Math.max(0, current + Math.floor(extra));
    next = Math.min(next, Math.round(frame.clientHeight * 0.45));
    if (next === current) return;
    liftRef.current = next;
    motion.current.panBy(0, -(next - current), false);
  };

  const syncRef = useRef<() => void>(() => {});
  syncRef.current = () => {
    if (seenSelect.current !== selectedId) {
      seenSelect.current = selectedId;
      revealSelected();
    }
    settleLift();
  };

  useLayoutEffect(() => {
    const frame = frameRef.current;
    const world = worldRef.current;
    if (!frame || !world) return;
    const run = () => syncRef.current();
    run();
    const nav = frame.closest(".beda-game")?.querySelector<HTMLElement>(".beda-nav");
    const observer = new ResizeObserver(run);
    observer.observe(frame);
    observer.observe(world);
    if (nav) observer.observe(nav);
    window.addEventListener("resize", run);
    const viewport = window.visualViewport;
    viewport?.addEventListener("resize", run);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", run);
      viewport?.removeEventListener("resize", run);
    };
  }, [selectedId]);

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if ((event.target as HTMLElement).closest("button, a")) return;
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    setShowHint(false);
    paint(offsetRef.current + (event.key === "ArrowLeft" ? -140 : 140));
  }

  return (
    <div
      ref={frameRef}
      className="beda-lobby"
      data-testid="beda-lobby"
      data-lobby-mode={live ? "live" : "sample"}
      data-engine={pixi ? "pixi" : "dom"}
      data-sky={sky}
      tabIndex={0}
      aria-label={dragLabel}
      style={{ ["--beda-ground-end" as string]: night ? "#6f9474" : "#9fd48e" }}
      onKeyDown={onKeyDown}
      onClick={(event: MouseEvent<HTMLDivElement>) => {
        const target = event.target as HTMLElement;
        if (target.closest("button, a, input, .beda-actions, .beda-invite-stack, .beda-follow-chip")) return;
        setShowHint(false);
        onSelect("");
      }}
    >
      {pixi ? (
        <BeDaPixiStage
          scene="lobby"
          art={snapRef.current.sprites.map((sprite) => sprite.art.join(" ")).join(" ")}
          snapshot={() => snapRef.current}
          labels={frameRef}
          onWalk={onWalk}
          getStick={() => stickDrive.current}
          getFollow={follow.target}
          onManualWalk={follow.stop}
          onEmptyTap={() => {
            setShowHint(false);
            onSelect("");
          }}
          api={motion}
          onReady={() => {
            setFramed(true);
            tell("pixi");
          }}
          onError={() => {
            setPixi(false);
            setFramed(true);
            tell("dom");
          }}
        />
      ) : null}
      <BeDaDrawWait
        open={pixi && (!framed || entranceVeil)}
        testId={framed ? "beda-lobby-entrance" : "beda-draw-wait"}
        messageKey="game.lobbyEntering"
        gender={loaderGender}
        retry={drawRetry && !framed}
        onRetry={() => {
          setPixi(false);
          setFramed(true);
          tell("dom");
        }}
      />
      <div ref={worldRef} className="beda-lobby-world">
        <div className={`beda-lobby-sky beda-sky beda-sky-${sky}`} />
        <div
          className="beda-hill"
          style={{ left: "-8%", width: "48%", background: night ? "#7d739e" : "#a9dcc4" }}
        />
        <div
          className="beda-hill"
          style={{ left: "40%", width: "62%", background: night ? "#9486b0" : "#b9e5cf" }}
        />
        <div
          className="beda-ground"
          style={{
            background: night
              ? "linear-gradient(#8eae8c, #6f9474)"
              : "linear-gradient(#bfe6a8, #9fd48e)",
          }}
        />
        <div className="beda-plaza" />
        <div className="beda-plaza-inner" />
        {TREES.map((tree) => (
          <div
            key={`${tree.x}-${tree.y}`}
            className="beda-tree"
            style={{
              left: `${tree.x}%`,
              top: `${tree.y}%`,
              transform: `translate(-50%, -100%) scale(${tree.s})`,
              zIndex: 1,
            }}
          >
            <i />
            <b />
          </div>
        ))}
        <div className="beda-fountain" style={{ zIndex: 3 }}>
          <div className="beda-fountain-arc" />
          <div className="beda-fountain-stem" />
          <div className="beda-fountain-top" />
          <div className="beda-fountain-basin" />
          <div className="beda-fountain-water" />
          <i className="beda-spark" style={{ left: "18%", top: "20%" }} />
          <i className="beda-spark" style={{ right: "16%", top: "28%", animationDelay: "0.6s" }} />
          <i className="beda-spark" style={{ left: "46%", top: "6%", animationDelay: "1.1s" }} />
        </div>
        {FLOWERS.map((flower) => (
          <i
            key={`${flower.x}-${flower.y}`}
            className="beda-spark"
            style={{
              left: `${flower.x}%`,
              top: `${flower.y}%`,
              background: "#ffb7c9",
              boxShadow: "none",
              width: 10,
              height: 10,
            }}
          />
        ))}
        <i className="beda-butterfly" style={{ left: "24%", top: "30%" }} />
        <i className="beda-butterfly" style={{ left: "58%", top: "26%", animationDelay: "0.8s" }} />
        <i className="beda-butterfly" style={{ left: "80%", top: "32%", animationDelay: "1.4s" }} />
        {actors.map((actor) => (
          <FriendButton
            key={actor.id}
            actor={actor}
            locale={locale}
            selected={actor.id === selectedId}
            nudge={lobbyTagNudgePx(actor, spots)}
            art={actorArt(actor).join(" ")}
            pixi={pixi}
            onSelect={onSelect}
            spawning={spawnPulse.has(actor.id)}
          />
        ))}
        {lost ? <BeDaLostMarker item={lost.item} highlight={lost.focus > 0} onOpen={lost.onOpen} /> : null}
        <div
          className={
            spawnPulse.has(youSpawnKey)
              ? "beda-friend beda-pose beda-spawn-active"
              : "beda-friend beda-pose"
          }
          data-lobby-you=""
          data-friend-id="you"
          data-pixi-label="you"
          data-testid="beda-lobby-you"
          data-art={playerActorArt(player, look).join(" ")}
          style={{ ["--ms" as string]: "1.2" }}
        >
          <button
            type="button"
            className="beda-friend-hit"
            onClick={(event) => {
              event.preventDefault();
              event.stopPropagation();
            }}
          >
            {pixi ? null : (
              <span className="beda-friend-art">
                <span className="beda-ground-shadow" aria-hidden />
                <span className="beda-spawn-burst" aria-hidden />
                <span className="beda-ring" />
                <span className="beda-feet beda-spawn-figure">
                  {hideYouFigure ? (
                    <span className="beda-figure-slot" data-testid="beda-figure-slot" aria-hidden />
                  ) : (
                    <RoomStride view={player} locale={locale} dress={gameDress(look, you.pose)} />
                  )}
                </span>
              </span>
            )}
            <span
              className="beda-tag beda-tag-me"
              style={{ ["--nudge" as string]: `${lobbyTagNudgePx({ id: "you", x: you.x, y: you.y }, spots)}px` }}
            >
              <GameIcon name="pin" className="beda-tag-pin" />
              <span className="beda-tag-label">{you.nickname}</span>
              {youCrown ? <CaroCrownBadge /> : null}
            </span>
          </button>
          <CaroWinnerBadges rank={youCaroRank} streak={youCaroStreak} />
        </div>
      </div>
      <div className="beda-lobby-chrome">
        {activeRoom ? (
          <RoomPill
            label={tLobby("game.spaGoRoomShort")}
            note={
              activeRoom.endsAt
                ? tLobby("game.spaOneRoom", {
                    name: activeRoom.name || activeRoom.code,
                    date: formatRoomEndDate(new Date(activeRoom.endsAt), locale),
                  })
                : tLobby("game.spaOneRoomNoDate", { name: activeRoom.name || activeRoom.code })
            }
            go={tLobby("game.spaGoRoom")}
            open={roomNote}
            onToggle={() => setRoomNote((value) => !value)}
            onGo={() => onJoinRoom?.(activeRoom.code)}
          />
        ) : null}
        <div className="beda-spa-entry" data-testid="beda-spa-entry">
          {activeRoom ? null : (
            <>
          {myRooms.map((code) => (
            <button
              key={code}
              type="button"
              className="is-reenter"
              data-testid="beda-reenter-room"
              onClick={() => onJoinRoom?.(code)}
            >
              {tLobby("game.spaReenter", { code })}
            </button>
          ))}
          <button
            type="button"
            data-testid="beda-create-room"
            disabled={creatingRoom}
            onClick={() => onCreateRoom?.()}
          >
            {tLobby("game.spaCreate")}
          </button>
          {entering ? (
            <form
              data-testid="beda-room-code-form"
              onSubmit={(event) => {
                event.preventDefault();
                const next = normalizeRoomCode(roomDraft);
                if (!next) {
                  setRoomError(true);
                  return;
                }
                setRoomError(false);
                onJoinRoom?.(next);
              }}
            >
              <input
                data-testid="beda-room-code"
                aria-label={tLobby("game.spaCodeLabel")}
                value={roomDraft}
                maxLength={SPA_ROOM_CODE_LENGTH}
                autoCapitalize="characters"
                autoComplete="off"
                spellCheck={false}
                onChange={(event) => {
                  const next = event.target.value
                    .toUpperCase()
                    .split("")
                    .filter((char) => SPA_CODE_ALPHABET.includes(char))
                    .join("")
                    .slice(0, SPA_ROOM_CODE_LENGTH);
                  setRoomDraft(next);
                  setRoomError(false);
                }}
              />
              <button type="submit" data-testid="beda-join-room">
                {tLobby("game.spaJoin")}
              </button>
            </form>
          ) : (
            <button type="button" data-testid="beda-enter-code" onClick={() => setEntering(true)}>
              {tLobby("game.spaEnter")}
            </button>
          )}
          {roomError ? <p role="alert">{tLobby("game.spaCodeBad")}</p> : null}
          {createProblem ? <SpaProblemLine notice={createProblem} /> : null}
            </>
          )}
          {caroHud}
        </div>
        {hallFull && nextHall != null ? (
          <div className="beda-switch" data-testid="beda-hall-switch">
            <span>{tLobby("game.hallFullAsk", { lobby: hall })}</span>
            <button type="button" onClick={() => onSwitchHall(nextHall)}>
              {tLobby("game.hallNext", { lobby: nextHall })}
            </button>
          </div>
        ) : hallFull ? (
          <div className="beda-switch" data-testid="beda-hall-switch">
            {tLobby("game.hallsFull")}
          </div>
        ) : null}
        {editing ? (
          <form
            className="beda-nick beda-card"
            data-testid="beda-nickname"
            onSubmit={(event) => {
              event.preventDefault();
              const ok = onNickname(draft);
              if (ok) setEditing(false);
            }}
          >
            <label htmlFor="beda-nick-input">{tLobby("game.nickname")}</label>
            <input
              id="beda-nick-input"
              value={draft}
              maxLength={24}
              autoComplete="off"
              onChange={(event) => setDraft(event.target.value)}
            />
            {nicknameError ? (
              <p role="alert">{tLobby("game.nicknameRejected")}</p>
            ) : null}
            <button type="submit">{tLobby("game.nicknameSave")}</button>
          </form>
        ) : null}
        {follow.followed && !selected ? (
          <div className="beda-follow-chip" data-testid="beda-follow-chip">
            <span role="status">{tLobby("game.followingBot", { name: follow.followed.nickname })}</span>
            <button type="button" data-testid="beda-follow-chip-stop" onClick={follow.stop}>
              {tLobby("game.followStop")}
            </button>
          </div>
        ) : null}
        {selected ? (
          <BeDaFriendCard
            nickname={selected.nickname}
            bot={selected.isBot}
            badges={
              selected.caroWeeklyRank || selected.caroWinStreak ? (
                <CaroWinnerBadges rank={selected.caroWeeklyRank} streak={selected.caroWinStreak} placement="card" />
              ) : null
            }
            onClose={() => onSelect("")}
            onAction={onAction}
            extraActions={challengeExtra(
              selected.isBot ? (
                <div className="beda-action-row is-follow">
                  <button
                    type="button"
                    className="beda-action is-follow"
                    data-testid="beda-friend-follow"
                    aria-pressed={follow.followId === selected.id}
                    onClick={() => {
                      if (follow.followId === selected.id) {
                        follow.stop();
                        return;
                      }
                      follow.start(selected);
                      // Close the card so the stroll is visible.
                      onSelect("");
                    }}
                  >
                    <GameIcon name="pin" />
                    {tLobby(follow.followId === selected.id ? "game.followStop" : "game.followStart")}
                  </button>
                  {friendActions?.(selected)}
                </div>
              ) : invites && live && !selected.sample && isSessionId(selected.id) ? (
                <LobbyInviteButton
                  state={invites.buttonFor(selected.id)}
                  onInvite={() => invites.invite(selected.id, selected.nickname)}
                />
              ) : undefined,
              onChallenge &&
                (selected.isBot ? isAiPersona(selected.persona) : live && !selected.sample && isSessionId(selected.id))
                ? () => {
                    onChallenge(selected);
                    onSelect("");
                  }
                : null,
            )}
          />
        ) : null}
        <BeDaSpeechLayer bubbles={bubbles} anchor={lobbyAnchor} />
        {invites ? (
          <LobbyInviteStack
            panel={invites}
            locale={locale}
            creatingRoom={creatingRoom}
            onCreateRoom={onCreateRoom}
          />
        ) : null}
        <div className="beda-zoom" data-testid="beda-zoom">
          <button type="button" aria-label={tLobby("game.zoomIn")} onClick={() => motion.current.zoomBy(1.2)}>
            +
          </button>
          <button type="button" aria-label={tLobby("game.zoomOut")} onClick={() => motion.current.zoomBy(1 / 1.2)}>
            −
          </button>
          <button
            type="button"
            className="beda-locate"
            data-testid="beda-recenter"
            aria-label={tLobby("game.backToMe")}
            onClick={() => motion.current.recenter()}
          >
            <svg className="beda-locate-ico" viewBox="0 0 32 32" aria-hidden>
              <circle cx="16" cy="16" r="5.5" fill="none" stroke="currentColor" strokeWidth="2.4" />
              <path d="M16 3.5v5.2M16 23.3v5.2M3.5 16h5.2M23.3 16h5.2" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
              <circle cx="16" cy="16" r="1.7" fill="currentColor" />
            </svg>
          </button>
        </div>
        {showHint && !editing && !invites?.incoming && !invites?.notice ? (
          <div className="beda-drag-hint">{dragLabel}</div>
        ) : null}
        {children}
        <BedaVirtualJoystick driveRef={stickDrive} hidden={!!selectedId} />
      </div>
    </div>
  );
}

function challengeExtra(base: ReactNode, onChallenge: (() => void) | null): ReactNode {
  if (!onChallenge) return base;
  return (
    <>
      <CaroChallengeButton onClick={onChallenge} />
      {base}
    </>
  );
}

function FriendButton({
  actor,
  locale,
  selected,
  nudge,
  art,
  pixi,
  spawning,
  onSelect,
}: {
  actor: LobbyActor;
  locale: string;
  selected: boolean;
  nudge: number;
  art: string;
  pixi: boolean;
  spawning?: boolean;
  onSelect: (id: string) => void;
}) {
  const sample = SAMPLE_LOBBY_FRIENDS.find((friend) => friend.id === actor.id);
  const base = actor.sample && sample ? sampleFriendView(sample) : lobbyNeutralView();
  const view = actor.gender === "male" ? { ...base, gender: "male" as const } : base;
  const pose: GamePose | null = actor.pose;
  const dress = gameDress(actor.look, pose);
  return (
    <div
      className={
        selected
          ? spawning
            ? "beda-friend beda-pose is-selected beda-spawn-active"
            : "beda-friend beda-pose is-selected"
          : spawning
            ? "beda-friend beda-pose beda-spawn-active"
            : "beda-friend beda-pose"
      }
      data-sample={actor.sample ? "true" : "false"}
      data-friend-id={actor.id}
      data-pixi-label={actor.id}
      data-testid={`beda-friend-${actor.id}`}
      data-art={art}
    >
      <button type="button" className="beda-friend-hit" onClick={() => onSelect(actor.id)}>
        {pixi ? null : (
          <span className="beda-friend-art">
            <span className="beda-ground-shadow" aria-hidden />
            <span className="beda-spawn-burst" aria-hidden />
            <span className="beda-ring" />
            <span className="beda-feet beda-spawn-figure">
              <RoomStride view={view} locale={locale} dress={dress} marks={false} imageLoading="lazy" />
            </span>
          </span>
        )}
        <span className="beda-tag" style={{ ["--nudge" as string]: `${nudge}px` }}>
          <span className="beda-tag-label">{actor.nickname}</span>
          {actor.hasCaroCrown ? <CaroCrownBadge /> : null}
          {actor.isBot ? <AiBadge /> : null}
        </span>
      </button>
      <CaroWinnerBadges rank={actor.caroWeeklyRank} streak={actor.caroWinStreak} />
    </div>
  );
}

function RoomPill({
  label,
  note,
  go,
  open,
  onToggle,
  onGo,
}: {
  label: string;
  note: string;
  go: string;
  open: boolean;
  onToggle: () => void;
  onGo: () => void;
}) {
  return (
    <div className="beda-room-pill" data-testid="beda-one-room">
      <button
        type="button"
        className="beda-room-pill-btn"
        data-testid="beda-current-room"
        aria-expanded={open}
        aria-label={note}
        onClick={onToggle}
      >
        <GameIcon name="door" className="beda-ico-sm" />
        {label}
      </button>
      {open ? (
        <div className="beda-room-pill-pop" role="dialog" data-testid="beda-one-room-pop">
          <p>{note}</p>
          <button type="button" data-testid="beda-go-room" onClick={onGo}>
            {go}
          </button>
        </div>
      ) : null}
    </div>
  );
}
