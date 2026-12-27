"use client";

import { useEffect, useMemo, useRef } from "react";
import { useTranslations } from "next-intl";

import { BedaHallListSkeleton } from "@/components/mascot/game/beda-room-sheet-skeleton";
import { GameIcon } from "@/components/mascot/game/icons";
import {
  lobbyCountFor,
  lobbyHallFull,
  sortedLobbyCounts,
  type LobbyCount,
} from "@/lib/mascot/game/lobby-live";
import type { HallNotice } from "@/lib/mascot/game/lobby-hall-ui";

export function BeDaHallChip({
  hall,
  count,
  cap,
  label,
  disabled,
  switching,
  expanded,
  showCount = false,
  onOpen,
}: {
  hall: number;
  count: number;
  cap: number;
  label?: string;
  disabled?: boolean;
  switching?: boolean;
  expanded?: boolean;
  /** Admins only: add «count/cap» to the hall name. */
  showCount?: boolean;
  onOpen: () => void;
}) {
  const t = useTranslations("mascot");
  const text = showCount
    ? (label ?? t("game.hallCompact", { lobby: hall, count, cap }))
    : t("game.hallNumber", { lobby: hall });
  return (
    <button
      type="button"
      className="beda-hall beda-hall-chip"
      data-testid="beda-hall"
      data-switching={switching ? "true" : undefined}
      disabled={disabled}
      aria-haspopup="dialog"
      aria-expanded={expanded === true}
      aria-label={t("game.hallChipAria", { text })}
      onClick={onOpen}
    >
      <PersonIcon />
      <span className="beda-hall-text">{text}</span>
      <ChevronIcon />
    </button>
  );
}

export function BeDaHallPicker({
  open,
  hall,
  counts,
  switching,
  switchBlocked,
  notice,
  showCount = false,
  onClose,
  onPickHall,
  onLeastFull,
  onDismissNotice,
}: {
  open: boolean;
  hall: number;
  counts: readonly LobbyCount[];
  switching: boolean;
  switchBlocked: boolean;
  notice: HallNotice | null;
  /** Admins only: headcounts and fill bars. */
  showCount?: boolean;
  onClose: () => void;
  onPickHall: (lobby: number) => void;
  onLeastFull: () => void;
  onDismissNotice: () => void;
}) {
  const t = useTranslations("mascot");
  const sheetRef = useRef<HTMLDivElement>(null);
  const halls = useMemo(() => sortedLobbyCounts(counts), [counts]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const noticeText =
    notice == null
      ? null
      : notice.kind === "cooldown"
        ? t("game.hallCooldown", { seconds: notice.seconds ?? 1 })
        : notice.kind === "lobby_full"
          ? showCount
            ? t("game.hallLobbyFull", { cap: notice.cap ?? 28 })
            : t("game.hallLobbyFullPlain")
          : t("game.hallClosed");

  return (
    <div className="beda-hall-overlay" data-testid="beda-hall-overlay" onClick={onClose}>
      <div
        ref={sheetRef}
        className="beda-card beda-sheet beda-hall-sheet"
        role="dialog"
        aria-modal="true"
        aria-label={t("game.hallPickerTitle")}
        data-testid="beda-hall-sheet"
        onClick={(event) => event.stopPropagation()}
      >
        <span className="beda-sheet-handle" aria-hidden />
        <div className="beda-hall-sheet-top">
          <div className="beda-sheet-head">
            <h2>{t("game.hallPickerTitle")}</h2>
            <button
              type="button"
              className="beda-sheet-x"
              data-testid="beda-hall-sheet-close"
              aria-label={t("game.careClose")}
              onClick={onClose}
            >
              <svg viewBox="0 0 32 32" className="beda-ico-sm" aria-hidden>
                <path d="M9 9l14 14M23 9 9 23" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
              </svg>
            </button>
          </div>
        </div>
        <div className="beda-hall-sheet-body">
          {noticeText ? (
            <p className="beda-hall-notice" data-testid="beda-hall-notice" role="status">
              {noticeText}
              <button type="button" className="beda-hall-notice-x" aria-label={t("game.careClose")} onClick={onDismissNotice}>
                ×
              </button>
            </p>
          ) : null}
          {halls.length === 0 ? <BedaHallListSkeleton /> : null}
          <ul className="beda-hall-list">
          {halls.map((row) => {
            const here = row.lobby === hall;
            const full = lobbyHallFull(row, hall);
            const disabled = here || full || switchBlocked;
            const fill = row.cap > 0 ? Math.min(1, row.count / row.cap) : 0;
            return (
              <li key={row.lobby}>
                <button
                  type="button"
                  className={`beda-hall-row${here ? " is-here" : ""}${full ? " is-full" : ""}`}
                  data-testid={`beda-hall-row-${row.lobby}`}
                  data-here={here ? "true" : undefined}
                  data-full={full ? "true" : undefined}
                  data-has-friend={row.has_friend ? "true" : undefined}
                  disabled={disabled}
                  aria-current={here ? "true" : undefined}
                  onClick={() => {
                    if (disabled) return;
                    onPickHall(row.lobby);
                  }}
                >
                  <span className="beda-hall-row-main">
                    <span className="beda-hall-row-title">{t("game.hallNumber", { lobby: row.lobby })}</span>
                    {showCount ? <span className="beda-hall-row-count">{row.count}/{row.cap}</span> : null}
                  </span>
                  {showCount ? (
                    <span className="beda-hall-row-bar" aria-hidden>
                      <span className="beda-hall-row-fill" style={{ width: `${Math.round(fill * 100)}%` }} />
                    </span>
                  ) : null}
                  <span className="beda-hall-row-meta">
                    {here ? <span className="beda-hall-badge is-here">{t("game.hallHere")}</span> : null}
                    {row.has_friend ? (
                      <span className="beda-hall-badge is-friend">
                        <GameIcon name="heart" className="beda-ico-sm" aria-hidden />
                        {t("game.hallHasFriend")}
                      </span>
                    ) : null}
                    {full ? <span className="beda-hall-badge is-full">{t("game.hallFull")}</span> : null}
                  </span>
                </button>
              </li>
            );
          })}
          </ul>
        </div>
        <div className="beda-hall-sheet-foot">
          <button
            type="button"
            className="beda-hall-least"
            data-testid="beda-hall-least"
            disabled={switchBlocked}
            onClick={onLeastFull}
          >
            {switching ? t("game.hallSwitching") : t("game.hallLeastFull")}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Vietnamese chip may mirror the server label; English always uses localized hallCompact. */
export function hallChipLabel(counts: readonly LobbyCount[], hall: number, locale: string): string | undefined {
  if (!locale.startsWith("vi")) return undefined;
  return lobbyCountFor(counts, hall)?.label;
}

function PersonIcon() {
  return (
    <svg viewBox="0 0 24 24" className="beda-ico-sm" aria-hidden>
      <path
        fill="currentColor"
        d="M12 12a4 4 0 1 0-4-4 4 4 0 0 0 4 4Zm0 2c-4 0-7 2-7 4v1h14v-1c0-2-3-4-7-4Z"
      />
    </svg>
  );
}

function ChevronIcon() {
  return (
    <svg viewBox="0 0 20 20" className="beda-hall-chevron" aria-hidden>
      <path d="M5 8l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}