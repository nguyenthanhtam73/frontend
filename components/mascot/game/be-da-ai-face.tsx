"use client";

import { BeDaFigure } from "@/components/mascot/be-da-figure";
import {
  AI_PERSONA_GENDERS,
  AI_PERSONA_PORTRAITS,
  companionView,
  type AiPersona,
  type CompanionGender,
} from "@/lib/mascot/game/companion";
import { gameDress, type GameLook } from "@/lib/mascot/game/look";
import { cn } from "@/lib/utils";

/** A companion in today's look, drawn small. `round` crops to the face. */
export function AiFace({
  locale,
  persona,
  gender = AI_PERSONA_GENDERS[persona],
  look = AI_PERSONA_PORTRAITS[persona],
  round = false,
  className,
}: {
  locale: string;
  persona: AiPersona;
  gender?: CompanionGender;
  look?: GameLook;
  round?: boolean;
  className?: string;
}) {
  return (
    <span className={cn(round ? "beda-buddy-face" : "beda-ai-body", className)} data-persona={persona} aria-hidden>
      <BeDaFigure view={companionView(gender)} locale={locale} dress={gameDress(look)} imageLoading="lazy" crowd />
    </span>
  );
}
