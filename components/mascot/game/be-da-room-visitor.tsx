"use client";

import { useTranslations } from "next-intl";

import { AiBadge } from "@/components/mascot/game/be-da-ai-badge";
import { AiFace } from "@/components/mascot/game/be-da-ai-face";
import type { AiRoomVisitor } from "@/lib/mascot/game/ai-activities-api";

/** Today's companion dropping by the private room. */
export function BeDaRoomVisitor({
  locale,
  visitor,
  busy,
  onGreet,
}: {
  locale: string;
  visitor: AiRoomVisitor;
  busy: boolean;
  onGreet: () => void;
}) {
  const t = useTranslations("mascot");
  const line = (visitor.greetedToday && visitor.replyMessage) || visitor.greeting;
  return (
    <div className="beda-visitor" data-testid="beda-visitor" data-persona={visitor.persona} data-gender={visitor.gender}>
      {line ? (
        <p className="beda-visitor-bubble" role="status" data-testid="beda-visitor-bubble">
          {line}
        </p>
      ) : null}
      <AiFace locale={locale} persona={visitor.persona} gender={visitor.gender} look={visitor.look} className="beda-visitor-body" />
      <span className="beda-visitor-name">
        {visitor.name}
        <AiBadge />
      </span>
      {visitor.greetedToday ? null : (
        <button type="button" className="beda-visitor-greet" data-testid="beda-visitor-greet" disabled={busy} onClick={onGreet}>
          {t("game.ai.visitor.greet", { name: visitor.name })}
        </button>
      )}
    </div>
  );
}
