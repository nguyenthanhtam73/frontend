"use client";

import { useTranslations } from "next-intl";

import { IconBack } from "@/components/mascot/game/icons";
import { cn } from "@/lib/utils";

/** Leaves the game for the DaDiary app. `/dashboard` redirects to the daily home. */
export function DaDiaryExit({ href, className }: { href: string; className?: string }) {
  const t = useTranslations("mascot");
  return (
    <a className={cn("beda-back beda-exit", className)} href={href} data-testid="beda-dadiary-exit" aria-label={t("game.exit")}>
      <IconBack />
      <span className="beda-exit-short">DaDiary</span>
      <span className="beda-exit-long">{t("game.exit")}</span>
    </a>
  );
}
