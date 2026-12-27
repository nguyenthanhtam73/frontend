"use client";

import { useTranslations } from "next-intl";

import type { CaroProblem } from "@/lib/mascot/game/caro";

/** One refusal, in words, with the way out when there is one. */
export function CaroProblemNotice({
  problem,
  onEarnXu,
  onCasual,
  onResume,
}: {
  problem: CaroProblem;
  onEarnXu?: () => void;
  onCasual?: () => void;
  onResume?: (matchId: string) => void;
}) {
  const t = useTranslations("mascot");
  const values = {
    balance: problem.balanceXu ?? 0,
    required: problem.requiredXu ?? 0,
    limit: problem.limit ?? 3,
    won: problem.dailyWinXu ?? 0,
    cap: problem.dailyWinCap ?? 60,
    seconds: Math.max(1, Math.ceil((problem.retryAfterMs ?? 1000) / 1000)),
  };
  return (
    <div className="beda-caro-problem" role="alert" data-testid="beda-caro-problem" data-code={problem.code}>
      <p>{t(`game.caro.error.${problem.code}`, values)}</p>
      {problem.code === "insufficient_xu" && onEarnXu ? (
        <button type="button" data-testid="beda-caro-earn" onClick={onEarnXu}>
          {t("game.caro.earnCta")}
        </button>
      ) : null}
      {(problem.code === "opponent_daily_limit" || problem.code === "daily_win_cap") && onCasual ? (
        <button type="button" data-testid="beda-caro-casual" onClick={onCasual}>
          {t("game.caro.casualCta")}
        </button>
      ) : null}
      {problem.code === "already_in_match" && problem.matchId && onResume ? (
        <button type="button" data-testid="beda-caro-resume-problem" onClick={() => onResume(problem.matchId!)}>
          {t("game.caro.resumeCta")}
        </button>
      ) : null}
    </div>
  );
}
