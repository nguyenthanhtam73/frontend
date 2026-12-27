"use client";

import { useTranslations } from "next-intl";

import { Link } from "@/i18n/navigation";
import type { CaroProblem } from "@/lib/mascot/game/caro";

/** Not enough xu is a reason to go care for your skin, with the way there. */
export function CaroEarnBanner({
  balanceXu,
  requiredXu,
  onCasual,
  casualLabel,
}: {
  balanceXu?: number;
  requiredXu?: number;
  /** Offers the 0 xu match next to the two ways to earn. */
  onCasual?: () => void;
  casualLabel?: string;
}) {
  const t = useTranslations("mascot");
  return (
    <div className="beda-caro-earn" role="alert" data-testid="beda-caro-problem" data-code="insufficient_xu">
      <p>{t("game.caro.error.insufficient_xu")}</p>
      {balanceXu != null ? (
        <p className="beda-caro-small" data-testid="beda-caro-earn-balance">
          {requiredXu != null
            ? t("game.caro.earn.balance", { balance: balanceXu, required: requiredXu })
            : t("game.caro.earn.balanceOnly", { balance: balanceXu })}
        </p>
      ) : null}
      <div className="beda-caro-earn-actions">
        <Link href="/routine" className="is-primary" data-testid="beda-caro-earn-routine">
          {t("game.caro.earn.routine")}
        </Link>
        <Link href="/check-in" data-testid="beda-caro-earn-checkin">
          {t("game.caro.earn.checkIn")}
        </Link>
      </div>
      {onCasual ? (
        <button type="button" data-testid="beda-caro-casual" onClick={onCasual}>
          {casualLabel ?? t("game.caro.earn.casual")}
        </button>
      ) : null}
    </div>
  );
}

/** One refusal, in words, with the way out when there is one. */
export function CaroProblemNotice({
  problem,
  onCasual,
  onResume,
}: {
  problem: CaroProblem;
  onCasual?: () => void;
  onResume?: (matchId: string) => void;
}) {
  const t = useTranslations("mascot");
  if (problem.code === "insufficient_xu") {
    return <CaroEarnBanner balanceXu={problem.balanceXu} requiredXu={problem.requiredXu} onCasual={onCasual} />;
  }
  const values = {
    limit: problem.limit ?? 3,
    won: problem.dailyWinXu ?? 0,
    cap: problem.dailyWinCap ?? 60,
    seconds: Math.max(1, Math.ceil((problem.retryAfterMs ?? 1000) / 1000)),
  };
  return (
    <div className="beda-caro-problem" role="alert" data-testid="beda-caro-problem" data-code={problem.code}>
      <p>{t(`game.caro.error.${problem.code}`, values)}</p>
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
