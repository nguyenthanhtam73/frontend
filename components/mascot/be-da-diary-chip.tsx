"use client";

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { Check } from "lucide-react";

import { BeDaChipPopover } from "@/components/mascot/be-da-chip-popover";
import { BeDaFigure } from "@/components/mascot/be-da-figure";
import { usePathname } from "@/i18n/navigation";
import { apiGet } from "@/lib/api-client";
import { getAccessToken } from "@/lib/auth-token";
import { useBeDaView } from "@/lib/hooks/use-mascot";
import { useStreak } from "@/lib/hooks/use-streak";
import { mascotBubbleLine } from "@/lib/mascot/model";
import {
  CHIP_LEVEL_UP_KEY,
  chestWaiting,
  chipBubble,
  chipClearance,
  chipMood,
  chipNotice,
  chipProgress,
  chipRoute,
  coversAny,
  dayCount,
  pendingSteps,
  placePopover,
  type ChipNotice,
  type PopoverPlacement,
} from "@/lib/mascot/diary-chip";
import { bubbleColour, bubbleFrameStyle } from "@/lib/mascot/game/bubble-colour";
import {
  DEFAULT_GAME_LOOK,
  GAME_LOOK_KEY,
  gameDress,
  readGameLook,
  type GameLook,
} from "@/lib/mascot/game/look";
import { chestClaimedSessions } from "@/lib/mascot/game/prefs";
import { gameRoomView } from "@/lib/mascot/game/room-view";
import { equippedGameLook } from "@/lib/mascot/game/wardrobe";
import { useLoiText, useOpenLoiLine } from "@/lib/mascot/use-loi-noi";
import { routineDayKey, sessionOpen } from "@/lib/routine/session-window";
import { routineTodayQueryKey } from "@/lib/routine/today-query";
import { useAuthStore } from "@/lib/stores/auth-store";
import type { RoutineDTO } from "@/lib/types/routine";

const BUBBLE_MS = 12_000;
const BUBBLE_REMINDER_MS = 90_000;
const TAP_MS = 600;
/** Controls and day calendars her speech bubble must not hide. */
const KEEP_CLEAR = "main :is(a, button, input, textarea, select, ol)";

function storedLook(admin: boolean): GameLook {
  if (typeof window === "undefined") return DEFAULT_GAME_LOOK;
  return equippedGameLook(readGameLook(localStorage), { admin });
}

function fieldFocused(): boolean {
  const active = document.activeElement;
  if (!(active instanceof HTMLElement)) return false;
  return !!active.closest("input, textarea, select, [contenteditable='true']");
}

/** The save bar and the update toast, while they are fixed to the viewport. */
function bottomObstacles(): HTMLElement[] {
  return Array.from(document.querySelectorAll?.<HTMLElement>("[data-bottom-chrome], [data-bottom-banner]") ?? []);
}

function sheetOpen(): boolean {
  // Only a real modal covers the page. The install hint is a non-modal dialog
  // and must not hide Bé Da. Her own popup is not a reason to hide her either.
  return !!document.querySelector(
    "[role='dialog'][aria-modal='true']:not([data-testid='be-da-chip-popover']), [role='alertdialog']",
  );
}

/**
 * Floating Bé Da. She is fixed to the corner, so the header lays out as if she
 * were not there, and she steps aside for a modal. She waits until the intro is
 * seen: the invite card introduces her first. Tapping her opens a popup with
 * today's progress and the ways into her room.
 */
export function BeDaDiaryChip() {
  const t = useTranslations("mascot");
  const locale = useLocale();
  const pathname = usePathname();
  const route = chipRoute(pathname);
  const queryClient = useQueryClient();
  const { view, hidden, introDue, routineToday } = useBeDaView();
  const off = hidden || introDue;
  const streak = useStreak();
  const loiText = useLoiText();
  useOpenLoiLine({
    ready: !streak.isLoading && !off,
    missedDays: view.missedDays,
    streak: streak.data?.current_streak ?? null,
  });
  const user = useAuthStore((s) => s.user);
  const closetAdmin = user?.is_admin === true;
  const [look, setLook] = useState<GameLook>(DEFAULT_GAME_LOOK);
  const [claimed, setClaimed] = useState<{ morning: boolean; evening: boolean } | null>(null);
  const [levelUpPending, setLevelUpPending] = useState(false);
  const [quiet, setQuiet] = useState(false);
  const [paused, setPaused] = useState(false);
  const [scrolling, setScrolling] = useState(false);
  const [open, setOpen] = useState(false);
  const [openedNotice, setOpenedNotice] = useState<ChipNotice | null>(null);
  const [tapped, setTapped] = useState(false);
  const [bubbleShown, setBubbleShown] = useState(true);
  const [placement, setPlacement] = useState<PopoverPlacement | null>(null);
  const [clearance, setClearance] = useState(0);
  const [crowded, setCrowded] = useState(false);
  const bubbleRef = useRef<HTMLSpanElement>(null);
  const chipRef = useRef<HTMLDivElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const bubbleTimer = useRef(0);
  const tapTimer = useRef(0);
  const focusToggle = useRef(false);
  const lastPathname = useRef(pathname);
  const id = useId();
  const popoverId = `${id}-popover`;
  const bubbleId = `${id}-bubble`;

  const room = gameRoomView(view);
  const dozing = room.mood === "sleepy";
  // The /routine editor already loads today and writes it to this key.
  const todayQuery = useQuery({
    queryKey: routineTodayQueryKey,
    queryFn: () => apiGet<RoutineDTO>("/api/v1/routines", { toastOnError: false }),
    enabled: !off && route !== "routine" && (!!user || !!getAccessToken()),
    staleTime: 5 * 60_000,
    refetchOnWindowFocus: true,
    retry: false,
  });
  const progress = chipProgress(todayQuery.data, routineToday);
  const notice = chipNotice({ progress, chest: chestWaiting(progress, claimed), levelUp: levelUpPending });
  const bubble = chipBubble({ route, progress, dozing, morningOpen: sessionOpen("morning") });
  const line = loiText ?? t(bubble.key, { count: bubble.count });
  const day = dayCount(progress);
  const allDone = !!day && day.done === day.total;
  const popupLine =
    room.lineKey === "normal" && day?.done === 0 && !room.useServerLine
      ? t("chip.ask")
      : mascotBubbleLine(room, (key) => t(`lines.${key}`));

  useEffect(() => {
    const read = () => {
      setLook(storedLook(closetAdmin));
      setClaimed(chestClaimedSessions(localStorage, routineDayKey()));
    };
    read();
    const onStore = (event: StorageEvent) => {
      if (event.key != null && event.key !== GAME_LOOK_KEY) return;
      read();
    };
    const onHide = () => setPaused(document.hidden);
    onHide();
    window.addEventListener("focus", read);
    window.addEventListener("storage", onStore);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      window.removeEventListener("focus", read);
      window.removeEventListener("storage", onStore);
      document.removeEventListener("visibilitychange", onHide);
    };
  }, [closetAdmin, pathname]);

  // She outlives page changes, so close the popup and refresh stale steps here.
  useEffect(() => {
    if (lastPathname.current === pathname) return;
    lastPathname.current = pathname;
    setOpen(false);
    void queryClient.refetchQueries({ queryKey: routineTodayQueryKey, type: "active", stale: true });
  }, [pathname, queryClient]);

  // `useBeDaView` acknowledges a level-up at once, so remember it until she is opened.
  const levelUpKey = `${CHIP_LEVEL_UP_KEY}:${user?.id ?? ""}`;
  useEffect(() => {
    if (view.levelUp) localStorage.setItem(levelUpKey, "1");
    setLevelUpPending(view.levelUp || localStorage.getItem(levelUpKey) === "1");
  }, [view.levelUp, levelUpKey]);

  useEffect(() => {
    if (off) return;
    const sync = () => {
      const next = fieldFocused() || sheetOpen();
      setQuiet(next);
      if (next) setOpen(false);
    };
    sync();
    document.addEventListener("focusin", sync);
    document.addEventListener("focusout", sync);
    const observer = new MutationObserver(sync);
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["role"] });
    return () => {
      document.removeEventListener("focusin", sync);
      document.removeEventListener("focusout", sync);
      observer.disconnect();
    };
  }, [off]);

  useEffect(() => {
    if (off) return;
    const sizes = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(() => measure());
    function measure() {
      const obstacles = bottomObstacles().flatMap((element) => {
        sizes?.observe(element);
        const style = window.getComputedStyle(element);
        if (style.position !== "fixed") return [];
        const { left, right } = element.getBoundingClientRect();
        return [{ left, right, bottom: parseFloat(style.bottom) || 0, height: element.offsetHeight }];
      });
      const width = document.documentElement?.clientWidth ?? 0;
      const own = chipRef.current?.offsetWidth ?? 0;
      setClearance(chipClearance(obstacles, { left: width - own - 12, right: width }));
    }
    measure();
    const changes = new MutationObserver(measure);
    changes.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["data-save-stuck"],
    });
    window.addEventListener("resize", measure);
    return () => {
      changes.disconnect();
      sizes?.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [off]);

  useEffect(() => {
    if (off || open) return;
    const check = () => {
      const box = bubbleRef.current?.getBoundingClientRect?.();
      if (!box) return;
      const kept = Array.from(document.querySelectorAll?.<HTMLElement>(KEEP_CLEAR) ?? [])
        .filter((element) => !chipRef.current?.contains(element))
        .map((element) => element.getBoundingClientRect());
      setCrowded(coversAny(box, kept));
    };
    check();
    // She shrinks while the page scrolls, so measure again once she is back to size.
    const settled = window.setTimeout(check, 400);
    const changes = new MutationObserver(check);
    changes.observe(document.body, { childList: true, subtree: true });
    window.addEventListener("resize", check);
    window.addEventListener("scroll", check, { passive: true });
    return () => {
      window.clearTimeout(settled);
      changes.disconnect();
      window.removeEventListener("resize", check);
      window.removeEventListener("scroll", check);
    };
  }, [off, open, line, clearance, scrolling]);

  useEffect(() => {
    if (off) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (reduce.matches) return;
    const scrollingNow = { current: false };
    let timer = 0;
    const onScroll = () => {
      if (!scrollingNow.current) {
        scrollingNow.current = true;
        setScrolling(true);
      }
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        scrollingNow.current = false;
        setScrolling(false);
      }, 1000);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.clearTimeout(timer);
    };
  }, [off]);

  const peekBubble = useCallback(() => {
    setBubbleShown(true);
    window.clearTimeout(bubbleTimer.current);
    bubbleTimer.current = window.setTimeout(() => setBubbleShown(false), BUBBLE_MS);
  }, []);

  useEffect(() => {
    if (off || open) return;
    peekBubble();
    return () => window.clearTimeout(bubbleTimer.current);
  }, [off, open, route, line, peekBubble]);

  useEffect(() => {
    if (off || open || !notice) return;
    const reminder = window.setInterval(peekBubble, BUBBLE_REMINDER_MS);
    return () => window.clearInterval(reminder);
  }, [off, open, notice, peekBubble]);

  useEffect(() => () => window.clearTimeout(tapTimer.current), []);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        focusToggle.current = true;
        setOpen(false);
        return;
      }
      if (event.key !== "Tab") return;
      const items = Array.from(popoverRef.current?.querySelectorAll?.<HTMLElement>("a[href], button") ?? []);
      const first = items[0];
      const last = items.at(-1);
      if (!first || !last) return;
      const active = document.activeElement;
      const inside = !!popoverRef.current?.contains(active) && active !== popoverRef.current;
      if (inside && active !== (event.shiftKey ? first : last)) return;
      event.preventDefault();
      (event.shiftKey ? last : first).focus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  useLayoutEffect(() => {
    if (!open) {
      setPlacement(null);
      return;
    }
    const place = () => {
      const anchor = toggleRef.current;
      const popover = popoverRef.current;
      if (!anchor?.getBoundingClientRect || !popover) return;
      // The body scrolls on short screens, so add back what it hides.
      const body = popover.querySelector?.<HTMLElement>(".be-da-popup-body");
      const hiddenHeight = body ? body.scrollHeight - body.clientHeight : 0;
      setPlacement(
        placePopover(
          anchor.getBoundingClientRect(),
          { width: popover.offsetWidth, height: popover.offsetHeight + hiddenHeight },
          {
            width: document.documentElement.clientWidth,
            height: document.documentElement.clientHeight || window.innerHeight,
          },
        ),
      );
    };
    place();
    // She may still be growing back from her scrolling size.
    const settled = window.setTimeout(place, 350);
    window.addEventListener("resize", place);
    return () => {
      window.clearTimeout(settled);
      window.removeEventListener("resize", place);
    };
  }, [open, openedNotice, popupLine, progress?.morning.total, progress?.evening.total, clearance]);

  useEffect(() => {
    if (open) popoverRef.current?.focus({ preventScroll: true });
  }, [open]);

  useEffect(() => {
    if (open || !focusToggle.current) return;
    focusToggle.current = false;
    toggleRef.current?.focus({ preventScroll: true });
  }, [open]);

  if (off) return null;

  function toggle() {
    if (quiet) return;
    setTapped(true);
    window.clearTimeout(tapTimer.current);
    tapTimer.current = window.setTimeout(() => setTapped(false), TAP_MS);
    if (open) {
      close();
      return;
    }
    setOpenedNotice(notice);
    setOpen(true);
    if (levelUpPending) {
      localStorage.removeItem(levelUpKey);
      setLevelUpPending(false);
    }
  }

  function close() {
    focusToggle.current = true;
    setOpen(false);
  }

  const noticeText = notice ? t(`chip.notice.${notice}`, { count: pendingSteps(progress) }) : "";
  const figure = <BeDaFigure view={room} locale={locale} dress={gameDress(look)} className="w-full" />;

  return (
    <>
      <div
        ref={chipRef}
        data-testid="be-da-diary-chip"
        data-quiet={quiet ? "true" : "false"}
        data-scrolling={scrolling ? "true" : "false"}
        style={{ "--be-da-clearance": `${clearance}px` } as CSSProperties}
        aria-hidden={quiet ? true : undefined}
        className={[
          "be-da-diary-chip",
          open ? "is-open" : "",
          quiet ? "is-quiet" : "",
          dozing ? "is-dozing" : "",
          paused ? "is-paused" : "",
          scrolling && !open ? "is-scrolling" : "",
          tapped ? "is-tapped" : "",
        ].filter(Boolean).join(" ")}
      >
        {open ? null : (
          <span
            ref={bubbleRef}
            id={bubbleId}
            className="be-da-diary-bubble"
            data-testid="be-da-chip-bubble"
            data-shown={bubbleShown && !crowded ? "true" : "false"}
            data-bubble={bubbleColour(room.loadout.bubble)?.id}
            style={bubbleFrameStyle(room.loadout.bubble)}
          >
            <span className="be-da-diary-bubble-text">{line}</span>
          </span>
        )}
        <button
          ref={toggleRef}
          type="button"
          data-testid="be-da-chip-toggle"
          className="be-da-chip-toggle"
          aria-label={[t("chip.toggle"), day ? t("chip.count", day) : "", noticeText].filter(Boolean).join(". ")}
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-controls={open ? popoverId : undefined}
          aria-describedby={open ? undefined : bubbleId}
          tabIndex={quiet ? -1 : 0}
          onClick={toggle}
          onPointerEnter={peekBubble}
          onFocus={peekBubble}
        >
          <span className="be-da-chip-pedestal" aria-hidden />
          <span className="be-da-chip-body">
            <span className="be-da-chip-bob">{figure}</span>
          </span>
          {dozing ? (
            <span className="be-da-chip-zzz" data-testid="be-da-chip-zzz" aria-hidden>
              <i>z</i>
              <i>z</i>
              <i>Z</i>
            </span>
          ) : null}
          <span className="be-da-chip-sparks" aria-hidden>
            <i />
            <i />
            <i />
            <i />
          </span>
          {day ? (
            <span
              className="be-da-chip-badge"
              data-testid="be-da-chip-badge"
              data-done={allDone ? "true" : "false"}
              data-notice={notice ?? undefined}
              aria-hidden
            >
              {allDone ? <Check className="size-3.5" strokeWidth={3.5} /> : `${day.done}/${day.total}`}
              {/* The count already says steps are left. A dot marks the news it cannot. */}
              {notice === "gift" || notice === "levelUp" ? (
                <span className="be-da-chip-dot" data-testid="be-da-chip-dot" data-notice={notice} />
              ) : null}
            </span>
          ) : null}
        </button>
      </div>
      {open ? (
        <BeDaChipPopover
          ref={popoverRef}
          id={popoverId}
          avatar={<span className="be-da-popup-avatar-figure">{figure}</span>}
          mood={chipMood(room.mood)}
          line={popupLine}
          notice={openedNotice}
          progress={progress}
          side={placement?.side ?? null}
          style={popupStyle(placement)}
          onClose={close}
          onNavigate={() => setOpen(false)}
        />
      ) : null}
    </>
  );
}

function popupStyle(placement: PopoverPlacement | null): CSSProperties {
  if (!placement) return {};
  const { left, maxHeight } = placement;
  const base = { left, right: "auto", "--be-da-popup-max": `${maxHeight}px` };
  return (
    placement.side === "above"
      ? { ...base, bottom: placement.bottom, "--be-da-tail": `${placement.tail}px` }
      : { ...base, top: placement.top, bottom: "auto" }
  ) as CSSProperties;
}
