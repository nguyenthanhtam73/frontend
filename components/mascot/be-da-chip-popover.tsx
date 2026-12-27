"use client";

import type { CSSProperties, ReactNode, Ref } from "react";
import { useTranslations } from "next-intl";
import { Check, ChevronRight, Moon, Sun, X } from "lucide-react";

import { Link } from "@/i18n/navigation";
import {
  dayCount,
  pendingSteps,
  type ChipMood,
  type ChipNotice,
  type ChipProgress,
  type SessionCount,
} from "@/lib/mascot/diary-chip";
import { cn } from "@/lib/utils";

export function BeDaChipPopover({
  ref,
  id,
  avatar,
  mood,
  line,
  notice,
  progress,
  style,
  side,
  onClose,
  onNavigate,
}: {
  ref: Ref<HTMLDivElement>;
  id: string;
  avatar: ReactNode;
  mood: ChipMood;
  line: string;
  notice: ChipNotice | null;
  progress: ChipProgress | null;
  style: CSSProperties;
  /** The speech tail only points down, so it shows when the popup is above her. */
  side: "above" | "left" | "cover" | null;
  onClose: () => void;
  onNavigate: () => void;
}) {
  const t = useTranslations("mascot");
  const titleId = `${id}-title`;
  const day = dayCount(progress);
  const pending = pendingSteps(progress);
  // The "steps" notice can run out while the popup is open.
  const shownNotice = notice === "steps" && pending === 0 ? null : notice;
  const status = shownNotice
    ? t(`chip.notice.${shownNotice}`, { count: pending })
    : day
      ? pending > 0
        ? t("chip.notice.steps", { count: pending })
        : t("chip.allDone")
      : progress
        ? t("chip.noSteps")
        : t("chip.unknown");

  return (
    <>
      <div className="be-da-popup-backdrop" data-testid="be-da-popup-backdrop" onClick={onClose} aria-hidden />
      <div
        ref={ref}
        id={id}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        data-testid="be-da-chip-popover"
        data-side={side ?? undefined}
        className="be-da-popup"
        style={style}
      >
        <div className="be-da-popup-card">
          <header className="be-da-popup-head">
            <span className="be-da-popup-avatar" data-testid="be-da-popup-avatar" aria-hidden>
              {avatar}
            </span>
            <div className="min-w-0 flex-1">
              <p id={titleId} className="be-da-popup-title">
                {t(`chip.mood.${mood}`)}
              </p>
              <p data-testid="be-da-chip-notice" data-notice={shownNotice ?? undefined} className="be-da-popup-status">
                <span className={cn("be-da-popup-status-dot", day && pending === 0 && "is-done")} aria-hidden />
                <span className="min-w-0">{status}</span>
              </p>
            </div>
            <button
              type="button"
              data-testid="be-da-chip-close"
              aria-label={t("chip.close")}
              onClick={onClose}
              className="be-da-popup-close"
            >
              <X className="size-4" aria-hidden />
            </button>
          </header>

          <div className="be-da-popup-body">
            <p className="be-da-popup-bubble" data-testid="be-da-popup-line">
              {line}
            </p>

            <div className="be-da-popup-today">
              <p>{t("chip.today")}</p>
              {day ? <p data-testid="be-da-chip-total">{t("chip.count", { done: day.done, total: day.total })}</p> : null}
            </div>
            {day ? <Segments count={day} testId="be-da-popup-progress" /> : null}

            <div className="be-da-popup-sessions">
              <Session name="morning" count={progress?.morning ?? null} onNavigate={onNavigate} />
              <Session name="evening" count={progress?.evening ?? null} onNavigate={onNavigate} />
            </div>

            <Link href="/be-da" data-testid="be-da-chip-room" className="be-da-popup-cta" onClick={onNavigate}>
              {t("chip.room")}
            </Link>
            <Link href="/be-da?tab=lobby" data-testid="be-da-chip-lobby" className="be-da-popup-lobby" onClick={onNavigate}>
              {t("chip.lobby")}
              <ChevronRight className="size-4 shrink-0" aria-hidden />
            </Link>
          </div>
        </div>
        <span className="be-da-popup-tail" aria-hidden />
      </div>
    </>
  );
}

function Segments({ count, testId }: { count: SessionCount; testId: string }) {
  return (
    <span className="be-da-popup-segments" data-testid={testId} data-done={count.done} data-total={count.total} aria-hidden>
      {Array.from({ length: count.total }, (_, index) => (
        <i key={index} className={index < count.done ? "is-filled" : undefined} />
      ))}
    </span>
  );
}

function Session({
  name,
  count,
  onNavigate,
}: {
  name: "morning" | "evening";
  count: SessionCount | null;
  onNavigate: () => void;
}) {
  const t = useTranslations("mascot");
  const Icon = name === "morning" ? Sun : Moon;
  const done = !!count && count.total > 0 && count.done >= count.total;

  return (
    <Link
      href={`/routine#routine-${name}`}
      data-testid={`be-da-chip-${name}`}
      className="be-da-popup-session"
      onClick={onNavigate}
    >
      <span className="be-da-popup-session-head">
        <Icon className={cn("size-4 shrink-0", name === "morning" ? "be-da-popup-sun" : "be-da-popup-moon")} aria-hidden />
        <span className="min-w-0 flex-1 truncate">{t(`chip.${name}`)}</span>
        {done ? <Check className="size-3.5 shrink-0 be-da-popup-check" aria-hidden /> : null}
        <ChevronRight className="size-4 shrink-0 opacity-70" aria-hidden />
      </span>
      <span className="be-da-popup-session-count">
        {!count
          ? t("chip.unknown")
          : count.total === 0
            ? t("chip.noSteps")
            : t("chip.count", { done: count.done, total: count.total })}
      </span>
      {count && count.total > 0 ? <Segments count={count} testId={`be-da-popup-${name}-progress`} /> : null}
    </Link>
  );
}
