"use client";

import { type ReactNode } from "react";
import { useTranslations } from "next-intl";

import { GameIcon } from "@/components/mascot/game/icons";

export type FriendCardAction = "wave" | "heart" | "outfit";

export function BeDaFriendCard({
  nickname,
  onClose,
  onAction,
  extraActions,
}: {
  nickname: string;
  onClose: () => void;
  onAction: (kind: FriendCardAction) => void;
  extraActions?: ReactNode;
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
        <p className="beda-card-name">{nickname}</p>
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
      {extraActions}
    </div>
  );
}