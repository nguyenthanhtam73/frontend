"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";

import { BeDaFigure } from "@/components/mascot/be-da-figure";
import { AiBadge } from "@/components/mascot/game/be-da-ai-badge";
import {
  AI_PERSONAS,
  AI_PERSONA_GENDERS,
  AI_PERSONA_NAMES,
  AI_PERSONA_PORTRAITS,
  companionView,
  type AiPersona,
} from "@/lib/mascot/game/companion";
import { gameDress } from "@/lib/mascot/game/look";
import type { AiBuddyProblem, SpaAiBuddy } from "@/lib/mascot/game/spa-room-api";

const PROBLEM_MS = 6000;

/** Refusals that another try in the same sheet cannot fix. */
const CLOSES_PICKER: ReadonlySet<AiBuddyProblem> = new Set([
  "ai_buddy_exists",
  "room_full",
  "room_ended",
  "room_not_found",
  "not_a_member",
]);

/**
 * The room's one AI companion: «Rủ bạn AI» and its persona picker, or the
 * companion's chip with «Mời bạn AI về».
 */
export function BeDaAiBuddy({
  locale,
  buddy,
  canInvite,
  onAdd,
  onRemove,
}: {
  locale: string;
  buddy: SpaAiBuddy | null;
  /** A free seat in a live room and no companion yet. */
  canInvite: boolean;
  onAdd: (persona: AiPersona) => Promise<AiBuddyProblem | null>;
  onRemove: () => Promise<AiBuddyProblem | null>;
}) {
  const t = useTranslations("mascot");
  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState<AiPersona | "remove" | null>(null);
  const busyRef = useRef(false);
  const [problem, setProblem] = useState<AiBuddyProblem | null>(null);
  const [ended, setEnded] = useState(false);
  const open = picking && canInvite && !buddy && !ended;

  useEffect(() => {
    if (!problem) return;
    const timer = window.setTimeout(() => setProblem(null), PROBLEM_MS);
    return () => window.clearTimeout(timer);
  }, [problem]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPicking(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  async function run(what: AiPersona | "remove", call: () => Promise<AiBuddyProblem | null>) {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(what);
    setProblem(null);
    const result = await call().catch((): AiBuddyProblem => "generic");
    busyRef.current = false;
    setBusy(null);
    setProblem(result);
    if (result === "room_ended") setEnded(true);
    if (!result || CLOSES_PICKER.has(result)) setPicking(false);
  }

  const problemLine = problem ? (
    <p className="beda-buddy-error" role="alert" data-testid="beda-buddy-error" data-code={problem}>
      {t(`game.aiBuddyError.${problem}`)}
    </p>
  ) : null;

  return (
    <>
      <div className="beda-spa-buddy">
        {buddy ? (
          <div className="beda-buddy-chip" data-testid="beda-buddy-chip">
            <span className="beda-buddy-name">
              {buddy.nickname}
              <AiBadge />
            </span>
            <button
              type="button"
              data-testid="beda-buddy-remove"
              disabled={busy != null}
              onClick={() => void run("remove", onRemove)}
            >
              {t(busy === "remove" ? "game.aiBuddyLeaving" : "game.aiBuddyRemove")}
            </button>
          </div>
        ) : canInvite && !ended ? (
          <button
            type="button"
            className="beda-buddy-invite"
            data-testid="beda-buddy-invite"
            aria-haspopup="dialog"
            aria-expanded={open}
            onClick={() => {
              setProblem(null);
              setPicking(true);
            }}
          >
            <span aria-hidden>✨</span>
            {t("game.aiBuddyInvite")}
          </button>
        ) : null}
        {open ? null : problemLine}
      </div>
      {open ? (
        <div className="beda-buddy-picker" data-testid="beda-buddy-picker">
          <button
            type="button"
            className="beda-buddy-shade"
            aria-label={t("game.aiBuddyClose")}
            onClick={() => setPicking(false)}
          />
          <section role="dialog" aria-modal="true" aria-label={t("game.aiBuddyPick")}>
            <header>
              <h2>
                {t("game.aiBuddyPick")}
                <AiBadge />
              </h2>
              <button type="button" aria-label={t("game.aiBuddyClose")} onClick={() => setPicking(false)}>
                ×
              </button>
            </header>
            <p className="beda-buddy-note">{t("game.aiBuddyNote")}</p>
            <div className="beda-buddy-grid">
              {AI_PERSONAS.map((persona) => (
                <button
                  key={persona}
                  type="button"
                  data-testid={`beda-buddy-${persona}`}
                  disabled={busy != null}
                  aria-busy={busy === persona}
                  onClick={() => void run(persona, () => onAdd(persona))}
                >
                  <span className="beda-buddy-face" aria-hidden>
                    <BeDaFigure
                      view={companionView(AI_PERSONA_GENDERS[persona])}
                      locale={locale}
                      dress={gameDress(AI_PERSONA_PORTRAITS[persona])}
                      crowd
                    />
                  </span>
                  <span>{busy === persona ? t("game.aiBuddyJoining") : AI_PERSONA_NAMES[persona]}</span>
                </button>
              ))}
            </div>
            {problemLine}
          </section>
        </div>
      ) : null}
    </>
  );
}
