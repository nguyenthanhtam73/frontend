"use client";

import { type ReactNode } from "react";
import { useTranslations } from "next-intl";

import { AiBadge } from "@/components/mascot/game/be-da-ai-badge";
import { GameIcon } from "@/components/mascot/game/icons";

export type FriendCardAction = "wave" | "heart" | "outfit" | "cheer" | "poke";

/** Companions take all five gestures. Three over two, so no label wraps on a phone. */
const BOT_ACTIONS = [
  { kind: "wave", icon: "wave", label: "game.wave", className: "beda-action is-wave" },
  { kind: "heart", icon: "heart", label: "game.heart", className: "beda-action" },
  { kind: "cheer", icon: "cheer", label: "game.cheer", className: "beda-action is-cheer" },
  { kind: "poke", icon: "poke", label: "game.pokeBot", className: "beda-action is-poke" },
  { kind: "outfit", icon: "outfit", label: "game.outfit", className: "beda-action" },
] as const;

export function BeDaFriendCard({
  nickname,
  onClose,
  onAction,
  extraActions,
  badges,
  bot = false,
}: {
  nickname: string;
  onClose: () => void;
  onAction: (kind: FriendCardAction) => void;
  extraActions?: ReactNode;
  /** Weekly crown and streak, under the name. */
  badges?: ReactNode;
  /** An AI companion: badge, five gestures. */
  bot?: boolean;
}) {
  const t = useTranslations("mascot");

  return (
    <div
      className="beda-actions beda-card beda-friend-card"
      data-testid="beda-actions"
      role="group"
      aria-label={nickname}
    >
      <div className="beda-friend-card-head">
        {bot ? (
          <div className="beda-friend-card-title">
            <p className="beda-card-name">
              <span>{nickname}</span>
              <AiBadge />
            </p>
            <p className="beda-friend-card-sub">{t("game.aiCompanion")}</p>
          </div>
        ) : (
          <p className="beda-card-name">{nickname}</p>
        )}
        <button
          type="button"
          className="beda-friend-card-close"
          data-testid="beda-friend-card-close"
          aria-label={t("game.friendCardClose")}
          onClick={onClose}
        >
          ×
        </button>
      </div>
      {badges}
      {bot ? (
        <div className="beda-action-row is-bot" data-testid="beda-bot-actions">
          {BOT_ACTIONS.map((action) => (
            <button
              key={action.kind}
              type="button"
              className={action.className}
              data-testid={`beda-friend-${action.kind}`}
              onClick={() => onAction(action.kind)}
            >
              <GameIcon name={action.icon} />
              {t(action.label)}
            </button>
          ))}
        </div>
      ) : (
        <div className="beda-action-row is-primary">
          <button type="button" className="beda-action is-wave" data-testid="beda-friend-wave" onClick={() => onAction("wave")}>
            <GameIcon name="wave" />
            {t("game.wave")}
          </button>
          <button type="button" className="beda-action" data-testid="beda-friend-heart" onClick={() => onAction("heart")}>
            <GameIcon name="heart" />
            {t("game.heart")}
          </button>
          <button type="button" className="beda-action" data-testid="beda-friend-outfit" onClick={() => onAction("outfit")}>
            <GameIcon name="outfit" />
            {t("game.outfit")}
          </button>
        </div>
      )}
      {extraActions}
    </div>
  );
}