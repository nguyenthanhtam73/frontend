"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useTranslations } from "next-intl";

import { BeDaFigure } from "@/components/mascot/be-da-figure";
import { BeDaIntroReset } from "@/components/mascot/intro/be-da-intro-reset";
import { BeDaActivitiesPill, BeDaActivitiesSheet, type ActivityTab } from "@/components/mascot/game/be-da-activities";
import { BeDaLostCard } from "@/components/mascot/game/be-da-lost-item";
import { BeDaLobby } from "@/components/mascot/game/be-da-lobby";
import { BeDaRoomVisitor } from "@/components/mascot/game/be-da-room-visitor";
import type { AiActivities } from "@/components/mascot/game/use-ai-activities";
import { BeDaDrawWait, BeDaPixiStage, useDrawRetry } from "@/components/mascot/game/be-da-pixi-stage";
import { clearBedaReady, noteBedaReady } from "@/lib/mascot/beda-ready";
import { BeDaSpaRoom, type SpaRoomState } from "@/components/mascot/game/be-da-spa-room";
import { SeedBagLoader } from "@/components/mascot/game/be-da-seed-bag";
import type { RoomTreePanel } from "@/components/mascot/game/use-room-tree";
import type { RoomTogether } from "@/components/mascot/game/use-room-shared";
import type { CaroTarget } from "@/components/mascot/game/use-caro";
import type { CaroWeeklyRank } from "@/lib/mascot/game/caro";
import type { LobbyInvitePanel } from "@/components/mascot/game/use-lobby-invites";
import type { SpeechBubbles } from "@/components/mascot/game/use-speech-bubbles";
import type { RoomClock, SpaNotice } from "@/lib/mascot/game/spa-room";
import { BeDaQuestChest, useCoinTicker } from "@/components/mascot/game/be-da-quest-chest";
import { DockIcon, type DockIconName } from "@/components/mascot/game/dock-icons";
import { DaDiaryExit } from "@/components/mascot/game/be-da-exit";
import { GameIcon } from "@/components/mascot/game/icons";
import { formatGameCoins } from "@/lib/mascot/game/coins";
import type { QuestChestGrant } from "@/lib/mascot/game/quest-chest";
import { BeDaHallChip, BeDaHallPicker, hallChipLabel } from "@/components/mascot/game/be-da-hall-switcher";
import { BedaMissionSkeleton } from "@/components/mascot/game/beda-room-sheet-skeleton";
import {
  BeDaCabinetSheet,
  type BedaCabinetDevPreview,
} from "@/components/mascot/game/be-da-cabinet-sheet";
import {
  BeDaJournalSheet,
  type BedaJournalDevPreview,
} from "@/components/mascot/game/be-da-journal-sheet";
import {
  BeDaProgressSheet,
  type BedaProgressDevPreview,
} from "@/components/mascot/game/be-da-progress-sheet";
import {
  BeDaRoutineSheet,
  type BedaRoutineManualEditBody,
} from "@/components/mascot/game/be-da-routine-sheet";
import type { QuickSkinPick } from "@/lib/mascot/game/beda-routine-create";
import type { SkinProfileResponse } from "@/lib/types/profile";
import type { RoutineDTO } from "@/lib/types/routine";
import { LOBBY_PLAYER_SPOT } from "@/lib/mascot/game/lobby";
import {
  defaultLobbyNickname,
  lobbyActors,
  type LobbyActor,
  type LobbyCount,
} from "@/lib/mascot/game/lobby-live";
import type { HallNotice } from "@/lib/mascot/game/lobby-hall-ui";
import { gameDress, tabAfterWardrobeClose, type GameLook, type GamePose } from "@/lib/mascot/game/look";
import { equippedGameLook, grantedWardrobeItems, wardrobeThumbSrc } from "@/lib/mascot/game/wardrobe";
import { applyGear, gearChanged, type GearPatch } from "@/lib/mascot/game/closet";
import { bubbleColour, bubbleFrameStyle } from "@/lib/mascot/game/bubble-colour";
import { pickNudgeVoice } from "@/lib/mascot/game/nudge-voice";
import { BeDaWardrobe } from "@/components/mascot/game/be-da-wardrobe";
import type { ShopClosetItem } from "@/lib/mascot/game/xu-shop";
import { routineSummary } from "@/lib/mascot/game/missions";
import type { GameBubbleKind, GameQuest } from "@/lib/mascot/game/quests";
import { routineAffiliateLink } from "@/lib/routine/affiliate-link";
import { sessionGate } from "@/lib/routine/session-window";
import { RoomStride } from "@/components/mascot/game/room-stride";
import {
  gameRoomView,
  privateRoomView,
  roomStage,
  roomStageArt,
  roomStageReach,
} from "@/lib/mascot/game/room-view";
import { useRoomWalk } from "@/components/mascot/game/use-room-walk";
import { rememberRoomHint, roomHintFresh } from "@/lib/mascot/game/room-walk";
import { playerActorArt } from "@/lib/game/core/art";
import { mascotAssetUrl } from "@/lib/mascot/asset-url";
import { ROOM_SPAWN, ROOM_WALK_MASK } from "@/lib/mascot/game/room-walk";
import type { ShellSnapshot } from "@/lib/game/core/types";
import type { SkyPeriod } from "@/lib/mascot/game/sky";
import { mascotBubbleLine, type BeDaView } from "@/lib/mascot/model";

export type GameTab = "care" | "wardrobe" | "quests" | "lobby";

export type CareStep = {
  id: string;
  section: "morning" | "evening";
  title: string;
  category?: string;
  completed?: boolean;
  affiliate_link?: string;
  product_name?: string;
};

export type GameToast =
  | { name: string; kind: "wave" | "heart" | "outfit" | "worn" | "cheer" | "poke" }
  | { name: ""; kind: "wear-failed" }
  | { kind: "nudge"; message: string; variant?: unknown; type?: unknown; nudgeType?: unknown }
  /** Today's xu from an AI companion. */
  | { kind: "gift"; name: string; message: string; coins: number }
  /** Friendship points or a new level with a companion. */
  | { kind: "ai-friend"; name: string; points: number; level: number; leveledUp: boolean; coins: number }
  /** A companion was invited into the player's shared room. */
  | { kind: "ai-invited"; name: string; code: string }
  | null;

const NAV: { id: GameTab; icon: DockIconName; label: "care" | "wardrobe" | "quests" | "lobby" }[] = [
  { id: "care", icon: "care", label: "care" },
  { id: "wardrobe", icon: "wardrobe", label: "wardrobe" },
  { id: "quests", icon: "quests", label: "quests" },
  { id: "lobby", icon: "lobby", label: "lobby" },
];

const BURST = [
  { dx: "-28px", dy: "-36px", color: "#ffe08a" },
  { dx: "26px", dy: "-30px", color: "#fff" },
  { dx: "-8px", dy: "-48px", color: "#ffb3d4" },
  { dx: "18px", dy: "-12px", color: "#fff6c8" },
  { dx: "-22px", dy: "-8px", color: "#8fe6df" },
];

export function BeDaGameView({
  locale,
  tab,
  sky,
  coinsLabel,
  streakLabel,
  soundOn,
  quests,
  careSteps,
  routineData = null,
  routineLoading = false,
  routineLoadError = false,
  skinProfile = null,
  profileLoading = false,
  profileLoadError = false,
  onRetryRoutineLoads,
  routineTickError = null,
  pendingRoutineStepIds,
  routineCreateLoading = false,
  routineCreateError = null,
  routineSaveEditLoading = false,
  routineSaveEditError = null,
  skinTypeHint = null,
  onCreateRoutine,
  onSaveRoutineEdit,
  onToggleCareStep,
  onFinishCareSteps,
  routineSheetInitiallyOpen = false,
  routineSheetInitiallyEdit = false,
  journalSheetInitiallyOpen = false,
  journalDevPreview,
  cabinetSheetInitiallyOpen = false,
  cabinetDevPreview,
  progressSheetInitiallyOpen = false,
  progressDevPreview,
  bubbleKind,
  chestOpen,
  chestReady = false,
  chestSession = "",
  coinsValue = null,
  friendCount,
  selectedFriendId,
  toast,
  look,
  wornIds,
  hearts,
  giftTaken,
  player,
  burst,
  homeHref,
  onTab,
  onToggleSound,
  onSelectFriend,
  onFriendAction,
  onClaim,
  onChestClose = () => undefined,
  onReopenChest = () => undefined,
  onLook,
  closetAdmin = false,
  showHallHeadcount = false,
  ownedClipIds = [],
  introResetAdmin = false,
  onIntroReset,
  playerFigureHidden = false,
  wornLook = null,
  wavedToday = false,
  actors,
  you,
  hall = 1,
  hallCount,
  hallCap = 28,
  hallFull = false,
  nextHall = null,
  lobbyLive = false,
  lobbySampleHall = false,
  lobbySpawnSettled = true,
  nicknameError = false,
  onWalk = () => undefined,
  onNickname = () => false,
  onSwitchHall = () => undefined,
  onSwitchLeastFull = () => undefined,
  hallCounts = [],
  hallPickerOpen = false,
  hallSwitching = false,
  hallSwitchBlocked = false,
  hallNotice = null,
  onOpenHallPicker = () => undefined,
  onCloseHallPicker = () => undefined,
  onDismissHallNotice = () => undefined,
  spa = null,
  youPose = null,
  onCreateRoom,
  onJoinRoom,
  myRooms = [],
  onLeaveSpa,
  onSpaLobby,
  onSpaWalk,
  onSpaBoard,
  creatingRoom = false,
  createProblem = null,
  activeRoom = null,
  lobbyInvites = null,
  lobbyBubbles,
  spaInviteOpen = false,
  together = null,
  tree = null,
  roomPanel,
  onSpaRetry,
  onSpaQuit,
  onPlantSeed,
  shopCloset = [],
  wardrobeClosetLoading = false,
  onOpenShop,
  shopSlot = null,
  loiText = null,
  plainRoom = false,
  holdFrame = false,
  ai = null,
  lobbyFriendActions,
  onCaroChallenge,
  youCaroCrown = false,
  youCaroRank = null,
  youCaroStreak = null,
  caroHud = null,
}: {
  locale: string;
  tab: GameTab;
  sky: SkyPeriod;
  coinsLabel: string;
  streakLabel: string;
  soundOn: boolean;
  quests: GameQuest[];
  careSteps?: readonly CareStep[];
  routineData?: RoutineDTO | null;
  routineLoading?: boolean;
  routineLoadError?: boolean;
  skinProfile?: SkinProfileResponse | null;
  profileLoading?: boolean;
  profileLoadError?: boolean;
  onRetryRoutineLoads?: () => void;
  routineTickError?: string | null;
  pendingRoutineStepIds?: ReadonlySet<string>;
  routineCreateLoading?: boolean;
  routineCreateError?: string | null;
  routineSaveEditLoading?: boolean;
  routineSaveEditError?: string | null;
  skinTypeHint?: string | null;
  onCreateRoutine?: (pick?: QuickSkinPick) => void | Promise<void>;
  onSaveRoutineEdit?: (body: BedaRoutineManualEditBody) => Promise<boolean>;
  onToggleCareStep?: (step: CareStep) => void;
  onFinishCareSteps?: () => void;
  /** Dev/screenshots: open the routine sheet on first paint. */
  routineSheetInitiallyOpen?: boolean;
  /** Dev/screenshots: start in step-edit mode. */
  routineSheetInitiallyEdit?: boolean;
  /** Dev/screenshots: open the skin journal sheet on first paint. */
  journalSheetInitiallyOpen?: boolean;
  journalDevPreview?: BedaJournalDevPreview;
  /** Dev/screenshots: open the in-room cosmetic cabinet sheet on first paint. */
  cabinetSheetInitiallyOpen?: boolean;
  cabinetDevPreview?: BedaCabinetDevPreview;
  /** Dev/screenshots: open the in-room skin progress sheet on first paint. */
  progressSheetInitiallyOpen?: boolean;
  progressDevPreview?: BedaProgressDevPreview;
  bubbleKind: GameBubbleKind;
  chestOpen: boolean;
  /** Unclaimed session chest. Keeps the dot and the wiggle after the modal is dismissed. */
  chestReady?: boolean;
  /** Remounts the ceremony when the next session chest opens. */
  chestSession?: string;
  /** Numeric xu the header pill counts up from. */
  coinsValue?: number | null;
  friendCount: number;
  selectedFriendId: string;
  toast: GameToast;
  wavingId: string | null;
  look: GameLook;
  wornIds: string[];
  hearts: number;
  streakKept: boolean;
  giftTaken: boolean;
  player: BeDaView;
  burst: number;
  homeHref: string;
  onTab: (tab: GameTab) => void;
  onToggleSound: () => void;
  onSelectFriend: (id: string) => void;
  onFriendAction: (kind: "wave" | "heart" | "outfit" | "cheer" | "poke") => void;
  onClaim: () => void | Promise<QuestChestGrant | void>;
  onChestClose?: () => void;
  onReopenChest?: () => void;
  /** `gear` holds the server slots tried on in the closet. */
  onLook: (look: GameLook, gear?: GearPatch) => boolean;
  /** is_admin from GET /me. Reveals closet rows whose grant is "admin". */
  closetAdmin?: boolean;
  /** Same is_admin flag. Shows «X/28» on the hall pill and picker. */
  showHallHeadcount?: boolean;
  /** Item keys from GET /me/mascot owned_items. Tree clips wear only when listed. */
  ownedClipIds?: readonly string[];
  /** Same is_admin flag. Shows «Cho chọn lại Bé Da» on the room, including the Android WebView. */
  introResetAdmin?: boolean;
  /** Hide the home/lobby/spa Bé Da figure until mascot gender is known. */
  playerFigureHidden?: boolean;
  /** After a successful reset, open the Nữ/Nam picker. */
  onIntroReset?: () => void;
  /** The look last saved from the closet. Null until that save succeeds. */
  wornLook?: GameLook | null;
  /** Lobby wave. Shown on the mission sheet only, and not part of the routine. */
  wavedToday?: boolean;
  actors?: readonly LobbyActor[];
  you?: {
    x: number;
    y: number;
    facing: "left" | "right";
    pose: GamePose | null;
    nickname: string;
  };
  hall?: number;
  hallCount?: number;
  hallCap?: number;
  hallFull?: boolean;
  nextHall?: number | null;
  lobbyLive?: boolean;
  lobbySampleHall?: boolean;
  /** False while waiting for live lobby hello before showing Bé Da at the plaza. */
  lobbySpawnSettled?: boolean;
  nicknameError?: boolean;
  onWalk?: (x: number, y: number) => void;
  onNickname?: (value: string) => boolean;
  onSwitchHall?: (lobby: number) => void;
  onSwitchLeastFull?: () => void;
  hallCounts?: readonly LobbyCount[];
  hallPickerOpen?: boolean;
  hallSwitching?: boolean;
  hallSwitchBlocked?: boolean;
  hallNotice?: HallNotice | null;
  onOpenHallPicker?: () => void;
  onCloseHallPicker?: () => void;
  onDismissHallNotice?: () => void;
  spa?: SpaRoomState | null;
  youPose?: GamePose | null;
  onCreateRoom?: () => void;
  onJoinRoom?: (code: string) => void;
  myRooms?: readonly string[];
  onLeaveSpa?: () => void;
  onSpaLobby?: () => void;
  onSpaWalk?: (x: number, y: number, pace?: "walk" | "idle") => void;
  onSpaBoard?: () => Promise<readonly { nickname: string; careStreak: number }[]>;
  creatingRoom?: boolean;
  createProblem?: SpaNotice;
  activeRoom?: RoomClock | null;
  /** Room invites in the Shared Lobby. */
  lobbyInvites?: LobbyInvitePanel | null;
  /** AI companions' speech bubbles in the Shared Lobby. */
  lobbyBubbles?: SpeechBubbles;
  /** Opens the invite card on first paint. Used by tests and screenshots. */
  spaInviteOpen?: boolean;
  together?: RoomTogether | null;
  tree?: RoomTreePanel | null;
  roomPanel?: "quest" | "today" | null;
  onSpaRetry?: () => void;
  onSpaQuit?: () => void;
  onPlantSeed?: (treeType: string) => Promise<void>;
  /** Pieces bought with xu. Shown in the closet. */
  shopCloset?: readonly ShopClosetItem[];
  wardrobeClosetLoading?: boolean;
  onOpenShop?: () => void;
  /** Xu shop popup. A sibling of the scene, above the nav. */
  shopSlot?: ReactNode;
  /** A short reviewed line. Empty keeps the usual care sentence. */
  loiText?: string | null;
  /** Skip the canvas. Screenshots use this after a forced Pixi timeout. */
  plainRoom?: boolean;
  /** Stay on the opening line. Screenshots of the draw wait. */
  holdFrame?: boolean;
  /** Quiz, lost item, wash timer, friendship book, and today's visitor. */
  ai?: AiActivities | null;
  lobbyFriendActions?: (actor: LobbyActor) => ReactNode;
  /** «Solo cờ caro» from a lobby or room card. */
  onCaroChallenge?: (target: CaroTarget) => void;
  /** You hold today's Boss crown. */
  youCaroCrown?: boolean;
  youCaroRank?: CaroWeeklyRank | null;
  youCaroStreak?: number | null;
  /** Weekly caro board and daily quest on the lobby's action bar. */
  caroHud?: ReactNode;
}) {
  const t = useTranslations("mascot");
  const sessionNote = (section: "morning" | "evening") => {
    const gate = sessionGate(section);
    if (gate.phase === "open") return { phase: gate.phase, closed: false, note: "" };
    return {
      phase: gate.phase,
      closed: true,
      note: gate.phase === "early" ? t("game.sessionEarly") : t("game.sessionLate"),
    };
  };
  const rootRef = useRef<HTMLDivElement>(null);
  const [routineSheetOpen, setRoutineSheetOpen] = useState(routineSheetInitiallyOpen);
  const [journalSheetOpen, setJournalSheetOpen] = useState(journalSheetInitiallyOpen);
  const [cabinetSheetOpen, setCabinetSheetOpen] = useState(cabinetSheetInitiallyOpen);
  const [progressSheetOpen, setProgressSheetOpen] = useState(progressSheetInitiallyOpen);
  const [coinGoal, setCoinGoal] = useState<number | null>(null);
  const [coinGold, setCoinGold] = useState(false);
  const ticking = useCoinTicker(coinsValue, coinGoal);
  const coinText = ticking == null ? coinsLabel : formatGameCoins(ticking, locale);
  // A later balance change (a companion's gift) must not stay hidden behind the chest's number.
  useEffect(() => {
    if (coinsValue != null) setCoinGoal((goal) => (goal == null ? goal : coinsValue));
  }, [coinsValue]);
  const questDot = chestReady || chestOpen;
  const [activity, setActivity] = useState<{ tab?: ActivityTab } | null>(null);
  const [lostCard, setLostCard] = useState(false);
  const [lostFocus, setLostFocus] = useState(0);
  const [missionSheet, setMissionSheet] = useState(false);
  const sheetReturn = useRef<GameTab>("care");
  const spaOpen = spa != null;
  const showLobby = tab === "lobby" && !chestOpen && !spaOpen;
  const wardrobeOpen = tab === "wardrobe" && !chestOpen && !spaOpen;
  useEffect(() => {
    if (showLobby) return;
    setLostCard(false);
    setLostFocus(0);
  }, [showLobby]);
  const lostItem = ai?.summary?.lostItem ?? null;
  const visitor = ai?.summary?.roomVisitor ?? null;
  const closeActivity = useCallback(() => setActivity(null), []);
  const findLostItem = () => {
    setActivity(null);
    if (!showLobby) onTab("lobby");
    setLostFocus((n) => n + 1);
    setLostCard(true);
  };
  const inRoomSheetOpen =
    missionSheet ||
    routineSheetOpen ||
    journalSheetOpen ||
    cabinetSheetOpen ||
    progressSheetOpen;
  const equipped = equippedGameLook(look, { admin: closetAdmin, ownedIds: new Set(ownedClipIds) });
  // The friends room and the lobby keep the cosy figure; only the private room is staged.
  const cosy = gameRoomView(player);
  const [draft, setDraft] = useState(equipped);
  const [gear, setGear] = useState<GearPatch>({});
  const [tryFlash, setTryFlash] = useState(0);
  const [seedBag, setSeedBag] = useState(false);
  const shownLook = wardrobeOpen ? draft : equipped;
  const wardrobeOpenRef = useRef(wardrobeOpen);
  const closingWardrobe = useRef(false);
  wardrobeOpenRef.current = wardrobeOpen;
  const dismissWardrobe = () => {
    if (closingWardrobe.current) return true;
    const dirty = gearChanged(player.loadout, gear);
    if (tabAfterWardrobeClose(draft, equipped, (look) => onLook(look, gear), dirty) === "wardrobe") return false;
    closingWardrobe.current = true;
    setRoutineSheetOpen(false);
    setJournalSheetOpen(false);
    setCabinetSheetOpen(false);
    setProgressSheetOpen(false);
    setMissionSheet(false);
    onTab("care");
    const marked = (history.state as { bedaWardrobe?: boolean } | null)?.bedaWardrobe === true;
    if (marked) history.back();
    return true;
  };
  const dismissRef = useRef(dismissWardrobe);
  dismissRef.current = dismissWardrobe;

  const openMissions = () => {
    sheetReturn.current = tab === "quests" ? sheetReturn.current : tab;
    setRoutineSheetOpen(false);
    setJournalSheetOpen(false);
    setCabinetSheetOpen(false);
    setProgressSheetOpen(false);
    onTab("quests");
    setMissionSheet(true);
  };

  useEffect(() => {
    setDraft(equippedGameLook(look, { admin: closetAdmin, ownedIds: new Set(ownedClipIds) }));
  }, [look, wardrobeOpen, closetAdmin, ownedClipIds]);

  useEffect(() => {
    setGear({});
  }, [wardrobeOpen]);

  useEffect(() => {
    if (!wardrobeOpen) return;
    closingWardrobe.current = false;
    const prior = history.state as { bedaWardrobe?: boolean } | null;
    if (!prior?.bedaWardrobe) history.pushState({ bedaWardrobe: true }, "");
    const onPop = () => {
      if (!wardrobeOpenRef.current || closingWardrobe.current) return;
      if (!dismissRef.current()) history.pushState({ bedaWardrobe: true }, "");
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      dismissRef.current();
    };
    window.addEventListener("popstate", onPop);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("popstate", onPop);
      window.removeEventListener("keydown", onKey);
    };
  }, [wardrobeOpen]);

  useEffect(() => {
    if (!wardrobeOpen) return;
    // Preloaded so a tile is not waiting on a tap.
    for (const item of grantedWardrobeItems()) {
      const img = new Image();
      img.decoding = "async";
      img.src = mascotAssetUrl(wardrobeThumbSrc(item, player.gender));
    }
  }, [wardrobeOpen, player.gender]);

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const nav = root.querySelector<HTMLElement>(".beda-nav");
    if (!nav) return;
    const apply = () => {
      const rootBox = root.getBoundingClientRect();
      const navBox = nav.getBoundingClientRect();
      // Include the gap under the bar (safe-area and the spa nav's bottom offset).
      // offsetHeight alone lets the room tabs slide under the nav on iPad.
      const reserve = Math.ceil(rootBox.bottom - navBox.top);
      if (reserve > 0) root.style.setProperty("--beda-nav-reserve", `${reserve}px`);
    };
    apply();
    const observer = new ResizeObserver(apply);
    observer.observe(nav);
    window.addEventListener("resize", apply);
    const viewport = window.visualViewport;
    viewport?.addEventListener("resize", apply);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", apply);
      viewport?.removeEventListener("resize", apply);
    };
  }, [tab, chestOpen, spaOpen]);
  const lobbyPeople =
    actors ?? lobbyActors({ live: false, people: [], selfId: null, hidden: new Set(), poses: {} });
  const youSpot = you ?? {
    x: LOBBY_PLAYER_SPOT.x,
    y: LOBBY_PLAYER_SPOT.y,
    facing: "right" as const,
    pose: null,
    nickname: defaultLobbyNickname(() => 0.48211),
  };
  const shownHallCount = hallCount ?? lobbyPeople.length + 1;
  // How many people are online is for admins only. Everyone else sees where the door goes.
  const doorLabel = showHallHeadcount ? t("game.doorCount", { count: friendCount }) : t("game.lobby");
  const [awake, setAwake] = useState(false);
  useEffect(() => {
    if (awake) return;
    const wake = () => setAwake(true);
    window.addEventListener("pointerdown", wake, true);
    window.addEventListener("keydown", wake, true);
    return () => {
      window.removeEventListener("pointerdown", wake, true);
      window.removeEventListener("keydown", wake, true);
    };
  }, [awake]);
  const roomHud = !spaOpen && !showLobby && !chestOpen && !wardrobeOpen;
  const summary = routineSummary(careSteps ?? []);
  const openSteps = summary.morning.total + summary.evening.total - summary.morning.done - summary.evening.done;
  const activeNav: GameTab | null = spaOpen ? null : chestOpen ? "quests" : tab;

  return (
    <div
      ref={rootRef}
      className={spaOpen ? "beda-game is-spa" : "beda-game"}
      data-testid="beda-game"
      data-tab={activeNav ?? "spa"}
      data-sky={sky}
    >
      <h1 className="sr-only">{t("name")}</h1>
      {seedBag ? (
        <SeedBagLoader
          locale={locale}
          onClose={() => setSeedBag(false)}
          onPlant={async (typeKey) => {
            if (!onPlantSeed) return;
            await onPlantSeed(typeKey);
          }}
        />
      ) : null}
      {spa ? (
        <BeDaSpaRoom
          locale={locale}
          player={cosy}
          hideYouFigure={playerFigureHidden}
          look={equipped}
          soundOn={soundOn}
          selectedId={selectedFriendId}
          youPose={youPose}
          room={spa}
          onSelect={onSelectFriend}
          onAction={onFriendAction}
          onChallenge={onCaroChallenge}
          onLeave={onLeaveSpa ?? (() => undefined)}
          onLobby={onSpaLobby ?? (() => undefined)}
          onToggleSound={onToggleSound}
          onWalk={onSpaWalk}
          onLoadBoard={onSpaBoard}
          inviteInitiallyOpen={spaInviteOpen}
          onGoToRoom={onJoinRoom}
          onCreateRoom={onCreateRoom}
          creatingRoom={creatingRoom}
          together={together}
          tree={tree}
          panel={roomPanel}
          onRetry={onSpaRetry}
          onQuit={onSpaQuit}
          onOpenSeedBag={() => setSeedBag(true)}
        />
      ) : showLobby ? (
        <BeDaLobby
          sky={sky}
          player={cosy}
          hideYouFigure={
            playerFigureHidden || (!lobbySampleHall && !lobbySpawnSettled)
          }
          loaderGender={playerFigureHidden ? null : player.gender}
          locale={locale}
          look={equipped}
          dragLabel={t("game.drag")}
          selectedId={selectedFriendId}
          actors={lobbyPeople}
          you={youSpot}
          live={lobbyLive}
          sampleHall={lobbySampleHall}
          spawnSettled={lobbySpawnSettled}
          hall={hall}
          hallFull={hallFull}
          nextHall={nextHall}
          nicknameError={nicknameError}
          onSelect={onSelectFriend}
          onAction={onFriendAction}
          onWalk={onWalk}
          onNickname={onNickname}
          onSwitchHall={onSwitchHall}
          onCreateRoom={onCreateRoom}
          onJoinRoom={onJoinRoom}
          myRooms={myRooms}
          creatingRoom={creatingRoom}
          createProblem={createProblem}
          activeRoom={activeRoom}
          invites={lobbyInvites}
          bubbles={lobbyBubbles}
          lost={
            lostItem && !lostItem.claimed
              ? { item: lostItem, focus: lostFocus, onOpen: () => setLostCard(true) }
              : null
          }
          friendActions={lobbyFriendActions}
          onChallenge={onCaroChallenge}
          youCrown={youCaroCrown}
          youCaroRank={youCaroRank}
          youCaroStreak={youCaroStreak}
          caroHud={caroHud}
        >
          {ai && !selectedFriendId && !lostCard ? (
            <BeDaActivitiesPill summary={ai.summary} onOpen={() => setActivity({})} className="is-lobby" />
          ) : null}
          {ai && lostCard && lostItem && !selectedFriendId ? (
            <BeDaLostCard
              key={`${lostItem.day}:${lostItem.itemId}`}
              locale={locale}
              item={lostItem}
              owner={lostItem.ownerPersona ? ai.summary?.companions[lostItem.ownerPersona] : undefined}
              busy={ai.busy === "lost"}
              failed={ai.problem?.action === "lost"}
              onClaim={ai.claimLost}
              onClose={() => setLostCard(false)}
            />
          ) : null}
        </BeDaLobby>
      ) : (
        <Room
          sky={sky}
          player={privateRoomView(wardrobeOpen ? { ...player, loadout: applyGear(player.loadout, gear) } : player)}
          hidePlayerFigure={playerFigureHidden}
          locale={locale}
          look={shownLook}
          tryFlash={tryFlash}
          bubbleKind={bubbleKind}
          quests={quests}
          summary={summary}
          giftTaken={giftTaken}
          chestReady={chestReady}
          onReopenChest={onReopenChest}
          awake={awake}
          hideCards={chestOpen || tab === "wardrobe"}
          showHero={!chestOpen}
          plainRoom={plainRoom}
          holdFrame={holdFrame}
          aiPill={
            ai && !chestOpen && !wardrobeOpen ? (
              <BeDaActivitiesPill summary={ai.summary} onOpen={() => setActivity({})} className="is-room" />
            ) : null
          }
          visitor={
            ai && visitor && !chestOpen && !wardrobeOpen ? (
              <BeDaRoomVisitor
                locale={locale}
                visitor={visitor}
                busy={ai.busy === "greet"}
                onGreet={() => void ai.greet()}
              />
            ) : null
          }
          onOpenWardrobe={() => onTab("wardrobe")}
          loiText={loiText}
          onOpenMissions={openMissions}
          onOpenRoutine={() => {
            setMissionSheet(false);
            setJournalSheetOpen(false);
            setCabinetSheetOpen(false);
            setProgressSheetOpen(false);
            onTab("care");
            setRoutineSheetOpen(true);
          }}
          onOpenJournal={() => {
            setMissionSheet(false);
            setRoutineSheetOpen(false);
            setCabinetSheetOpen(false);
            setProgressSheetOpen(false);
            onTab("care");
            setJournalSheetOpen(true);
          }}
          onOpenCabinet={() => {
            setMissionSheet(false);
            setRoutineSheetOpen(false);
            setJournalSheetOpen(false);
            setProgressSheetOpen(false);
            onTab("care");
            setCabinetSheetOpen(true);
          }}
          onOpenProgress={() => {
            setMissionSheet(false);
            setRoutineSheetOpen(false);
            setJournalSheetOpen(false);
            setCabinetSheetOpen(false);
            onTab("care");
            setProgressSheetOpen(true);
          }}
        />
      )}

      {chestOpen ? (
        <BeDaQuestChest
          key={chestSession || "chest"}
          locale={locale}
          hearts={hearts}
          onClaim={onClaim}
          onClose={onChestClose}
          onBalance={(balance) => {
            setCoinGold(true);
            setCoinGoal(balance);
          }}
        />
      ) : null}

      {wardrobeOpen ? (
        <>
          <button
            type="button"
            className="beda-wardrobe-backdrop"
            data-testid="beda-wardrobe-backdrop"
            aria-label={t("game.careClose")}
            onClick={dismissWardrobe}
          />
          <BeDaWardrobe
            locale={locale}
            gender={player.gender}
            loadout={player.loadout}
            wornIds={wornIds}
            closetAdmin={closetAdmin}
            wornLook={wornLook}
            equipped={equipped}
            shopCloset={shopCloset}
            closetLoading={wardrobeClosetLoading}
            onOpenShop={onOpenShop}
            preview={draft}
            patch={gear}
            onTry={(next, nextGear) => {
              setDraft(next);
              setGear(nextGear);
              setTryFlash((n) => n + 1);
            }}
            onWear={() => {
              if (!onLook(draft, gear)) setDraft(equipped);
              setGear({});
            }}
            onClose={dismissWardrobe}
            onPlantSeed={onPlantSeed}
          />
        </>
      ) : null}

      {ai && activity && !spaOpen && !chestOpen ? (
        <BeDaActivitiesSheet
          locale={locale}
          ai={ai}
          initialTab={activity.tab}
          onClose={closeActivity}
          onFindItem={findLostItem}
        />
      ) : null}

      {toast ? <Toast toast={toast} onOpenRoom={onJoinRoom} /> : null}
      {burst > 0 ? (
        <span key={burst} className="beda-burst" aria-hidden>
          {BURST.map((bit) => (
            <i
              key={bit.dx}
              style={{ background: bit.color, ["--dx" as string]: bit.dx, ["--dy" as string]: bit.dy }}
            />
          ))}
        </span>
      ) : null}

      {spa ? null : (
      <div className={showLobby ? "beda-hud is-lobby" : "beda-hud"}>
        <DaDiaryExit href={homeHref} />
        {showLobby ? (
          <BeDaHallChip
            hall={hall}
            count={shownHallCount}
            cap={hallCap}
            label={hallChipLabel(hallCounts, hall, locale)}
            switching={hallSwitching}
            expanded={hallPickerOpen}
            showCount={showHallHeadcount}
            onOpen={onOpenHallPicker}
          />
        ) : (
          <>
            {onOpenShop ? (
              <button
                type="button"
                className={coinGold ? "beda-chip is-gold" : "beda-chip"}
                data-testid="beda-coins"
                data-gold={coinGold ? "1" : "0"}
                aria-label={t("game.shop.openChip", { count: coinText })}
                onClick={onOpenShop}
              >
                <span className="beda-chip-icon coin">
                  <GameIcon name="coin" className="beda-ico-sm" />
                </span>
                {coinText} <small>{t("game.coinsUnit")}</small>
              </button>
            ) : (
              <div className={coinGold ? "beda-chip is-gold" : "beda-chip"} data-testid="beda-coins" data-gold={coinGold ? "1" : "0"}>
                <span className="beda-chip-icon coin">
                  <GameIcon name="coin" className="beda-ico-sm" />
                </span>
                {coinText} <small>{t("game.coinsUnit")}</small>
              </div>
            )}
            <div className="beda-chip" data-testid="beda-streak">
              <span className="beda-chip-icon flame">
                <GameIcon name="flame" className="beda-ico-sm" />
              </span>
              {streakLabel} <small>{t("game.streakUnit")}</small>
            </div>
          </>
        )}
        {roomHud ? (
          <div className="beda-hud-room">
            <button type="button" className="beda-door" data-testid="beda-playing-pill" onClick={() => onTab("lobby")}>
              <GameIcon name="door" />
              <strong>{doorLabel}</strong>
            </button>
            {introResetAdmin && !inRoomSheetOpen ? <BeDaIntroReset onDone={onIntroReset} /> : null}
          </div>
        ) : null}
        <button
          type="button"
          className="beda-mute"
          data-testid="beda-mute"
          aria-pressed={soundOn}
          aria-label={soundOn ? t("game.soundOn") : t("game.soundOff")}
          onClick={onToggleSound}
        >
          <GameIcon name={soundOn ? "soundOn" : "soundOff"} className="beda-ico-sm" />
        </button>
      </div>
      )}

      {showLobby ? (
        <BeDaHallPicker
          open={hallPickerOpen}
          hall={hall}
          counts={
            hallCounts.length > 0
              ? hallCounts
              : [{ lobby: hall, count: shownHallCount, cap: hallCap }]
          }
          switching={hallSwitching}
          switchBlocked={hallSwitchBlocked}
          notice={hallNotice}
          showCount={showHallHeadcount}
          onClose={onCloseHallPicker}
          onPickHall={onSwitchHall}
          onLeastFull={onSwitchLeastFull}
          onDismissNotice={onDismissHallNotice}
        />
      ) : null}

      {journalSheetOpen && !spaOpen && !chestOpen ? (
        <BeDaJournalSheet
          open
          locale={locale}
          devPreview={journalDevPreview}
          onClose={() => setJournalSheetOpen(false)}
        />
      ) : null}

      {cabinetSheetOpen && !spaOpen && !chestOpen ? (
        <BeDaCabinetSheet
          open
          devPreview={cabinetDevPreview}
          onClose={() => setCabinetSheetOpen(false)}
        />
      ) : null}

      {progressSheetOpen && !spaOpen && !chestOpen ? (
        <BeDaProgressSheet
          open
          locale={locale}
          devPreview={progressDevPreview}
          onClose={() => setProgressSheetOpen(false)}
          onOpenJournal={() => {
            setProgressSheetOpen(false);
            setRoutineSheetOpen(false);
            setCabinetSheetOpen(false);
            setJournalSheetOpen(true);
          }}
        />
      ) : null}

      {routineSheetOpen && !spaOpen && !chestOpen ? (
        <BeDaRoutineSheet
          open
          locale={locale}
          routine={routineData ?? null}
          routineLoading={routineLoading}
          routineLoadError={routineLoadError}
          profile={skinProfile}
          profileLoading={profileLoading}
          profileLoadError={profileLoadError}
          tickError={routineTickError}
          pendingStepIds={pendingRoutineStepIds}
          createLoading={routineCreateLoading}
          createError={routineCreateError}
          saveEditLoading={routineSaveEditLoading}
          saveEditError={routineSaveEditError}
          skinTypeHint={skinTypeHint}
          initiallyEdit={routineSheetInitiallyEdit}
          onClose={() => setRoutineSheetOpen(false)}
          onToggleStep={(step) => onToggleCareStep?.(step)}
          onFinishSession={() => onFinishCareSteps?.()}
          onCreate={(pick) => onCreateRoutine?.(pick)}
          onRetryLoad={onRetryRoutineLoads}
          onSaveEdit={(body) => onSaveRoutineEdit?.(body) ?? Promise.resolve(false)}
        />
      ) : null}

      {missionSheet && !spaOpen && !chestOpen ? (
        <div className="beda-care-sheet beda-mission-overlay" role="dialog" aria-modal="true" aria-label={t("game.questTitle")} data-testid="beda-mission-sheet">
          <button
            type="button"
            className="beda-care-back"
            aria-label={t("game.careClose")}
            onClick={() => {
              setMissionSheet(false);
              onTab(sheetReturn.current === "quests" ? "care" : sheetReturn.current);
            }}
          />
          <div className="beda-card beda-care-card beda-mission-card" data-mission-view={routineLoading ? "loading" : "ready"}>
            <div className="beda-care-head beda-sheet-head">
              <h2>{t("game.questTitle")}</h2>
              <button
                type="button"
                className="beda-sheet-x"
                data-testid="beda-mission-close"
                aria-label={t("game.careClose")}
                onClick={() => {
                  setMissionSheet(false);
                  onTab(sheetReturn.current === "quests" ? "care" : sheetReturn.current);
                }}
              >
                <svg viewBox="0 0 32 32" className="beda-ico-sm" aria-hidden>
                  <path d="M9 9l14 14M23 9 9 23" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
                </svg>
              </button>
            </div>
            <div className="beda-mission-body">
            {routineLoading ? (
              <BedaMissionSkeleton />
            ) : null}
            {!routineLoading
              ? (["morning", "evening"] as const).map((section) => {
              const rows = (careSteps ?? []).filter((step) => step.section === section);
              const gate = sessionNote(section);
              return (
                <section
                  key={section}
                  className={gate.closed ? "beda-session is-closed" : "beda-session"}
                  data-testid={`beda-mission-session-${section}`}
                  data-phase={gate.phase}
                >
                  <h3>
                    {t(section === "morning" ? "game.careMorning" : "game.careEvening")}
                    {gate.note ? <span className="beda-session-note">{gate.note}</span> : null}
                  </h3>
                  {rows.length === 0 ? <p className="beda-step-empty">{t("game.stepsEmpty")}</p> : null}
                  {rows.map((step) => {
                    const link = routineAffiliateLink(step);
                    return (
                      <div key={`${step.section}-${step.id}`}>
                        <button
                          type="button"
                          className={step.completed ? "beda-quest-row beda-step is-done" : "beda-quest-row beda-step"}
                          data-testid="beda-mission-step"
                          data-section={section}
                          data-done={step.completed ? "true" : "false"}
                          disabled={gate.closed}
                          onClick={() => {
                            if (gate.closed) return;
                            onToggleCareStep?.(step);
                          }}
                        >
                          <span className="beda-check">{step.completed ? <GameIcon name="check" className="beda-ico-sm" /> : null}</span>
                          {step.title}
                        </button>
                        {link ? (
                          <a
                            className="beda-quest-link"
                            href={link}
                            target="_blank"
                            rel="sponsored noopener"
                            data-testid="beda-mission-aff"
                          >
                            {step.product_name?.trim() || t("game.productLink")}
                          </a>
                        ) : null}
                      </div>
                    );
                  })}
                </section>
              );
            })
              : null}
            {!routineLoading ? (
            <section>
              <h3>{t("game.extra")}</h3>
              <button
                type="button"
                className={wavedToday ? "beda-quest-row beda-step is-done" : "beda-quest-row beda-step"}
                data-testid="beda-mission-wave"
                data-done={wavedToday ? "true" : "false"}
                onClick={() => {
                  setMissionSheet(false);
                  onTab("lobby");
                }}
              >
                <span className="beda-check">{wavedToday ? <GameIcon name="check" className="beda-ico-sm" /> : null}</span>
                {t("game.tasks.wave")}
              </button>
            </section>
            ) : null}
            </div>
          </div>
        </div>
      ) : null}

      <nav className="beda-nav" aria-label={t("name")}>
        {NAV.map((item) => {
          const on = activeNav === item.id;
          return (
            <button
              key={item.id}
              type="button"
              className={on ? "beda-nav-btn is-on" : "beda-nav-btn"}
              aria-current={on ? "page" : undefined}
              data-testid={`beda-nav-${item.id}`}
              onClick={() => {
                if (wardrobeOpen && item.id !== "wardrobe" && !dismissWardrobe()) return;
                if (item.id === "care" && !spaOpen) {
                  setMissionSheet(false);
                  onTab("care");
                  setRoutineSheetOpen(true);
                  setJournalSheetOpen(false);
                  setCabinetSheetOpen(false);
                  return;
                }
                if (item.id === "quests" && !spaOpen) {
                  sheetReturn.current = tab === "quests" ? sheetReturn.current : tab;
                  setRoutineSheetOpen(false);
                  setJournalSheetOpen(false);
                  setCabinetSheetOpen(false);
                  onTab("quests");
                  setMissionSheet(true);
                  return;
                }
                setRoutineSheetOpen(false);
                setJournalSheetOpen(false);
                setCabinetSheetOpen(false);
                setMissionSheet(false);
                onTab(item.id);
              }}
            >
              <span className={burst > 0 && on ? "beda-nav-orb beda-pop" : "beda-nav-orb"}>
                <DockIcon name={item.icon} />
              </span>
              {item.id === "quests" && questDot ? <span className="beda-nav-dot" data-testid="beda-quest-dot" /> : null}
              {item.id === "quests" && !questDot && openSteps > 0 ? <span className="beda-badge">{openSteps}</span> : null}
              <span className="beda-nav-label">{t(`game.${item.label}`)}</span>
            </button>
          );
        })}
      </nav>
      {shopSlot}
    </div>
  );
}

function Room({
  sky,
  player,
  locale,
  look,
  tryFlash = 0,
  bubbleKind,
  quests,
  summary,
  giftTaken,
  chestReady = false,
  onReopenChest,
  hideCards,
  showHero,
  onOpenWardrobe,
  onOpenMissions,
  onOpenRoutine,
  onOpenJournal,
  onOpenCabinet,
  onOpenProgress,
  loiText = null,
  plainRoom = false,
  holdFrame = false,
  hidePlayerFigure = false,
  awake = false,
  aiPill = null,
  visitor = null,
}: {
  sky: SkyPeriod;
  player: BeDaView;
  locale: string;
  look: GameLook;
  tryFlash?: number;
  bubbleKind: GameBubbleKind;
  quests: GameQuest[];
  summary: ReturnType<typeof routineSummary>;
  giftTaken: boolean;
  chestReady?: boolean;
  onReopenChest?: () => void;
  hideCards: boolean;
  showHero: boolean;
  onOpenWardrobe: () => void;
  onOpenMissions: () => void;
  onOpenRoutine: () => void;
  onOpenJournal: () => void;
  onOpenCabinet: () => void;
  onOpenProgress: () => void;
  loiText?: string | null;
  plainRoom?: boolean;
  holdFrame?: boolean;
  hidePlayerFigure?: boolean;
  /** Any tap or key in the room. A neglected Bé Da waits for it before she strolls. */
  awake?: boolean;
  aiPill?: ReactNode;
  visitor?: ReactNode;
}) {
  const t = useTranslations("mascot");
  // `glow_progress` arrives at any fill. A mostly empty bar under her feet reads as a stuck
  // loader, so both the line and the bar wait for the server's `near_level_up`.
  const nearly = player.nearLevelUp;
  const progress = nearly ? player.glowProgress : null;
  const pct = progress == null ? 0 : Math.round(progress * 100);
  // The closet preview (`hideCards`) stays the everyday figure so outfits read.
  const stage = hideCards ? null : roomStage(player);
  const waiting = !awake && stage != null && stage !== "normal" && stage !== "hug_return";
  const { frameRef, heroRef } = useRoomWalk(
    showHero,
    hideCards || !showHero,
    waiting,
    roomStageReach(stage),
  );
  const stageLine =
    stage == null ? null : mascotBubbleLine(player, (key) => t(`lines.${key}`));
  const [floorHint, setFloorHint] = useState(false);
  useEffect(() => {
    if (hideCards || !showHero) return;
    try {
      if (!roomHintFresh((key) => localStorage.getItem(key))) return;
      rememberRoomHint((key, value) => localStorage.setItem(key, value));
      setFloorHint(true);
    } catch {
      /* private mode can refuse storage; the walk still works */
    }
  }, [hideCards, showHero]);
  useEffect(() => {
    const frame = frameRef.current;
    if (!frame || !floorHint) return;
    const hide = () => setFloorHint(false);
    frame.addEventListener("pointerdown", hide);
    window.addEventListener("keydown", hide);
    return () => {
      frame.removeEventListener("pointerdown", hide);
      window.removeEventListener("keydown", hide);
    };
  }, [floorHint, frameRef]);
  const [pixi, setPixi] = useState(!plainRoom);
  const [framed, setFramed] = useState(false);
  const told = useRef(false);
  const drawRetry = useDrawRetry(pixi && !framed);
  function tell(engine: "pixi" | "dom") {
    noteBedaReady(engine, window, document.body, told);
  }
  useEffect(() => {
    if (plainRoom) tell("dom");
  }, [plainRoom]);
  useEffect(() => {
    return () => {
      clearBedaReady(document.body);
    };
  }, []);
  const cosy = gameRoomView(player);
  const roomArt = stage ? roomStageArt(player, gameDress(look), locale) : playerActorArt(cosy, look);
  const snapRef = useRef<ShellSnapshot>({ scene: "room", sky, sprites: [] });
  snapRef.current = {
    scene: "room",
    sky,
    sprites: [],
  };
  const [cabinetOpen, setCabinetOpen] = useState(false);
  const cabinetTimer = useRef<number | null>(null);
  useEffect(() => () => {
    if (cabinetTimer.current != null) window.clearTimeout(cabinetTimer.current);
  }, []);
  function openCabinet() {
    if (cabinetTimer.current != null) return;
    setCabinetOpen(true);
    cabinetTimer.current = window.setTimeout(() => {
      cabinetTimer.current = null;
      onOpenWardrobe();
    }, 300);
  }
  return (
    <div
      ref={frameRef}
      className={pixi ? "beda-scene is-pixi" : "beda-scene"}
      data-testid="beda-room"
      data-walk-mask={ROOM_WALK_MASK}
    >
      <span className="beda-move-dest is-room" data-testid="beda-move-dest" aria-hidden>
        <span className="beda-move-dest__ripple" aria-hidden />
        <span className="beda-move-dest__ring" aria-hidden />
      </span>
      {pixi ? (
        <BeDaPixiStage
          scene="room"
          art={roomArt.join(" ")}
          snapshot={() => snapRef.current}
          labels={frameRef}
          readyTimeoutMs={holdFrame ? 120_000 : undefined}
          startShell={holdFrame ? async () => ({ destroy() {} }) : undefined}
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
        open={pixi && !framed}
        gender={hidePlayerFigure ? null : player.gender}
        retry={drawRetry}
        onRetry={() => {
          setPixi(false);
          setFramed(true);
          tell("dom");
        }}
      />
      <div className="beda-room-wall" />
      <div className="beda-room-stripes" />
      <div className="beda-room-floor" />
      <div className="beda-room-planks" />
      <div className="beda-baseboard" />
      <div className="beda-window" aria-hidden>
        <div className={`beda-sky beda-sky-${sky}`} />
        <i className="beda-sun" />
        <i className="beda-cloud" />
        <i className="beda-mullion-v" />
        <i className="beda-mullion-h" />
      </div>
      <div className="beda-window-bar" aria-hidden />
      <button
        type="button"
        className="beda-progress-frame beda-hot"
        data-testid="beda-progress-frame"
        aria-label={t("game.progressFrameAria")}
        onClick={onOpenProgress}
      >
        <img
          src={mascotAssetUrl("/mascot/props/khung_anh_truoc_sau_v2.svg")}
          alt=""
          decoding="async"
        />
        <HotTip>{t("game.tip.progress")}</HotTip>
      </button>
      <button
        type="button"
        className="beda-shelf beda-hot"
        data-testid="beda-shelf"
        aria-label={t("game.cabinetShelfAria")}
        onClick={onOpenCabinet}
      >
        <span className="beda-shelf-plank" aria-hidden />
        <i className="beda-bottle" style={{ left: "8%", height: 30, background: "#9fd8d2" }} aria-hidden />
        <i className="beda-bottle" style={{ left: "32%", height: 22, background: "#f8b6c8", animationDelay: "0.4s" }} aria-hidden />
        <i className="beda-bottle" style={{ left: "54%", height: 26, background: "#ffe08a", animationDelay: "0.8s" }} aria-hidden />
        <i className="beda-bottle" style={{ left: "76%", height: 34, background: "#c9b8f2", animationDelay: "1.1s" }} aria-hidden />
        <HotTip>{t("game.tip.shelf")}</HotTip>
      </button>
      <button
        type="button"
        className="beda-mirror-sink beda-hot"
        data-testid="beda-mirror-sink"
        aria-label={t("game.mirrorSinkAria")}
        onClick={onOpenRoutine}
      >
        <span className="beda-mirror" aria-hidden />
        <img className="beda-sink" src={mascotAssetUrl("/mascot/props/sink.svg")} alt="" decoding="async" />
        <HotTip>{t("game.tip.mirror")}</HotTip>
      </button>
      <div className="beda-bed" aria-hidden>
        <i className="beda-bed-leg is-back-left" />
        <i className="beda-bed-leg is-back-right" />
        <i className="beda-bed-leg is-front-left" />
        <i className="beda-bed-leg is-front-right" />
        <div className="beda-bed-head" />
        <div className="beda-bed-mattress" />
        <div className="beda-bed-pillow" />
        <div className="beda-bed-cover" />
      </div>
      {visitor}
      {aiPill}
      <div className="beda-plant" aria-hidden>
        <i className="beda-plant-leaf" style={{ left: 4, top: 8, transform: "rotate(-24deg)" }} />
        <i className="beda-plant-leaf" style={{ left: 18, top: 0, transform: "rotate(16deg)", background: "#8fd4a2" }} />
        <i className="beda-plant-leaf" style={{ left: 28, top: 14, transform: "rotate(36deg)" }} />
        <i className="beda-plant-pot" />
      </div>
      {!hideCards ? (
        <button
          type="button"
          className="beda-journal-prop beda-hot"
          data-testid="beda-journal-prop"
          aria-label={t("game.journalAria")}
          onClick={onOpenJournal}
        >
          <img
            src={mascotAssetUrl("/mascot/props/so_nhat_ky_mo_tren_ban_v2.svg")}
            alt=""
            decoding="async"
          />
          <HotTip>{t("game.tip.journal")}</HotTip>
        </button>
      ) : null}
      {!hideCards ? (
        <button
          type="button"
          className={cabinetOpen ? "beda-cabinet beda-hot is-open" : "beda-cabinet beda-hot"}
          data-testid="beda-cabinet"
          aria-label={t("game.wardrobe")}
          onClick={openCabinet}
        >
          <img
            src={mascotAssetUrl(cabinetOpen ? "/mascot/props/wardrobe_open.svg" : "/mascot/props/wardrobe.svg")}
            alt=""
            decoding="async"
          />
          <HotTip>{t("game.wardrobe")}</HotTip>
        </button>
      ) : null}

      {!hideCards ? (
        <div className="beda-private-bar">
          <section className="beda-card beda-quest" data-testid="beda-quest" aria-label={t("game.questTitle")}>
            <div className="beda-quest-head">
              <h2>
                <GameIcon name="quests" className="beda-ico-sm" />
                <span className="beda-quest-title">{t("game.questTitle")}</span>
              </h2>
              {chestReady && !giftTaken ? (
                <button type="button" className="beda-gift-pill is-ready" data-testid="beda-gift-ready" onClick={onReopenChest}>
                  <GameIcon name="chestClosed" className="beda-gift-ico" />
                  {t("game.gift.label")}
                </button>
              ) : (
                <span className="beda-gift-pill">
                  <GameIcon name={giftTaken ? "chestOpen" : "chestClosed"} className="beda-gift-ico" />
                  {giftTaken ? t("game.giftTaken") : t("game.gift.label")}
                </span>
              )}
            </div>
            {summary.morning.total + summary.evening.total === 0 ? (
              <>
                <p className="beda-quest-empty">{t("game.noSteps")}</p>
                <button
                  type="button"
                  className="beda-quest-create"
                  data-testid="beda-routine-create"
                  onClick={onOpenRoutine}
                >
                  {t("game.createCare")}
                </button>
              </>
            ) : (
              <div className="beda-quest-meters">
                {(["morning", "evening"] as const).map((section) => {
                  const stats = summary[section];
                  if (stats.total === 0) return null;
                  return (
                    <button
                      key={section}
                      type="button"
                      className="beda-quest-row"
                      data-testid="beda-mission-summary"
                      data-section={section}
                      data-done={stats.done}
                      data-total={stats.total}
                      onClick={onOpenMissions}
                    >
                      <span>{t(section === "morning" ? "game.morningCount" : "game.eveningCount", stats)}</span>
                      <span className="beda-quest-meter" aria-hidden>
                        <span style={{ width: `${Math.round((stats.done / stats.total) * 100)}%` }} />
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      ) : null}

      {showHero ? (
      <div
        ref={heroRef}
        className={hideCards ? "beda-hero-wrap" : "beda-hero-wrap is-floor"}
        data-testid="beda-hero"
        data-floor={hideCards ? "off" : "on"}
        data-art={roomArt.join(" ")}
        data-stage={stage ?? undefined}
        data-wardrobe-preview={hideCards ? "on" : "off"}
        style={
          hideCards
            ? undefined
            : ({
                "--rx": String(ROOM_SPAWN.x),
                "--ry": String(ROOM_SPAWN.y),
                "--face-x": "1",
              } as CSSProperties)
        }
      >
        <span className="beda-room-shadow" data-testid="beda-room-shadow" aria-hidden />
        <Bubble kind={bubbleKind} bubbleId={player.loadout.bubble} loiText={loiText} stageLine={stageLine} />
        {hidePlayerFigure ? (
          <span className="beda-figure-slot" data-testid="beda-figure-slot" aria-hidden />
        ) : hideCards ? (
          <BeDaFigure view={cosy} locale={locale} dress={gameDress(look)} crowd marks className="w-full" />
        ) : (
          <RoomStride view={stage ? player : cosy} locale={locale} dress={gameDress(look)} stage={stage} />
        )}
        {tryFlash > 0 ? <span key={tryFlash} className="beda-try-glow" aria-hidden /> : null}
        <div className="beda-rug" aria-hidden />
        <div className="beda-pretty">
          {nearly ? t("glowNear") : t("game.atHome")}
          {progress != null ? (
            <div
              className="beda-pretty-bar"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={pct}
              aria-label={t("glowProgress")}
              data-testid="beda-pretty-bar"
            >
              <div className="beda-pretty-fill" style={{ width: `${pct}%` }} />
            </div>
          ) : null}
        </div>
      </div>
      ) : null}
      {floorHint && !hideCards && showHero ? (
        <p className="beda-floor-hint" data-testid="beda-floor-hint">
          {t("game.floorHint")}
        </p>
      ) : null}
    </div>
  );
}

/** Short name of a tappable prop, shown on hover or keyboard focus. */
function HotTip({ children }: { children: ReactNode }) {
  return (
    <span className="beda-hot-tip" aria-hidden>
      {children}
    </span>
  );
}

function Bubble({
  kind,
  bubbleId,
  loiText,
  stageLine,
}: {
  kind: GameBubbleKind;
  bubbleId?: string;
  loiText?: string | null;
  /** A missed-day or hug_return line. It wins over the care and passing lines. */
  stageLine?: string | null;
}) {
  const t = useTranslations("mascot");
  const lead =
    kind === "wash"
      ? t("game.bubbleWash")
      : kind === "washed"
        ? t("game.bubbleWashed")
        : kind === "wave"
          ? t("game.bubbleScreened")
          : t("game.bubbleDone");
  const nudge = kind === "washed" ? t("game.bubbleSpf") : kind === "wave" ? t("game.bubbleWave") : "";
  const said = stageLine || loiText;
  if (!said && !lead.trim()) return null;
  const colour = bubbleColour(bubbleId);
  return (
    <p className="beda-bubble" data-testid="beda-bubble" data-bubble={colour?.id} data-loi={!stageLine && loiText ? "1" : undefined} style={bubbleFrameStyle(bubbleId)}>
      {said || lead}
      {!said && nudge ? (
        <>
          <br />
          <span className="beda-bubble-nudge">{nudge}</span>
        </>
      ) : null}
    </p>
  );
}

function Toast({
  toast,
  onOpenRoom,
}: {
  toast: Exclude<GameToast, null>;
  onOpenRoom?: (code: string) => void;
}) {
  const t = useTranslations("mascot");
  if (toast.kind === "ai-invited") {
    return (
      <div className="beda-toast is-gift is-invited" role="status" data-testid="beda-toast">
        <span>{t("game.ai.invite.done", { name: toast.name })}</span>
        <button type="button" data-testid="beda-toast-open-room" onClick={() => onOpenRoom?.(toast.code)}>
          {t("game.ai.invite.open")}
        </button>
      </div>
    );
  }
  if (toast.kind === "worn") {
    return (
      <div className="beda-toast is-wear" role="status" data-testid="beda-toast">
        {toast.name ? t("game.toast.worn", { name: t(`game.look.${toast.name}`) }) : t("game.toast.wornNew")}
      </div>
    );
  }
  if (toast.kind === "wear-failed") {
    return (
      <div className="beda-toast is-error" role="status" data-testid="beda-toast">
        {t("game.toast.wearFailed")}
      </div>
    );
  }
  if (toast.kind === "ai-friend") {
    return (
      <div className="beda-toast is-gift is-friend" role="status" data-testid="beda-toast">
        <i aria-hidden>{toast.leveledUp ? "🎉" : "💞"}</i>
        <span>
          {toast.leveledUp
            ? t("game.ai.levelUp", { name: toast.name, level: toast.level })
            : t("game.ai.xp", { points: toast.points, name: toast.name })}
        </span>
        {toast.coins > 0 ? <b className="beda-toast-xu">{t("game.giftXu", { coins: toast.coins })}</b> : null}
      </div>
    );
  }
  if (toast.kind === "gift") {
    return (
      <div className="beda-toast is-gift" role="status" data-testid="beda-toast">
        <i>
          <GameIcon name="coin" className="beda-ico-sm" />
        </i>
        <span>{toast.message || t("game.giftLine", { name: toast.name })}</span>
        <b className="beda-toast-xu">{t("game.giftXu", { coins: toast.coins })}</b>
      </div>
    );
  }
  if (toast.kind === "nudge") {
    const voice = pickNudgeVoice(toast);
    const line =
      voice.index === 1
        ? t("game.nudge.v1", { name: voice.name })
        : voice.index === 2
          ? t("game.nudge.v2", { name: voice.name })
          : voice.index === 3
            ? t("game.nudge.v3", { name: voice.name })
            : t("game.nudge.v4", { name: voice.name });
    return (
      <div className="beda-toast is-note" role="status" data-testid="beda-toast">
        {line}
      </div>
    );
  }
  const icon = toast.kind === "heart" || toast.kind === "cheer" ? "heart" : toast.kind === "outfit" ? "outfit" : "wave";
  return (
    <div className="beda-toast" role="status" data-testid="beda-toast">
      <i>
        <GameIcon name={icon} className="beda-ico-sm" />
      </i>
      {t(`game.toast.${toast.kind}`, { name: toast.name })}
    </div>
  );
}
