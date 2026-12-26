"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";

import { BeDaFigure } from "@/components/mascot/be-da-figure";
import { GameIcon } from "@/components/mascot/game/icons";
import type { LobbyInvitePanel } from "@/components/mascot/game/use-lobby-invites";
import { lobbyNeutralView } from "@/lib/mascot/game/lobby";
import {
  secondsLeft,
  type IncomingInvite,
  type InviteButtonState,
  type InviteNotice,
} from "@/lib/mascot/game/lobby-invite";
import { lobbyLook } from "@/lib/mascot/game/lobby-live";
import { gameDress } from "@/lib/mascot/game/look";

const FADE_MS = 360;

export function LobbyInviteButton({ state, onInvite }: { state: InviteButtonState; onInvite: () => void }) {
  const t = useTranslations("mascot");
  const label =
    state.kind === "sending"
      ? t("game.invite.sending")
      : state.kind === "sent"
        ? t("game.invite.pending", { seconds: state.seconds })
        : state.kind === "wait"
          ? t("game.invite.again", { seconds: state.seconds })
          : t("game.invite.action");
  return (
    <div className="beda-action-row is-invite">
      <button
        type="button"
        className="beda-action is-invite"
        data-testid="beda-friend-invite"
        data-state={state.kind}
        disabled={state.kind !== "idle"}
        onClick={onInvite}
      >
        <GameIcon name={state.kind === "sent" ? "check" : "door"} />
        {label}
      </button>
    </div>
  );
}

/** The invite card and the invite notices, stacked under the HUD so neither covers a control. */
export function LobbyInviteStack({
  panel,
  locale,
  creatingRoom = false,
  onCreateRoom,
}: {
  panel: LobbyInvitePanel;
  locale: string;
  creatingRoom?: boolean;
  onCreateRoom?: () => void;
}) {
  const { incoming, notice } = panel;
  if (!incoming && !notice) return null;
  return (
    <div className="beda-invite-stack" data-testid="beda-invite-stack">
      {incoming ? <InviteCard key={incoming.inviteId} invite={incoming} panel={panel} locale={locale} /> : null}
      {notice ? (
        <InviteNoticeLine
          key={notice.id}
          notice={notice}
          creatingRoom={creatingRoom}
          onCreateRoom={
            onCreateRoom
              ? () => {
                  panel.dismissNotice();
                  onCreateRoom();
                }
              : undefined
          }
          onDismiss={panel.dismissNotice}
        />
      ) : null}
    </div>
  );
}

function InviteCard({ invite, panel, locale }: { invite: IncomingInvite; panel: LobbyInvitePanel; locale: string }) {
  const t = useTranslations("mascot");
  const { person, replying } = invite;
  const base = lobbyNeutralView();
  const view = person.gender === "male" ? { ...base, gender: "male" as const } : base;
  const dress = gameDress(lobbyLook(person.outfit, person.hair, person.accessory));
  // A card can mount partway through its life, after an earlier invite leaves the queue.
  const [elapsed] = useState(() => Math.max(0, invite.totalMs - (invite.expiresAt - Date.now())));
  const timing = { animationDuration: `${invite.totalMs}ms`, animationDelay: `-${elapsed}ms` };
  const fadeDelay = Math.max(0, invite.totalMs - elapsed - FADE_MS);
  return (
    <div
      className={replying ? "beda-invite-pop is-replying" : "beda-invite-pop"}
      role="dialog"
      aria-labelledby="beda-invite-title"
      data-testid="beda-invite-received"
      style={replying ? undefined : { ["--beda-invite-fade" as string]: `${fadeDelay}ms` }}
    >
      <div className="beda-invite-pop-head">
        <div className="beda-invite-avatar" data-testid="beda-invite-avatar" aria-hidden>
          <BeDaFigure view={view} locale={locale} dress={dress} crowd className="w-full" />
        </div>
        <div className="beda-invite-copy">
          <p id="beda-invite-title" className="beda-invite-title" aria-live="polite">
            {t.rich("game.invite.cardTitle", {
              name: person.nickname,
              b: (chunks) => <strong>{chunks}</strong>,
            })}
          </p>
          <p className="beda-invite-sub">
            {t("game.invite.cardHint", { seconds: secondsLeft(invite.expiresAt, panel.now) })}
          </p>
        </div>
      </div>
      <div className="beda-invite-actions">
        <button
          type="button"
          className="beda-invite-decline"
          data-testid="beda-invite-decline"
          disabled={replying}
          onClick={() => panel.reply(invite.inviteId, "decline")}
        >
          {t("game.invite.decline")}
        </button>
        <button
          type="button"
          className="beda-invite-accept"
          data-testid="beda-invite-accept"
          disabled={replying}
          onClick={() => panel.reply(invite.inviteId, "accept")}
        >
          {replying ? t("game.invite.joining") : t("game.invite.accept")}
        </button>
      </div>
      <span className="beda-invite-timer" aria-hidden>
        <i style={timing} />
      </span>
    </div>
  );
}

function useNoticeText(notice: InviteNotice): string {
  const t = useTranslations("mascot");
  const name = notice.name ?? "";
  const seconds = notice.seconds ?? 0;
  switch (notice.kind) {
    case "sent":
      return t("game.invite.notice.sent", { name });
    case "accepted":
      return t("game.invite.notice.accepted", { name });
    case "declined":
      return t("game.invite.notice.declined", { name });
    case "no_active_room":
      return t("game.invite.notice.noActiveRoom");
    case "room_ended":
      return t("game.invite.notice.roomEnded");
    case "room_full":
      return t("game.invite.notice.roomFull");
    case "target_in_room":
      return t("game.invite.notice.targetInRoom");
    case "already_in_same_room":
      return t("game.invite.notice.sameRoom");
    case "invite_cooldown":
      return t("game.invite.notice.cooldown", { seconds });
    case "invite_rate_limited":
      return seconds > 0 ? t("game.invite.notice.rateLimited", { seconds }) : t("game.invite.notice.rateLimitedSoon");
    case "unknown_target":
      return t("game.invite.notice.unknownTarget");
    case "unavailable":
      return t("game.invite.notice.unavailable");
    case "inviter_left":
      return t("game.invite.notice.inviterLeft", { name });
    case "reply_expired":
      return t("game.invite.notice.replyExpired");
    case "reply_room_full":
      return t("game.invite.notice.replyRoomFull");
    case "reply_room_ended":
      return t("game.invite.notice.replyRoomEnded");
    case "reply_already_in_room":
      return t("game.invite.notice.replyAlreadyInRoom");
    case "reply_room_not_found":
      return t("game.invite.notice.replyRoomNotFound");
    case "reply_unavailable":
      return t("game.invite.notice.replyUnavailable");
    case "reply_retry":
      return t("game.invite.notice.replyRetry");
  }
}

function InviteNoticeLine({
  notice,
  creatingRoom,
  onCreateRoom,
  onDismiss,
}: {
  notice: InviteNotice;
  creatingRoom: boolean;
  onCreateRoom?: () => void;
  onDismiss: () => void;
}) {
  const t = useTranslations("mascot");
  const text = useNoticeText(notice);
  const needsRoom = notice.kind === "no_active_room" || notice.kind === "room_ended";
  return (
    <div className="beda-invite-note" data-testid="beda-invite-notice" data-kind={notice.kind}>
      <p role="status">{text}</p>
      <button
        type="button"
        className="beda-invite-note-x"
        data-testid="beda-invite-notice-close"
        aria-label={t("game.invite.close")}
        onClick={onDismiss}
      >
        ×
      </button>
      {needsRoom && onCreateRoom ? (
        <button
          type="button"
          className="beda-invite-note-action"
          data-testid="beda-invite-create"
          disabled={creatingRoom}
          onClick={onCreateRoom}
        >
          {t("game.invite.create")}
        </button>
      ) : null}
    </div>
  );
}
