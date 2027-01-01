"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";

import { getCaroLeaderboard } from "@/lib/mascot/game/caro-api";
import { CARO_LEADERBOARD_LIMIT, type CaroLeaderboard, type CaroLeaderboardRow } from "@/lib/mascot/game/caro";

export const CARO_LEADERBOARD_QUERY_KEY = ["caro-leaderboard", CARO_LEADERBOARD_LIMIT] as const;
const MEDALS = ["🥇", "🥈", "🥉"] as const;
const HOUR = 3_600_000;

/** «Bảng xếp hạng Caro tuần», Monday to Monday in Vietnam. */
export function CaroLeaderboardModal({ onClose }: { onClose: () => void }) {
  const t = useTranslations("mascot");
  const closeRef = useRef<HTMLButtonElement>(null);
  const [portaled, setPortaled] = useState(false);
  const board = useQuery({
    queryKey: CARO_LEADERBOARD_QUERY_KEY,
    queryFn: () => getCaroLeaderboard(),
    staleTime: 0,
    retry: false,
  });

  useEffect(() => {
    setPortaled(true);
  }, []);

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const sheet = (
    <div className="beda-caro-ranks-scrim" data-testid="beda-caro-ranks-scrim" onClick={onClose}>
      <div
        className="beda-caro-ranks"
        role="dialog"
        aria-modal="true"
        aria-labelledby="beda-caro-ranks-title"
        data-testid="beda-caro-ranks"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="beda-caro-ranks-head">
          <span aria-hidden className="beda-caro-ranks-cup">
            🏆
          </span>
          <div>
            <h2 id="beda-caro-ranks-title">{t("game.caro.ranks.title")}</h2>
            <p className="beda-caro-small">{t("game.caro.ranks.reset")}</p>
            {board.data ? <ResetsIn resetsAt={board.data.resetsAt} /> : null}
          </div>
          <button
            ref={closeRef}
            type="button"
            className="beda-caro-ranks-close"
            data-testid="beda-caro-ranks-close"
            aria-label={t("game.caro.ranks.close")}
            onClick={onClose}
          >
            ×
          </button>
        </header>
        <div className="beda-caro-ranks-body" data-testid="beda-caro-ranks-body">
          {board.data ? (
            <BoardTop board={board.data} />
          ) : board.isError && !board.isFetching ? (
            <div className="beda-caro-ranks-state" role="alert" data-testid="beda-caro-ranks-error">
              <p>{t("game.caro.ranks.error")}</p>
              <button type="button" data-testid="beda-caro-ranks-retry" onClick={() => void board.refetch()}>
                {t("game.caro.ranks.retry")}
              </button>
            </div>
          ) : (
            <div className="beda-caro-ranks-skeleton" role="status" data-testid="beda-caro-ranks-loading">
              <span className="sr-only">{t("game.caro.ranks.loading")}</span>
              {[0, 1, 2, 3, 4].map((row) => (
                <span key={row} aria-hidden />
              ))}
            </div>
          )}
        </div>
        {board.data ? <BoardFooter me={board.data.me} /> : null}
      </div>
    </div>
  );

  if (!portaled) return null;
  return createPortal(sheet, document.body);
}

function ResetsIn({ resetsAt }: { resetsAt: string }) {
  const t = useTranslations("mascot");
  const left = Date.parse(resetsAt) - Date.now();
  if (!(left > 0)) return null;
  const days = Math.floor(left / (24 * HOUR));
  return (
    <p className="beda-caro-ranks-left" data-testid="beda-caro-ranks-left" data-resets-at={resetsAt}>
      {days >= 1
        ? t("game.caro.ranks.leftDays", { days })
        : t("game.caro.ranks.leftHours", { hours: Math.ceil(left / HOUR) })}
    </p>
  );
}

function BoardTop({ board }: { board: CaroLeaderboard }) {
  const t = useTranslations("mascot");
  if (board.top.length === 0) {
    return (
      <p className="beda-caro-ranks-state" data-testid="beda-caro-ranks-empty">
        {t("game.caro.ranks.empty")}
      </p>
    );
  }
  return (
    <ol className="beda-caro-ranks-list">
      {board.top.map((row, index) => (
        <Row key={`${row.rank}-${index}`} row={row} />
      ))}
    </ol>
  );
}

function BoardFooter({ me }: { me: CaroLeaderboard["me"] }) {
  const t = useTranslations("mascot");
  return (
    <footer className="beda-caro-ranks-me" data-testid="beda-caro-ranks-me" data-rank={me.rank}>
      <p className="beda-caro-ranks-me-title">
        <span>{t("game.caro.ranks.meTitle")}</span>
        {me.rank > 0 ? <strong>#{me.rank}</strong> : null}
      </p>
      {me.rank > 0 ? null : <p className="beda-caro-ranks-unranked">{t("game.caro.ranks.unranked")}</p>}
      <dl>
        <div>
          <dt>{t("game.caro.ranks.meWins")}</dt>
          <dd data-testid="beda-caro-me-wins">{me.wins}</dd>
        </div>
        <div>
          <dt>{t("game.caro.ranks.meStreak")}</dt>
          <dd data-testid="beda-caro-me-streak">🔥{me.currentStreak}</dd>
        </div>
        <div>
          <dt>{t("game.caro.ranks.meBest")}</dt>
          <dd data-testid="beda-caro-me-best">{me.bestStreak}</dd>
        </div>
      </dl>
    </footer>
  );
}

function Row({ row }: { row: CaroLeaderboardRow }) {
  const t = useTranslations("mascot");
  const medal = MEDALS[row.rank - 1];
  return (
    <li className={row.isYou ? "is-you" : undefined} data-testid={`beda-caro-rank-${row.rank}`} data-you={row.isYou}>
      <span className="beda-caro-ranks-place" aria-label={t("game.caro.ranks.rankAria", { rank: row.rank })}>
        {medal ?? `#${row.rank}`}
      </span>
      <span className="beda-caro-ranks-who">
        <span className="beda-caro-ranks-name">
          <span>{row.displayName}</span>
          {row.isYou ? <em>{t("game.caro.ranks.you")}</em> : null}
        </span>
        <span className="beda-caro-ranks-best">{t("game.caro.ranks.best", { best: row.bestStreak })}</span>
      </span>
      {row.currentStreak > 0 ? <span className="beda-caro-ranks-streak">🔥{row.currentStreak}</span> : null}
      <strong className="beda-caro-ranks-wins">{t("game.caro.ranks.wins", { wins: row.wins })}</strong>
    </li>
  );
}
