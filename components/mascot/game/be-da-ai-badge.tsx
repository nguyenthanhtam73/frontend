"use client";

import { useTranslations } from "next-intl";

export function AiBadge() {
  const t = useTranslations("mascot");
  return (
    <span className="beda-ai-badge" data-testid="beda-ai-badge" title={t("game.aiCompanion")}>
      AI
    </span>
  );
}
