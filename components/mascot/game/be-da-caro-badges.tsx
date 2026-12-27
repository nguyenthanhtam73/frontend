"use client";

import { useTranslations } from "next-intl";

import { CrownIcon } from "@/components/mascot/game/be-da-caro-parts";
import { CARO_STREAK_MIN, type CaroWeeklyRank } from "@/lib/mascot/game/caro";

/**
 * Weekly Top 3 crown and win-streak flame. One row, so the two never sit on
 * each other; the Boss crown stays in the name tag below.
 */
export function CaroWinnerBadges({
  rank,
  streak,
  placement = "head",
}: {
  rank?: CaroWeeklyRank | null;
  streak?: number | null;
  /** `head` floats over Bé Da in the lobby; `card` sits under a name. */
  placement?: "head" | "card";
}) {
  const t = useTranslations("mascot");
  const fire = streak != null && streak >= CARO_STREAK_MIN ? streak : null;
  if (!rank && !fire) return null;
  return (
    <span className={`beda-caro-winner is-${placement}`} data-testid={`beda-caro-winner-${placement}`}>
      {rank ? (
        <span
          className={`beda-caro-medal is-${rank}`}
          data-testid="beda-caro-weekly-rank"
          data-rank={rank}
          role="img"
          aria-label={t("game.caro.badge.top", { rank })}
          title={t("game.caro.badge.top", { rank })}
        >
          <CrownIcon />#{rank}
        </span>
      ) : null}
      {fire ? (
        <span
          className="beda-caro-fire"
          data-testid="beda-caro-streak"
          role="img"
          aria-label={t("game.caro.badge.streak", { streak: fire })}
          title={t("game.caro.badge.streak", { streak: fire })}
        >
          🔥{fire}
        </span>
      ) : null}
    </span>
  );
}
