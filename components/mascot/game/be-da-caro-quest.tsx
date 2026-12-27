"use client";

import { useTranslations } from "next-intl";

import { botCard, type CaroController, type CaroOpponentCard } from "@/components/mascot/game/use-caro";
import type { CaroDailyQuest } from "@/lib/mascot/game/caro";

/** «Thắng 1 ván caro hôm nay»: progress, claim, or done. */
export function CaroQuestCard({
  quest,
  claiming,
  onClaim,
}: {
  quest: CaroDailyQuest;
  claiming: boolean;
  onClaim: () => void;
}) {
  const t = useTranslations("mascot");
  if (quest.claimed) {
    return (
      <div className="beda-caro-quest is-done" data-testid="beda-caro-quest" data-state="claimed">
        <p>{t("game.caro.quest.claimed", { xu: quest.rewardXu })}</p>
      </div>
    );
  }
  const done = Math.min(quest.winsToday, quest.targetWins);
  return (
    <div
      className={quest.canClaim ? "beda-caro-quest is-ready" : "beda-caro-quest"}
      data-testid="beda-caro-quest"
      data-state={quest.canClaim ? "ready" : "progress"}
    >
      <div className="beda-caro-quest-copy">
        <p className="beda-caro-quest-kicker">{t("game.caro.quest.title")}</p>
        <p className="beda-caro-quest-goal">{t("game.caro.quest.goal", { target: quest.targetWins, xu: quest.rewardXu })}</p>
        <div className="beda-caro-quest-progress">
          <span className="beda-caro-quest-meter" aria-hidden>
            <span style={{ width: `${(100 * done) / quest.targetWins}%` }} />
          </span>
          <span data-testid="beda-caro-quest-count">{t("game.caro.quest.progress", { done, target: quest.targetWins })}</span>
        </div>
      </div>
      {quest.canClaim ? (
        <button type="button" className="beda-caro-claim" data-testid="beda-caro-claim" disabled={claiming} onClick={onClaim}>
          {claiming ? t("game.caro.quest.claiming") : t("game.caro.quest.claim", { xu: quest.rewardXu })}
        </button>
      ) : null}
    </div>
  );
}

/** Today's quest and, for those who may see it, the weekly board, on the Shared Lobby's action bar. */
export function CaroLobbyHud({ caro, opponent }: { caro: CaroController; opponent?: CaroOpponentCard | null }) {
  const t = useTranslations("mascot");
  const quest = caro.status?.dailyQuest ?? null;
  const openQuest = quest && !quest.claimed ? quest : null;
  if (!openQuest && !caro.canShowLeaderboard) return null;
  const weekly = caro.status?.weekly ?? null;
  const pill = weekly
    ? weekly.currentStreak > 0
      ? `🔥${weekly.currentStreak}`
      : weekly.rank > 0
        ? `#${weekly.rank}`
        : null
    : null;
  return (
    <div className="beda-caro-hud" data-testid="beda-caro-hud">
      {caro.canShowLeaderboard ? (
        <button
          type="button"
          className="beda-caro-hud-ranks"
          data-testid="beda-caro-ranks-open"
          aria-haspopup="dialog"
          onClick={() => caro.showLeaderboard(true)}
        >
          <span aria-hidden>🏆</span> {t("game.caro.ranks.button")}
          {pill ? (
            <span className="beda-caro-hud-pill" data-testid="beda-caro-hud-pill">
              {pill}
            </span>
          ) : null}
        </button>
      ) : null}
      {openQuest?.canClaim ? (
        <button
          type="button"
          className="beda-caro-hud-claim"
          data-testid="beda-caro-hud-claim"
          disabled={caro.claimingQuest}
          onClick={() => void caro.claimQuest()}
        >
          {caro.claimingQuest ? t("game.caro.quest.claiming") : t("game.caro.quest.hudClaim", { xu: openQuest.rewardXu })}
        </button>
      ) : openQuest ? (
        <button
          type="button"
          className="beda-caro-hud-quest"
          data-testid="beda-caro-hud-quest"
          aria-haspopup="dialog"
          onClick={() => caro.open(opponent ?? botCard("be_may"))}
        >
          {t("game.caro.quest.hudGoal", { target: openQuest.targetWins, xu: openQuest.rewardXu })}
        </button>
      ) : null}
    </div>
  );
}
