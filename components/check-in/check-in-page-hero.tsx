"use client";

import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { isNeverCheckedInCheckIn } from "@/lib/check-in/d0-form";
import { useStreak } from "@/lib/hooks/use-streak";

/**
 * Page hero — short subtitle only (no step tiles) so photo controls stay near the top.
 */
export function CheckInPageHero({
  part = "full",
}: {
  part?: "full" | "title" | "details";
}) {
  const t = useTranslations("checkIn");
  const streakQuery = useStreak();
  const neverCheckedIn = isNeverCheckedInCheckIn({ streak: streakQuery.data });
  const subtitle = neverCheckedIn ? t("d0PageSub") : t("pageSub");

  const title = (
    <header className="mb-3 max-w-2xl space-y-1 sm:mb-6 sm:space-y-2">
      <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground sm:text-xs sm:tracking-[0.2em]">
        {t("sectionEyebrow")}
      </p>
      <h1 className="text-xl font-semibold leading-tight tracking-tight sm:text-4xl">
        {t("pageTitle")}
      </h1>
    </header>
  );

  const details = (
    <p className="max-w-2xl text-sm leading-snug text-muted-foreground sm:text-base sm:leading-relaxed">
      {subtitle}
    </p>
  );

  if (part === "title") return <CheckInTitle title={title} />;
  if (part === "details") return details;
  return (
    <>
      <CheckInTitle title={title} />
      {details}
    </>
  );
}

function CheckInTitle({ title }: { title: ReactNode }) {
  return title;
}