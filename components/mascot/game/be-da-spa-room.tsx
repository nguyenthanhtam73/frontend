"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { MouseEvent } from "react";
import { useTranslations } from "next-intl";

import { bubbleColour, bubbleFrameStyle } from "@/lib/mascot/game/bubble-colour";
import { RoomStride } from "@/components/mascot/game/room-stride";
import { StreakBoard } from "@/components/mascot/game/be-da-streak-board";
import { RoomQuestCard, RoomTodayList, RoomTogetherDock } from "@/components/mascot/game/be-da-room-shared";
import { RoomTreeDock, RoomTreePlant, RoomTreeProvider } from "@/components/mascot/game/be-da-room-tree";
import { BeDaSkinSheet } from "@/components/mascot/game/be-da-skin-sheet";
import type { RoomTreePanel } from "@/components/mascot/game/use-room-tree";
import { BedaVirtualJoystick } from "@/components/mascot/game/beda-virtual-joystick";
import { useBedaSpawnPulse } from "@/components/mascot/game/use-beda-spawn";
import { useSpaMotion } from "@/components/mascot/game/use-lobby-motion";
import { ZERO_JOYSTICK_DRIVE, type JoystickDrive } from "@/lib/mascot/game/virtual-joystick";
import { BeDaGameOpening } from "@/components/mascot/game/be-da-game-opening";
import { AiBadge } from "@/components/mascot/game/be-da-ai-badge";
import { DaDiaryExit } from "@/components/mascot/game/be-da-exit";
import { localePath } from "@/lib/mascot/game/path";
import { BeDaAiBuddy } from "@/components/mascot/game/be-da-ai-buddy";
import { BeDaFriendCard } from "@/components/mascot/game/be-da-friend-card";
import { BeDaSpeechLayer, anchorFromArt } from "@/components/mascot/game/be-da-speech-layer";
import type { SpeechBubbles } from "@/components/mascot/game/use-speech-bubbles";
import { isAiPersona, type AiPersona } from "@/lib/mascot/game/companion";
import { CaroChallengeButton } from "@/components/mascot/game/be-da-caro-parts";
import type { CaroTarget } from "@/components/mascot/game/use-caro";
import { isSessionId } from "@/lib/mascot/game/lobby-live";
import type { AiBuddyProblem, SpaAiBuddy } from "@/lib/mascot/game/spa-room-api";
import { GameIcon } from "@/components/mascot/game/icons";
import type { RoomTogether } from "@/components/mascot/game/use-room-shared";
import { gameDress, type GameLook, type GamePose } from "@/lib/mascot/game/look";
import { lobbyNeutralView, sampleFriendView, SAMPLE_LOBBY_FRIENDS } from "@/lib/mascot/game/lobby";
import {
  SPA_CODE_ALPHABET,
  SPA_DEFAULT_SPAWN,
  SPA_ROOM_CAP,
  SPA_ROOM_CODE_LENGTH,
  SPA_ROOM_LIFE_DAYS,
  SPA_SEATS,
  SPA_LABEL_FADE_MS,
  SPA_LABEL_REVEAL_MS,
  SPA_YOU,
  formatRoomEndDate,
  normalizeRoomCode,
  rankCareStreaks,
  roomInviteUrl,
  shouldCopyInviteLink,
  spaRoomOnlineCount,
  spaFootScale,
  spaStackZ,
  type RoomClock,
  type SpaBoardRow,
  type SpaGuest,
  type SpaNotice,
  spaCharacterLabel,
  spaRoomUiEntryPhase,
} from "@/lib/mascot/game/spa-room";
import type { BeDaView } from "@/lib/mascot/model";
import { useAuthStore } from "@/lib/stores/auth-store";

export type SpaRoomState = {
  code: string;
  count: number;
  cap: number;
  guests: readonly SpaGuest[];
  notice: SpaNotice;
  /** My last server position, when the room has sent one. */
  you?: { x: number; y: number } | null;
  youStreak?: number;
  /** My room nickname, used to mark my streak board row. Empty in the sample room. */
  youNickname?: string;
  /** Friendly name. The header uses «Phòng bạn bè» when this is empty or just the code. */
  name?: string;
  /** Days still left in the 8-day room. Null when the end is unknown. */
  daysLeft?: number | null;
  /** Set when create/join answered 409 already_in_room for a different room. */
  lock?: RoomClock | null;
  /** Live presence. Null until the socket says how many people are here. Hidden at 0. */
  onlineCount?: number | null;
  /** Real room codes wait here instead of showing the sample cast. */
  entry?: "loading" | "room" | "error";
  /** The room's AI companion. Undefined until the room has answered, and in the sample room. */
  aiBuddy?: SpaAiBuddy | null;
  /** AI companion speech bubbles, keyed by session id. */
  bubbles?: SpeechBubbles;
  onAddBuddy?: (persona: AiPersona) => Promise<AiBuddyProblem | null>;
  onRemoveBuddy?: () => Promise<AiBuddyProblem | null>;
};

const NO_BUBBLES: SpeechBubbles = {};

function spaAnchor(speaker: string, frame: HTMLElement) {
  const person = Array.from(frame.querySelectorAll<HTMLElement>(".beda-spa-person[data-friend-id]")).find(
    (el) => el.dataset.friendId === speaker,
  );
  return anchorFromArt(person?.querySelector(".beda-spa-art .bd-figure"));
}

/** Phones move the secondary room controls behind «Thêm». */
const COMPACT_HUD = "(max-width: 599px)";

function subscribeCompact(onChange: () => void) {
  const media = window.matchMedia?.(COMPACT_HUD);
  media?.addEventListener("change", onChange);
  return () => media?.removeEventListener("change", onChange);
}

function useCompactHud(): boolean {
  return useSyncExternalStore(
    subscribeCompact,
    () => window.matchMedia?.(COMPACT_HUD)?.matches ?? false,
    () => false,
  );
}

export function SpaProblemLine({ notice }: { notice: SpaNotice }) {
  const t = useTranslations("mascot");
  const text =
    notice === "full"
      ? t("game.spaFull")
      : notice === "missing"
        ? t("game.spaMissing")
        : notice === "bad-code"
          ? t("game.spaCodeBad")
          : notice === "name"
            ? t("game.nicknameRejected")
            : notice === "rate"
              ? t("game.spaRate")
              : notice === "too-many"
                ? t("game.spaTooMany")
                : notice === "already-in" || notice === "ended"
                  ? null
                : notice === "member"
                  ? t("game.spaMember")
                  : notice === "offline"
                    ? t("game.spaOffline")
                    : null;
  if (!text) return null;
  return (
    <p role="alert" data-testid="beda-room-problem">
      {text}
    </p>
  );
}

export function BeDaSpaRoom({
  locale,
  player,
  look,
  soundOn,
  selectedId,
  youPose,
  room,
  onSelect,
  onAction,
  onChallenge,
  onLeave,
  onToggleSound,
  onWalk,
  onLoadBoard,
  inviteInitiallyOpen = false,
  onGoToRoom,
  onCreateRoom,
  creatingRoom = false,
  together = null,
  tree = null,
  treeDetailOpen = false,
  boardInitiallyOpen = false,
  previewBoard = null,
  panel: panelProp,
  onPanel,
  onRetry,
  onQuit,
  onOpenSeedBag,
  revealGuestId = null,
  holdReveal = false,
  hideYouFigure = false,
}: {
  locale: string;
  player: BeDaView;
  look: GameLook;
  hideYouFigure?: boolean;
  soundOn: boolean;
  selectedId: string;
  youPose: GamePose | null;
  room: SpaRoomState;
  onSelect: (id: string) => void;
  onAction: (kind: "wave" | "heart" | "outfit" | "cheer" | "poke") => void;
  /** «Thách đấu góp xu» on a guest's card. */
  onChallenge?: (target: CaroTarget) => void;
  onLeave: () => void;
  onLobby: () => void;
  onToggleSound: () => void;
  onWalk?: (x: number, y: number, pace?: "walk" | "idle") => void;
  onLoadBoard?: () => Promise<readonly SpaBoardRow[]>;
  inviteInitiallyOpen?: boolean;
  onGoToRoom?: (code: string) => void;
  onCreateRoom?: () => void;
  creatingRoom?: boolean;
  /** Quest, Hôm nay, and nudges. Hidden when the mascot gate answers 404. */
  together?: RoomTogether | null;
  /** Shared tree. Hidden when the mascot gate answers 404. */
  tree?: RoomTreePanel | null;
  /** Open the 7-stage sheet on first paint. Screenshots use this. */
  treeDetailOpen?: boolean;
  /** Open the streak board on first paint. Screenshots use this. */
  boardInitiallyOpen?: boolean;
  /** Skip the board request. Screenshots pass the rows they want to show. */
  previewBoard?: readonly SpaBoardRow[] | null;
  /** Which shared panel is open. Omit to let the room remember the tap. */
  panel?: "quest" | "today" | null;
  onPanel?: (panel: "quest" | "today" | null) => void;
  onRetry?: () => void;
  /** Confirmed «Rời phòng». This is the only action that deletes membership. */
  onQuit?: () => void;
  onOpenSeedBag?: () => void;
  /** Screenshot hook: show this guest's name without waiting for a tap. */
  revealGuestId?: string | null;
  /** Screenshot hook: keep the tapped name up instead of fading it. */
  holdReveal?: boolean;
}) {
  const t = useTranslations("mascot");
  const user = useAuthStore((s) => s.user);
  const userId = user?.id;
  const entryPhase = spaRoomUiEntryPhase(room.entry);
  const [inviteCopied, setInviteCopied] = useState(false);
  const inviteToastTimer = useRef(0);
  // Sharing happens on the button. The old sheet flag no longer opens a card.
  void inviteInitiallyOpen;
  const [localPanel, setLocalPanel] = useState<"quest" | "today" | null>(null);
  const panel = panelProp !== undefined ? panelProp : localPanel;
  const roomEnded = room.notice === "ended" || room.daysLeft === 0;
  function choosePanel(next: "quest" | "today" | null) {
    onPanel?.(next);
    if (panelProp === undefined) setLocalPanel(next);
  }
  const [endedJoin, setEndedJoin] = useState(false);
  const [endedDraft, setEndedDraft] = useState("");
  const [endedCodeBad, setEndedCodeBad] = useState(false);
  const [boardOpen, setBoardOpen] = useState(boardInitiallyOpen);
  const [boardRows, setBoardRows] = useState<readonly SpaBoardRow[]>(previewBoard ?? []);
  const [boardLoading, setBoardLoading] = useState(false);
  const [quitAsk, setQuitAsk] = useState(false);
  const compact = useCompactHud();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuShown = compact && menuOpen;
  useEffect(() => {
    if (!menuShown) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuShown]);
  /** Null until the first open, so the check-in hooks stay idle for everyone else. */
  const [skinSheet, setSkinSheet] = useState<"open" | "closed" | null>(null);
  const [shownGuest, setShownGuest] = useState<string | null>(holdReveal ? revealGuestId : null);
  const [labelFading, setLabelFading] = useState(false);
  const revealTimer = useRef(0);
  const fadeTimer = useRef(0);
  const seenSelect = useRef(holdReveal ? revealGuestId ?? "" : "");
  const armReveal = useCallback((id: string) => {
    if (!id || id === "you") return;
    window.clearTimeout(revealTimer.current);
    window.clearTimeout(fadeTimer.current);
    setLabelFading(false);
    setShownGuest(id);
    if (holdReveal && id === revealGuestId) return;
    revealTimer.current = window.setTimeout(() => {
      setLabelFading(true);
      fadeTimer.current = window.setTimeout(() => {
        setShownGuest(null);
        setLabelFading(false);
      }, SPA_LABEL_FADE_MS);
    }, SPA_LABEL_REVEAL_MS);
  }, [holdReveal, revealGuestId]);
  useEffect(() => {
    if (revealGuestId) armReveal(revealGuestId);
    return () => {
      window.clearTimeout(revealTimer.current);
      window.clearTimeout(fadeTimer.current);
    };
  }, [armReveal, revealGuestId]);
  useEffect(() => {
    if (!selectedId || selectedId === seenSelect.current) return;
    seenSelect.current = selectedId;
    armReveal(selectedId);
  }, [armReveal, selectedId]);
  const frameRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const [barOverflow, setBarOverflow] = useState(false);
  useEffect(() => {
    const el = barRef.current;
    if (!el) return;
    const check = () => {
      // The end pad is room after the last pill, not a sign that another pill is hidden.
      const hidden = el.scrollWidth - el.clientWidth - el.scrollLeft;
      setBarOverflow(hidden > parseFloat(getComputedStyle(el).paddingRight) + 2);
    };
    check();
    const observer = new ResizeObserver(check);
    observer.observe(el);
    el.addEventListener("scroll", check, { passive: true });
    return () => {
      observer.disconnect();
      el.removeEventListener("scroll", check);
    };
  }, [together?.visible, room.entry, compact]);
  // Members the server has not placed yet wait on their room slot.
  const standing = room.guests.map((guest) => {
    const seat = SPA_SEATS.find((item) => item.id === guest.seat) ?? SPA_SEATS[0]!;
    return { ...guest, x: guest.x ?? seat.x / 100, y: guest.y ?? seat.y / 100 };
  });
  const cap = room.cap || SPA_ROOM_CAP;
  const count = Math.min(cap, Math.max(0, room.count));
  const showYou = room.notice !== "full";
  const stickDrive = useRef<JoystickDrive>({ ...ZERO_JOYSTICK_DRIVE });
  const spawnPulse = useBedaSpawnPulse([
    ...standing.map((guest) => guest.id),
    ...(showYou ? (["you"] as const) : []),
  ]);
  const motion = useSpaMotion({
    frameRef,
    viewRef,
    stageRef,
    guests: standing.map((guest) => ({ id: guest.id, x: guest.x, y: guest.y, facing: guest.facing })),
    you: room.you ?? null,
    onWalk,
    stickRef: stickDrive,
    enabled: entryPhase !== "loading" && entryPhase !== "error",
    memory: { code: room.code, userId },
  });
  const youStreak = room.youStreak ?? 0;
  const youTagName = spaCharacterLabel(room.youNickname ?? "");
  const notice =
    room.notice === "full"
      ? t("game.spaFull")
      : room.notice === "missing"
        ? t("game.spaMissing")
        : room.notice === "bad-code"
          ? t("game.spaCodeBad")
          : room.notice === "name"
            ? t("game.nicknameRejected")
            : room.notice === "rate"
              ? t("game.spaRate")
              : room.notice === "too-many"
                ? t("game.spaTooMany")
                : room.notice === "already-in" || room.notice === "ended"
                  ? null
                : room.notice === "member"
                  ? t("game.spaMember")
                  : room.notice === "offline"
                    ? t("game.spaOffline")
                    : null;

  function onBackground(event: MouseEvent<HTMLDivElement>) {
    const target = event.target as HTMLElement;
    if (target.closest("button, a, input, .beda-actions, .beda-joystick, .beda-invite-card, .beda-spa-head, .beda-room-lock, .beda-room-sheet, .beda-room-bar, .beda-room-menu, .beda-room-dock, .beda-tree-spot, .beda-tree-chip, .beda-tree-sheet, .beda-tree-card, .beda-tree-shade, .beda-spa-buddy, .beda-buddy-picker, .beda-exit")) return;
    onSelect("");
  }

  async function openBoard() {
    setBoardOpen(true);
    if (previewBoard) {
      setBoardRows(previewBoard);
      setBoardLoading(false);
      return;
    }
    if (onLoadBoard) {
      setBoardLoading(true);
      try {
        setBoardRows(await onLoadBoard());
        return;
      } catch {
        /* Fall back to whoever is already in the room. */
      } finally {
        setBoardLoading(false);
      }
    }
    setBoardLoading(false);
    setBoardRows(
      rankCareStreaks([
        { nickname: room.youNickname || t("game.you"), careStreak: youStreak },
        ...room.guests
          .filter((guest) => !guest.sample && !guest.isBot)
          .map((guest) => ({ nickname: guest.nickname, careStreak: guest.careStreak ?? 0 })),
      ]),
    );
  }

  function showInviteCopied() {
    setInviteCopied(true);
    window.clearTimeout(inviteToastTimer.current);
    inviteToastTimer.current = window.setTimeout(() => setInviteCopied(false), 2400);
  }

  async function onInvite() {
    if (room.code.length !== 6) return;
    const invite = roomInviteUrl(room.code);
    let shared = false;
    let errorName: string | null = null;
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ url: invite, title: t("game.spaRoomName") });
        shared = true;
      } catch (err) {
        errorName = err instanceof DOMException ? err.name : "failed";
      }
    }
    if (!shouldCopyInviteLink(shared, errorName)) return;
    const ok = await copyText(invite);
    if (ok) showInviteCopied();
  }

  const roomTitle = room.name && room.name !== room.code ? room.name : t("game.spaRoomName");
  const memberLine = t("game.spaMembers", { count, cap });
  const online = spaRoomOnlineCount(room.onlineCount);
  const onlineLine = online == null ? "" : t("game.spaOnline", { count: online });
  const dayLine =
    room.daysLeft == null ? "" : t("game.spaDaysLeft", { left: room.daysLeft, total: SPA_ROOM_LIFE_DAYS });
  const lock = room.lock ?? null;
  const lockName = lock ? lock.name || lock.code : "";
  const lockDate = lock?.endsAt ? formatRoomEndDate(new Date(lock.endsAt), locale) : "";

  const selectedGuest = room.guests.find((guest) => guest.id === selectedId) ?? null;
  // First child of both returns, so it stays mounted and can fade over the room.
  const loading = (
    <BeDaGameOpening
      testId="beda-room-loading"
      open={entryPhase === "loading"}
      gender={hideYouFigure ? null : player.gender}
      portal
      messageKey="game.spaEnteringWarm"
    />
  );
  const exitHref = localePath(locale, "/dashboard");
  if (entryPhase === "loading" || entryPhase === "error") {
    return (
      <>
        {loading}
        <div className="beda-spa" data-testid="beda-spa">
          <DaDiaryExit href={exitHref} className="beda-spa-exit" />
          <div className="beda-room-entry">
            {entryPhase === "error" ? (
              <>
                <p data-testid="beda-room-error">{room.notice === "rate" ? t("game.spaRate") : t("game.spaEnterFailed")}</p>
                <button type="button" className="beda-room-retry" data-testid="beda-room-retry" onClick={onRetry}>
                  {t("game.spaRetry")}
                </button>
              </>
            ) : null}
          </div>
        </div>
      </>
    );
  }

  const boardButton = (
    <button
      type="button"
      className={boardOpen ? "beda-spa-board is-on" : "beda-spa-board"}
      data-testid="beda-streak-board"
      onClick={() => {
        setMenuOpen(false);
        void openBoard();
      }}
    >
      {t("game.spaBoard")}
    </button>
  );
  const togetherButtons = together?.visible ? (
    <RoomTogetherDock
      questLabel={t("game.roomQuestOpen")}
      todayLabel={t("game.roomTodayOpen")}
      onQuest={() => {
        setMenuOpen(false);
        choosePanel(panel === "quest" ? null : "quest");
      }}
      onToday={() => {
        setMenuOpen(false);
        choosePanel(panel === "today" ? null : "today");
      }}
    />
  ) : null;
  const zoomButtons = (
    <>
      <button type="button" aria-label={t("game.zoomIn")} onClick={() => motion.current.zoomBy(1.2)}>
        +
      </button>
      <button type="button" aria-label={t("game.zoomOut")} onClick={() => motion.current.zoomBy(1 / 1.2)}>
        −
      </button>
    </>
  );
  const muteButton = (
    <button
      type="button"
      className={compact ? "beda-spa-iconbtn" : "beda-spa-iconbtn beda-spa-mute"}
      data-testid="beda-mute"
      aria-pressed={soundOn}
      aria-label={soundOn ? t("game.soundOn") : t("game.soundOff")}
      onClick={onToggleSound}
    >
      <GameIcon name={soundOn ? "soundOn" : "soundOff"} className="beda-ico-sm" />
    </button>
  );
  const quitButton = (
    <button
      type="button"
      className="beda-room-quit"
      data-testid="beda-room-quit"
      onClick={() => {
        setMenuOpen(false);
        setQuitAsk(true);
      }}
    >
      {t("game.spaLeave")}
    </button>
  );

  return (
    <>
    {loading}
    <RoomTreeProvider panel={tree ?? null} locale={locale} startOpen={treeDetailOpen} roomCode={room.code} daysLeft={room.daysLeft ?? null} onOpenBag={onOpenSeedBag} onSkinCheck={() => setSkinSheet("open")}>
    <div ref={frameRef} className="beda-spa" data-testid="beda-spa" onClick={onBackground}>
      {selectedGuest ? (
        <BeDaFriendCard
          nickname={selectedGuest.nickname}
          bot={selectedGuest.isBot}
          onClose={() => onSelect("")}
          onAction={onAction}
          extraActions={
            <>
            {onChallenge &&
            (selectedGuest.isBot
              ? isAiPersona(selectedGuest.persona)
              : !selectedGuest.sample && isSessionId(selectedGuest.id)) ? (
              <CaroChallengeButton
                onClick={() => {
                  onChallenge({
                    id: selectedGuest.id,
                    nickname: selectedGuest.nickname,
                    isBot: selectedGuest.isBot,
                    persona: selectedGuest.persona,
                    gender: selectedGuest.gender,
                    look: { outfit: selectedGuest.outfit, hair: selectedGuest.hair, clip: selectedGuest.clip },
                  });
                  onSelect("");
                }}
              />
            ) : null}
            {selectedGuest.isBot ? null : (
            <div className="beda-action-row is-gesture">
              <button type="button" className="beda-action is-cheer" data-testid="beda-cheer" onClick={() => onAction("cheer")}>
                {t("game.cheer")}
              </button>
              <button type="button" className="beda-action is-poke" data-testid="beda-poke" onClick={() => onAction("poke")}>
                {t("game.poke")}
              </button>
            </div>
            )}
            </>
          }
        />
      ) : null}
      <div ref={viewRef} className="beda-spa-view">
        <div className="beda-spa-room-bg" aria-hidden />
      <div ref={stageRef} className="beda-spa-floor" data-testid="beda-spa-floor">
        <RoomTreePlant />
        {standing.map((guest) => (
          <SpaPerson
            key={guest.id}
            guest={guest}
            locale={locale}
            selected={guest.id === selectedId}
            y={guest.y}
            scale={spaFootScale(guest.y)}
            spawning={spawnPulse.has(guest.id)}
            onSelect={(id) => {
              seenSelect.current = id;
              onSelect(id);
              armReveal(id);
            }}
          />
        ))}
        {showYou ? (
          <div
            className={
              spawnPulse.has("you")
                ? "beda-spa-person is-you beda-pose beda-spawn-active"
                : "beda-spa-person is-you beda-pose"
            }
            data-spa-you="you"
            data-outfit={look.outfit}
            data-hair={look.hair}
            data-pose={youPose ?? ""}
            data-testid="beda-spa-you"
            style={{
              zIndex: spaStackZ(room.you?.y ?? 0.7),
              ["--scale" as string]: String(SPA_YOU.scale),
              ["--mx" as string]: `${(room.you?.x ?? SPA_DEFAULT_SPAWN.x) * 100}%`,
              ["--my" as string]: `${(room.you?.y ?? SPA_DEFAULT_SPAWN.y) * 100}%`,
            }}
          >
            <span className="beda-spa-art">
              <span className="beda-spawn-burst" aria-hidden />
              {hideYouFigure ? null : <span className="beda-spa-shadow" aria-hidden />}
              <span className="beda-spawn-figure">
                {hideYouFigure ? (
                  <span className="beda-figure-slot" data-testid="beda-figure-slot" aria-hidden />
                ) : (
                  <RoomStride view={player} locale={locale} dress={gameDress(look, youPose)} overlay={<Cheeks />} />
                )}
              </span>
            </span>
            {youPose === "cheer" || youPose === "poke" ? (
              <span
                className="beda-gesture-bubble"
                data-testid="beda-gesture-bubble"
                data-bubble={bubbleColour(player.loadout.bubble)?.id}
                style={bubbleFrameStyle(player.loadout.bubble)}
              >
                {youPose === "cheer" ? t("game.cheerBubble") : t("game.pokeBubble")}
              </span>
            ) : null}
            <span className="beda-name-slot" aria-hidden />
          </div>
        ) : null}
      </div>
      </div>

      <div
        className="beda-spa-labels"
        data-testid="beda-spa-labels"
        data-revealed={shownGuest ?? ""}
        data-fading={labelFading ? "1" : "0"}
      >
        {standing.map((guest) => (
          <button
            key={guest.id}
            type="button"
            className="beda-spa-label"
            data-label-for={guest.id}
            onClick={() => {
              seenSelect.current = guest.id;
              onSelect(guest.id);
              armReveal(guest.id);
            }}
          >
            <NamePill nickname={guest.nickname} streak={guest.careStreak ?? 0} bot={guest.isBot} />
          </button>
        ))}
        {showYou && youTagName ? (
          <div className="beda-spa-label" data-label-for="you">
            <NamePill nickname={youTagName} streak={youStreak} mine />
          </div>
        ) : null}
      </div>

      {compact ? (
        <div className="beda-spa-floorline" aria-hidden />
      ) : (
        <>
          <div
            ref={barRef}
            className={barOverflow ? "beda-room-bar is-overflow" : "beda-room-bar"}
            data-testid="beda-room-bar"
            data-overflow={barOverflow ? "1" : "0"}
          >
            {boardButton}
            {togetherButtons}
          </div>
          <div className="beda-zoom" data-testid="beda-zoom">
            {zoomButtons}
          </div>
        </>
      )}

      <BedaVirtualJoystick driveRef={stickDrive} hidden={!!selectedId} />

      {quitAsk ? (
        <div className="beda-room-quit-shade" role="alertdialog" aria-modal="true" data-testid="beda-room-quit-dialog">
          <div className="beda-room-quit-card">
            <p>{t("game.spaLeaveConfirm")}</p>
            <div className="beda-room-quit-actions">
              <button type="button" data-testid="beda-room-quit-cancel" onClick={() => setQuitAsk(false)}>
                {t("game.spaLeaveNo")}
              </button>
              <button
                type="button"
                data-testid="beda-room-quit-yes"
                onClick={() => {
                  setQuitAsk(false);
                  onQuit?.();
                }}
              >
                {t("game.spaLeave")}
              </button>
            </div>
          </div>
        </div>
      ) : null}


      <RoomTreeDock />

      {together?.visible && panel ? (
        <div className="beda-room-sheet" data-testid="beda-room-sheet" role="dialog" aria-modal="false" aria-label={panel === "quest" ? t("game.roomQuestTitle") : t("game.roomTodayTitle")}>
          <button type="button" className="beda-room-sheet-close" data-testid="beda-room-sheet-close" onClick={() => choosePanel(null)}>
            {t("game.spaBoardClose")}
          </button>
          {panel === "quest" ? <RoomQuestCard together={together} locale={locale} /> : <RoomTodayList together={together} locale={locale} roomEnded={roomEnded} />}
        </div>
      ) : null}

      <header className={compact ? "beda-spa-head is-compact" : "beda-spa-head"}>
        <button type="button" className="beda-spa-back" data-testid="beda-spa-leave" aria-label={t("game.back")} onClick={onLeave}>
          <LeaveArrow />
        </button>
        {compact ? null : <DaDiaryExit href={exitHref} className="beda-spa-exit-inline" />}
        <div className="beda-spa-titlecard" data-testid="beda-spa-title">
          <strong>{roomTitle}</strong>
          <span className="beda-spa-meta" data-testid="beda-spa-meta">
            <span className="beda-spa-bit">
              {memberLine}
              {onlineLine || dayLine ? <span className="beda-spa-join"> · </span> : null}
            </span>
            {onlineLine ? (
              <span className="beda-spa-bit beda-spa-online" data-testid="beda-spa-online">
                {onlineLine}
                {dayLine ? " · " : ""}
              </span>
            ) : null}
            {dayLine ? <span className="beda-spa-bit beda-spa-days">{dayLine}</span> : null}
          </span>
        </div>
        {compact ? null : quitButton}
        {lock || room.notice === "ended" ? null : (
          <button type="button" className="beda-invite-open" data-testid="beda-invite-open" onClick={() => void onInvite()}>
            {t("game.spaInviteOpen")}
          </button>
        )}
        {compact ? (
          <button
            type="button"
            className="beda-spa-more"
            data-testid="beda-room-more"
            aria-label={t("game.spaMore")}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
          >
            <MoreDots />
          </button>
        ) : null}
      </header>

      {compact ? <DaDiaryExit href={exitHref} className="beda-spa-exit" /> : null}
      {compact ? null : muteButton}

      {room.onAddBuddy && room.onRemoveBuddy && room.aiBuddy !== undefined && !lock ? (
        <BeDaAiBuddy
          key={room.code}
          locale={locale}
          buddy={room.aiBuddy}
          canInvite={!roomEnded && room.notice !== "full" && count < cap}
          onAdd={room.onAddBuddy}
          onRemove={room.onRemoveBuddy}
        />
      ) : null}

      <BeDaSpeechLayer bubbles={room.bubbles ?? NO_BUBBLES} anchor={spaAnchor} />

      {menuShown ? (
        <>
          <div className="beda-room-menu-shade" aria-hidden onClick={() => setMenuOpen(false)} />
          <div className="beda-room-menu" data-testid="beda-room-menu" role="group" aria-label={t("game.spaMore")}>
            <div className="beda-room-menu-grid">
              {boardButton}
              {togetherButtons}
            </div>
            <div className="beda-room-menu-tools">
              {muteButton}
              <div className="beda-room-menu-zoom" data-testid="beda-zoom">
                {zoomButtons}
              </div>
            </div>
            {quitButton}
          </div>
        </>
      ) : null}

      {notice ? (
        <p className="beda-spa-status" role="status">
          {notice}
        </p>
      ) : null}

      {room.notice === "ended" && !lock ? (
        <div className="beda-room-lock beda-room-ended" data-testid="beda-room-ended" role="dialog" aria-modal="true">
          <p>{t("game.spaEnded")}</p>
          {together?.visible ? <RoomQuestCard together={together} locale={locale} /> : null}
          <button
            type="button"
            data-testid="beda-ended-create"
            disabled={creatingRoom}
            onClick={() => onCreateRoom?.()}
          >
            {t("game.spaCreate")}
          </button>
          {endedJoin ? (
            <form
              data-testid="beda-ended-code-form"
              onSubmit={(event) => {
                event.preventDefault();
                const next = normalizeRoomCode(endedDraft);
                if (!next) {
                  setEndedCodeBad(true);
                  return;
                }
                setEndedCodeBad(false);
                onGoToRoom?.(next);
              }}
            >
              <input
                data-testid="beda-ended-code"
                aria-label={t("game.spaCodeLabel")}
                value={endedDraft}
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
                  setEndedDraft(next);
                  setEndedCodeBad(false);
                }}
              />
              <button type="submit" data-testid="beda-ended-join-submit">
                {t("game.spaJoin")}
              </button>
            </form>
          ) : (
            <button type="button" className="is-join" data-testid="beda-ended-join" onClick={() => setEndedJoin(true)}>
              {t("game.spaEnter")}
            </button>
          )}
          {endedCodeBad ? <p className="beda-ended-bad">{t("game.spaCodeBad")}</p> : null}
        </div>
      ) : null}

      {lock ? (
        <div className="beda-room-lock" data-testid="beda-room-lock" role="dialog" aria-modal="true">
          <p>
            {lockDate
              ? t("game.spaOneRoom", { name: lockName, date: lockDate })
              : t("game.spaOneRoomNoDate", { name: lockName })}
          </p>
          <button type="button" data-testid="beda-current-room" onClick={() => onGoToRoom?.(lock.code)}>
            {t("game.spaGoRoom")}
          </button>
        </div>
      ) : null}

      {inviteCopied ? (
        <p className="beda-invite-toast" data-testid="beda-invite-toast" role="status">
          {t("game.spaInviteCopied")}
        </p>
      ) : null}
      {boardOpen ? (
        <StreakBoard
          rows={boardRows}
          guests={room.guests}
          aiBuddy={room.aiBuddy ?? null}
          youNickname={room.youNickname || ""}
          youLabel={t("game.you")}
          youProfile={user}
          watered={tree?.visible && tree.tree ? tree.tree.watered : []}
          player={player}
          look={look}
          locale={locale}
          loading={boardLoading}
          onClose={() => setBoardOpen(false)}
        />
      ) : null}
    </div>
    </RoomTreeProvider>
    {skinSheet ? (
      <BeDaSkinSheet
        open={skinSheet === "open"}
        locale={locale}
        player={player}
        look={look}
        tree={tree}
        onClose={() => setSkinSheet("closed")}
      />
    ) : null}
    </>
  );
}

function SpaPerson({
  guest,
  locale,
  selected,
  y,
  scale,
  spawning,
  onSelect,
}: {
  guest: SpaGuest;
  locale: string;
  selected: boolean;
  y: number;
  scale: number;
  spawning?: boolean;
  onSelect: (id: string) => void;
}) {
  const t = useTranslations("mascot");
  const sample = guest.sample ? SAMPLE_LOBBY_FRIENDS.find((friend) => friend.id === guest.id) : undefined;
  const base = sample ? sampleFriendView(sample) : lobbyNeutralView();
  const view = guest.gender === "male" ? { ...base, gender: "male" as const } : base;
  const dress = gameDress({ outfit: guest.outfit, hair: guest.hair, clip: guest.clip }, guest.pose);
  return (
    <div
      className={[
        "beda-spa-person beda-pose",
        selected ? "is-selected" : "",
        spawning ? "beda-spawn-active" : "",
      ]
        .filter(Boolean)
        .join(" ")}
      data-sample={guest.sample ? "true" : "false"}
      data-friend-id={guest.id}
      data-outfit={guest.outfit}
      data-hair={guest.hair}
      data-pose={guest.pose ?? ""}
      data-testid={`beda-spa-guest-${guest.id}`}
      style={{
        zIndex: spaStackZ(y),
        ["--scale" as string]: String(scale),
      }}
    >
      <button type="button" className="beda-spa-hit" onClick={() => onSelect(guest.id)}>
        <span className="beda-spa-art">
          <span className="beda-spawn-burst" aria-hidden />
          <span className="beda-spa-shadow" aria-hidden />
          <span className="beda-spawn-figure">
            <RoomStride view={view} locale={locale} dress={dress} marks={false} imageLoading="lazy" overlay={<Cheeks />} />
          </span>
        </span>
        {!guest.isBot && (guest.pose === "cheer" || guest.pose === "poke") ? (
          <span
            className="beda-gesture-bubble"
            data-bubble={bubbleColour(guest.bubble)?.id}
            style={bubbleFrameStyle(guest.bubble)}
          >
            {guest.pose === "cheer" ? t("game.cheerBubble") : t("game.pokeBubble")}
          </span>
        ) : null}
        <span className="beda-name-slot" aria-hidden />
      </button>
    </div>
  );
}

function NamePill({
  nickname,
  streak,
  mine = false,
  bot = false,
}: {
  nickname: string;
  streak: number;
  mine?: boolean;
  bot?: boolean;
}) {
  const t = useTranslations("mascot");
  return (
    <span className="beda-name">
      <span className={mine ? "beda-tag beda-tag-me" : "beda-tag"}>
        {mine ? <Star /> : null}
        <span className="beda-tag-label">{nickname}</span>
        {bot ? <AiBadge /> : null}
      </span>
      <StreakFlame streak={streak} label={t("game.spaStreak", { count: streak })} />
    </span>
  );
}

function StreakFlame({ streak, label }: { streak: number; label: string }) {
  if (streak <= 0) return null;
  return (
    <span className="beda-fire" data-testid="beda-streak" aria-label={label}>
      🔥{streak}
    </span>
  );
}

function Cheeks() {
  return <span className="beda-cheeks" aria-hidden />;
}

function Star() {
  return (
    <svg className="beda-spa-star" viewBox="0 0 32 32" aria-hidden>
      <path d="m16 4 3.2 7.4 8 .8-6 5.2 1.8 7.8L16 21.2 9 25.2 10.8 17.4 4.8 12.2l8-.8Z" fill="#ffd15c" />
    </svg>
  );
}

function MoreDots() {
  return (
    <svg className="beda-ico-sm" viewBox="0 0 32 32" aria-hidden>
      <circle cx="7" cy="16" r="3" fill="currentColor" />
      <circle cx="16" cy="16" r="3" fill="currentColor" />
      <circle cx="25" cy="16" r="3" fill="currentColor" />
    </svg>
  );
}

function LeaveArrow() {
  return (
    <svg className="beda-ico-sm" viewBox="0 0 32 32" aria-hidden>
      <path d="M19 7 10 16l9 9" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

async function copyText(value: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(value);
    return true;
  } catch {
    try {
      const input = document.createElement("textarea");
      input.value = value;
      input.setAttribute("readonly", "");
      input.style.position = "fixed";
      input.style.left = "-999px";
      document.body.appendChild(input);
      input.select();
      const ok = document.execCommand("copy");
      input.remove();
      return ok;
    } catch {
      return false;
    }
  }
}
