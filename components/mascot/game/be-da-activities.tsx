"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";

import { AiBadge } from "@/components/mascot/game/be-da-ai-badge";
import { AiFace } from "@/components/mascot/game/be-da-ai-face";
import { GameIcon } from "@/components/mascot/game/icons";
import type { AiActivities } from "@/components/mascot/game/use-ai-activities";
import { mascotAssetUrl } from "@/lib/mascot/asset-url";
import {
  AI_MAX_LEVEL,
  type AiFriendship,
  type AiLostItem,
  type AiSummary,
} from "@/lib/mascot/game/ai-activities-api";
import { AI_PERSONAS, AI_PERSONA_NAMES, type AiPersona } from "@/lib/mascot/game/companion";

export type ActivityTab = "quiz" | "lost" | "wash" | "friends";

const TABS: { id: ActivityTab; icon: string }[] = [
  { id: "quiz", icon: "❓" },
  { id: "lost", icon: "🔍" },
  { id: "wash", icon: "🫧" },
  { id: "friends", icon: "📖" },
];

/** A quiz not answered or an item not returned yet. */
export function activitiesPending(summary: AiSummary | null): { quiz: boolean; lost: boolean } {
  return {
    quiz: !!summary?.quiz && !summary.quiz.answered,
    lost: !!summary?.lostItem && !summary.lostItem.claimed,
  };
}

export function lostItemSrc(itemId: string): string {
  return mascotAssetUrl(`/mascot/lost/${itemId}.svg`);
}

export function BeDaActivitiesPill({
  summary,
  onOpen,
  className,
}: {
  summary: AiSummary | null;
  onOpen: () => void;
  className?: string;
}) {
  const t = useTranslations("mascot");
  const pending = activitiesPending(summary);
  const dot = pending.quiz || pending.lost;
  return (
    <button
      type="button"
      className={className ? `beda-ai-pill ${className}` : "beda-ai-pill"}
      data-testid="beda-ai-pill"
      aria-haspopup="dialog"
      aria-label={dot ? t("game.ai.pillNew") : t("game.ai.pill")}
      onClick={onOpen}
    >
      <span aria-hidden>✨</span>
      {t("game.ai.pill")}
      {dot ? <i className="beda-ai-dot" data-testid="beda-ai-dot" aria-hidden /> : null}
    </button>
  );
}

export function BeDaActivitiesSheet({
  locale,
  ai,
  initialTab,
  onClose,
  onFindItem,
}: {
  locale: string;
  ai: AiActivities;
  initialTab?: ActivityTab;
  onClose: () => void;
  /** Takes the player to the item on the lobby map. */
  onFindItem: () => void;
}) {
  const t = useTranslations("mascot");
  const pending = activitiesPending(ai.summary);
  const [tab, setTab] = useState<ActivityTab>(
    () => initialTab ?? (ai.wash.phase !== "idle" ? "wash" : pending.quiz || !pending.lost ? "quiz" : "lost"),
  );

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="beda-ai-sheet" data-testid="beda-ai-sheet">
      <button type="button" className="beda-ai-shade" aria-label={t("game.ai.close")} onClick={onClose} />
      <section role="dialog" aria-modal="true" aria-label={t("game.ai.title")}>
        <header>
          <h2>
            {t("game.ai.title")}
            <AiBadge />
          </h2>
          <button type="button" data-testid="beda-ai-close" aria-label={t("game.ai.close")} onClick={onClose}>
            ×
          </button>
        </header>
        <div className="beda-ai-tabs" role="tablist">
          {TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              data-testid={`beda-ai-tab-${item.id}`}
              onClick={() => setTab(item.id)}
            >
              <span aria-hidden>{item.icon}</span>
              <span>{t(`game.ai.tab.${item.id}`)}</span>
              {(item.id === "quiz" && pending.quiz) || (item.id === "lost" && pending.lost) ? (
                <i className="beda-ai-dot" aria-hidden />
              ) : null}
            </button>
          ))}
        </div>
        <div className="beda-ai-body-scroll" role="tabpanel" data-testid={`beda-ai-panel-${tab}`}>
          {ai.summary == null ? (
            ai.failed ? (
              <div className="beda-ai-empty">
                <p>{t("game.ai.loadFailed")}</p>
                <button type="button" className="beda-ai-cta" onClick={ai.reload}>
                  {t("game.ai.retry")}
                </button>
              </div>
            ) : (
              <p className="beda-ai-empty" role="status">
                {t("game.ai.loading")}
              </p>
            )
          ) : tab === "quiz" ? (
            <QuizPanel locale={locale} ai={ai} summary={ai.summary} />
          ) : tab === "lost" ? (
            <LostPanel locale={locale} summary={ai.summary} onFindItem={onFindItem} />
          ) : tab === "wash" ? (
            <WashPanel locale={locale} ai={ai} summary={ai.summary} />
          ) : (
            <FriendsPanel locale={locale} summary={ai.summary} />
          )}
        </div>
      </section>
    </div>
  );
}

function faceOf(summary: AiSummary, persona: AiPersona) {
  const companion = summary.companions[persona];
  return { gender: companion?.gender, look: companion?.look };
}

export function FriendshipNote({ friendship }: { friendship: AiFriendship | null }) {
  const t = useTranslations("mascot");
  if (!friendship) return null;
  return (
    <>
      {friendship.pointsAdded > 0 ? (
        <span className="beda-ai-xp" data-testid="beda-ai-xp">
          {t("game.ai.xp", { points: friendship.pointsAdded, name: friendship.name })}
        </span>
      ) : null}
      {friendship.leveledUp ? (
        <p className="beda-ai-levelup" role="status" data-testid="beda-ai-levelup">
          <span aria-hidden>🎉</span>
          {t("game.ai.levelUp", { name: friendship.name, level: friendship.newLevel ?? friendship.level })}
          {friendship.milestoneCoinsAwarded > 0 ? (
            <b>{t("game.giftXu", { coins: friendship.milestoneCoinsAwarded })}</b>
          ) : null}
        </p>
      ) : null}
    </>
  );
}

function ProblemLine({ code }: { code: string | null }) {
  const t = useTranslations("mascot");
  if (!code) return null;
  const known = ["already_answered", "session_expired", "session_not_found", "session_already_completed"];
  return (
    <p className="beda-buddy-error" role="alert" data-testid="beda-ai-error" data-code={code}>
      {t(`game.ai.error.${known.includes(code) ? code : "generic"}`)}
    </p>
  );
}

function QuizPanel({ locale, ai, summary }: { locale: string; ai: AiActivities; summary: AiSummary }) {
  const t = useTranslations("mascot");
  const quiz = summary.quiz;
  if (!quiz) return <p className="beda-ai-empty">{t("game.ai.quiz.none")}</p>;
  const host = quiz.hostPersona;
  return (
    <div className="beda-ai-quiz">
      <div className="beda-ai-host">
        {host ? <AiFace locale={locale} persona={host} {...faceOf(summary, host)} round /> : null}
        <div>
          <p className="beda-ai-host-name">
            {quiz.hostName}
            <AiBadge />
          </p>
          <p className="beda-ai-prompt">{quiz.prompt}</p>
        </div>
      </div>
      <div className="beda-ai-options">
        {quiz.options.map((option, index) => {
          const right = quiz.answered && quiz.correctIndex === index;
          const wrong = quiz.answered && quiz.selectedIndex === index && !right;
          return (
            <button
              key={option.id}
              type="button"
              className={right ? "is-right" : wrong ? "is-wrong" : undefined}
              data-testid={`beda-quiz-option-${index}`}
              data-picked={quiz.selectedIndex === index ? "1" : undefined}
              disabled={quiz.answered || ai.busy === "quiz"}
              onClick={() => void ai.answer(index)}
            >
              <span>{option.label}</span>
              {right ? <b aria-label={t("game.ai.quiz.right")}>✓</b> : wrong ? <b aria-label={t("game.ai.quiz.wrong")}>✗</b> : null}
            </button>
          );
        })}
      </div>
      {quiz.answered ? (
        <div className="beda-ai-result" data-testid="beda-quiz-result">
          <div className="beda-ai-result-head">
            <strong>{t(quiz.correct ? "game.ai.quiz.correct" : "game.ai.quiz.notQuite")}</strong>
            {quiz.coinsAwarded != null ? (
              <span className="beda-ai-reward" data-testid="beda-quiz-reward">
                <GameIcon name="coin" className="beda-ico-sm" />
                {t("game.giftXu", { coins: quiz.coinsAwarded })}
              </span>
            ) : null}
            <FriendshipNote friendship={ai.quizFriendship} />
          </div>
          <p>{quiz.explanation}</p>
          <small>{t("game.ai.quiz.tomorrow")}</small>
        </div>
      ) : null}
      <ProblemLine code={ai.problem?.action === "quiz" ? ai.problem.code : null} />
    </div>
  );
}

function LostPanel({ locale, summary, onFindItem }: { locale: string; summary: AiSummary; onFindItem: () => void }) {
  const t = useTranslations("mascot");
  const item: AiLostItem | null = summary.lostItem;
  if (!item) return <p className="beda-ai-empty">{t("game.ai.lost.none")}</p>;
  const owner = item.ownerPersona;
  return (
    <div className="beda-ai-lost">
      <div className="beda-ai-lost-art">
        <img src={lostItemSrc(item.itemId)} alt="" />
        {owner ? <AiFace locale={locale} persona={owner} {...faceOf(summary, owner)} round /> : null}
      </div>
      {item.claimed ? (
        <p className="beda-ai-done" data-testid="beda-lost-done">
          {t("game.ai.lost.done", { item: item.itemName, name: item.ownerName })}
        </p>
      ) : (
        <>
          <h3>{t("game.ai.lost.title", { item: item.itemName, name: item.ownerName })}</h3>
          <p className="beda-ai-hint">
            <span aria-hidden>💡</span> {item.hint}
          </p>
          <button type="button" className="beda-ai-cta" data-testid="beda-lost-find" onClick={onFindItem}>
            {t("game.ai.lost.find")}
          </button>
        </>
      )}
    </div>
  );
}

function useNow(active: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, [active]);
  return now;
}

const RING = 2 * Math.PI * 52;

function WashPanel({ locale, ai, summary }: { locale: string; ai: AiActivities; summary: AiSummary }) {
  const t = useTranslations("mascot");
  const wash = ai.wash;
  const [persona, setPersona] = useState<AiPersona>("be_may");
  const now = useNow(wash.phase === "running");

  if (wash.phase === "running") {
    const { session } = wash;
    const elapsed = Math.max(0, Math.floor((now - wash.startedAt) / 1000));
    const left = Math.max(0, session.targetSeconds - elapsed);
    const blocked = wash.waitUntil != null && now < wash.waitUntil ? Math.ceil((wash.waitUntil - now) / 1000) : 0;
    const early = Math.max(blocked, session.minSeconds - elapsed);
    const line = [...session.coachingLines].reverse().find((item) => item.atSecond <= elapsed);
    const done = Math.min(1, elapsed / session.targetSeconds);
    return (
      <div className="beda-ai-wash is-running" data-testid="beda-wash-running">
        <div className="beda-ai-ring" role="timer" aria-label={t("game.ai.wash.left", { seconds: left })}>
          <svg viewBox="0 0 120 120" aria-hidden>
            <circle cx="60" cy="60" r="52" className="beda-ai-ring-track" />
            <circle
              cx="60"
              cy="60"
              r="52"
              className="beda-ai-ring-fill"
              strokeDasharray={RING}
              strokeDashoffset={RING * (1 - done)}
            />
          </svg>
          <AiFace locale={locale} persona={session.persona} {...faceOf(summary, session.persona)} round />
          <strong data-testid="beda-wash-left">{t("game.ai.wash.seconds", { seconds: left })}</strong>
        </div>
        <p className="beda-ai-coach" role="status" data-testid="beda-wash-coach">
          <b>{session.personaName}:</b> {line?.text ?? ""}
        </p>
        {wash.problem === "too_early" ? (
          <p className="beda-buddy-error" role="alert" data-testid="beda-ai-error" data-code="too_early">
            {t("game.ai.error.too_early", { seconds: Math.max(1, early) })}
          </p>
        ) : (
          <ProblemLine code={wash.problem} />
        )}
        <button
          type="button"
          className="beda-ai-cta"
          data-testid="beda-wash-complete"
          disabled={early > 0 || wash.sending}
          onClick={() => void ai.completeWash()}
        >
          {early > 0 ? t("game.ai.wash.wait", { seconds: early }) : t("game.ai.wash.complete")}
        </button>
        <button type="button" className="beda-ai-link" data-testid="beda-wash-cancel" onClick={ai.resetWash}>
          {t("game.ai.wash.stop")}
        </button>
      </div>
    );
  }

  if (wash.phase === "done") {
    const { result, session } = wash;
    return (
      <div className="beda-ai-wash is-done" data-testid="beda-wash-done">
        <AiFace locale={locale} persona={session.persona} {...faceOf(summary, session.persona)} round />
        <p className="beda-ai-coach">
          <b>{session.personaName}:</b> {result.replyMessage}
        </p>
        {result.coinsAwarded > 0 ? (
          <span className="beda-ai-reward" data-testid="beda-wash-reward">
            <GameIcon name="coin" className="beda-ico-sm" />
            {t("game.giftXu", { coins: result.coinsAwarded })}
          </span>
        ) : (
          <span className="beda-ai-reward is-muted" data-testid="beda-wash-reward">
            {t("game.ai.wash.already")}
          </span>
        )}
        <FriendshipNote friendship={result.friendship} />
        <button type="button" className="beda-ai-link" data-testid="beda-wash-again" onClick={ai.resetWash}>
          {t("game.ai.wash.again")}
        </button>
      </div>
    );
  }

  const busy = wash.phase === "starting";
  return (
    <div className="beda-ai-wash">
      <p className="beda-ai-intro">
        {summary.wash.dailyRewardClaimed
          ? t("game.ai.wash.introDone")
          : t("game.ai.wash.intro", { coins: summary.wash.rewardCoins })}
      </p>
      <div className="beda-ai-picker" role="radiogroup" aria-label={t("game.ai.wash.pick")}>
        {AI_PERSONAS.map((item) => (
          <button
            key={item}
            type="button"
            role="radio"
            aria-checked={persona === item}
            data-testid={`beda-wash-pick-${item}`}
            onClick={() => setPersona(item)}
          >
            <AiFace locale={locale} persona={item} {...faceOf(summary, item)} round />
            <span>{summary.companions[item]?.name ?? AI_PERSONA_NAMES[item]}</span>
          </button>
        ))}
      </div>
      <ProblemLine code={wash.phase === "idle" ? wash.problem : null} />
      <button
        type="button"
        className="beda-ai-cta"
        data-testid="beda-wash-start"
        disabled={busy}
        onClick={() => void ai.startWash(persona)}
      >
        {t("game.ai.wash.start")}
      </button>
    </div>
  );
}

function FriendsPanel({ locale, summary }: { locale: string; summary: AiSummary }) {
  const t = useTranslations("mascot");
  return (
    <ul className="beda-ai-friends" data-testid="beda-friend-book">
      {AI_PERSONAS.map((persona) => {
        const companion = summary.companions[persona];
        if (!companion) return null;
        const max = companion.level >= AI_MAX_LEVEL || companion.nextLevelPoints == null;
        const floor = companion.milestones.find((step) => step.level === companion.level)?.points ?? 0;
        const span = max ? 1 : Math.max(1, companion.nextLevelPoints! - floor);
        const pct = max ? 100 : Math.round(Math.min(1, Math.max(0, (companion.points - floor) / span)) * 100);
        return (
          <li key={persona} data-testid={`beda-book-${persona}`}>
            <div className="beda-ai-book-head">
              <AiFace locale={locale} persona={persona} gender={companion.gender} look={companion.look} />
              <div>
                <p className="beda-ai-host-name">
                  {companion.name}
                  <AiBadge />
                </p>
                <p className="beda-ai-level">{t("game.ai.book.level", { level: companion.level, max: AI_MAX_LEVEL })}</p>
                <div
                  className="beda-ai-bar"
                  role="progressbar"
                  aria-label={t("game.ai.book.progress", { name: companion.name })}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={pct}
                >
                  <i style={{ width: `${pct}%` }} />
                </div>
                <p className="beda-ai-points">
                  <span>
                    {max
                      ? t("game.ai.book.max")
                      : t("game.ai.book.points", { points: companion.points, next: companion.nextLevelPoints! })}
                  </span>
                  <span>
                    {t("game.ai.book.today", { points: companion.dailyPoints, cap: companion.dailyPointsCap })}
                  </span>
                </p>
              </div>
            </div>
            <ul className="beda-ai-milestones">
              {companion.milestones.map((step) => (
                <Milestone key={step.level} unlocked={step.unlocked}>
                  {t("game.ai.book.milestone", { level: step.level, coins: step.coins })}
                </Milestone>
              ))}
            </ul>
            {companion.todayStory ? (
              <blockquote>
                <small>{t("game.ai.book.story")}</small>
                {companion.todayStory}
              </blockquote>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

function Milestone({ unlocked, children }: { unlocked: boolean; children: ReactNode }) {
  return (
    <li className={unlocked ? "is-unlocked" : undefined} data-unlocked={unlocked ? "1" : "0"}>
      {unlocked ? <span aria-hidden>✓</span> : <span aria-hidden>🔒</span>}
      {children}
    </li>
  );
}
