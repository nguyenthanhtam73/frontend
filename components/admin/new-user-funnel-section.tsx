"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { adminFunnelLoadError } from "@/lib/admin/funnel-stats";
import {
  barWidthPercent,
  biggestFunnelDropStepIndex,
  isNewUserFunnelEmpty,
  NEW_USER_FUNNEL_DAY_OPTIONS,
  newUserFunnelSourceLabel,
  formatFunnelPercentOneDecimal,
  pctOfSignups,
  type NewUserFunnelDays,
} from "@/lib/admin/new-user-funnel";
import {
  adminNewUserFunnelQueryKey,
  fetchAdminNewUserFunnel,
} from "@/lib/api/admin-new-user-funnel";
import type { AdminNewUserFunnelStats } from "@/lib/types/admin-new-user-funnel";
import { cn } from "@/lib/utils";

export function NewUserFunnelSection() {
  const t = useTranslations("adminFunnel.newUserFunnel");
  const tUsers = useTranslations("adminUsers");
  const formatter = useFormatter();
  const [days, setDays] = useState<NewUserFunnelDays>(NEW_USER_FUNNEL_DAY_OPTIONS[0]);

  const { data, error, isFetching, isPlaceholderData, refetch } = useQuery({
    queryKey: adminNewUserFunnelQueryKey(days),
    queryFn: () => fetchAdminNewUserFunnel(days),
    retry: false,
    placeholderData: keepPreviousData,
    refetchInterval: (query) => (query.state.status === "error" ? false : 60_000),
  });

  let body: ReactNode;
  if (data) {
    body = (
      <div
        className={cn(isPlaceholderData && "opacity-50")}
        aria-busy={isPlaceholderData}
        data-testid="new-user-funnel-body"
      >
        {isNewUserFunnelEmpty(data) ? (
          <Notice testId="new-user-funnel-empty">{t("empty")}</Notice>
        ) : (
          <NewUserFunnelReport stats={data} />
        )}
      </div>
    );
  } else if (error) {
    const kind = adminFunnelLoadError(error);
    body = (
      <Notice testId="new-user-funnel-error">
        <span role="alert">
          {kind === "auth"
            ? tUsers("needAuth")
            : kind === "forbidden"
              ? tUsers("forbidden")
              : error instanceof Error && error.message === "not_found"
                ? t("notAvailable")
                : t("loadError")}
        </span>
        <Button
          type="button"
          variant="outline"
          className="min-h-11"
          data-testid="new-user-funnel-retry"
          onClick={() => void refetch()}
        >
          {t("retry")}
        </Button>
      </Notice>
    );
  } else {
    body = (
      <div className="space-y-3" data-testid="new-user-funnel-loading" aria-busy="true">
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  return (
    <section
      className="space-y-3"
      aria-labelledby="new-user-funnel-title"
      data-testid="new-user-funnel-section"
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1">
          <h2 id="new-user-funnel-title" className="text-lg font-semibold tracking-tight">
            {t("title")}
          </h2>
          <p className="text-xs text-muted-foreground">{t("hint")}</p>
        </div>
        <div role="group" aria-label={t("range")} className="flex gap-1">
          {NEW_USER_FUNNEL_DAY_OPTIONS.map((option) => (
            <Button
              key={option}
              type="button"
              variant={option === days ? "default" : "outline"}
              className="min-h-11 min-w-11 px-4"
              aria-pressed={option === days}
              data-testid={`new-user-funnel-days-${option}`}
              onClick={() => setDays(option)}
            >
              {t("days", { count: option })}
            </Button>
          ))}
        </div>
      </div>
      <Card className="border-border/70">
        <CardContent className="space-y-4 pt-6">{body}</CardContent>
      </Card>
      {data ? (
        <p className="flex items-center gap-2 text-xs text-muted-foreground">
          {t("asOf", {
            time: formatter.dateTime(new Date(data.as_of), {
              dateStyle: "short",
              timeStyle: "short",
            }),
          })}
          {isFetching ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : null}
        </p>
      ) : null}
    </section>
  );
}

function NewUserFunnelReport({ stats }: { stats: AdminNewUserFunnelStats }) {
  const t = useTranslations("adminFunnel.newUserFunnel");
  const formatter = useFormatter();
  const dropIndex = biggestFunnelDropStepIndex(stats.steps);
  const cohort = stats.cohort;
  const stepHeaders = stats.steps.map((s) => s.label_vi);
  const formatPct = (value: number) =>
    formatFunnelPercentOneDecimal(
      (n) => formatter.number(n, { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
      value,
    );

  return (
    <div className="space-y-4" data-testid="new-user-funnel-report">
      <div className="space-y-3" role="list" aria-label={t("stepsAria")}>
        {stats.steps.map((step, index) => {
          const width = barWidthPercent(step.count, cohort);
          const ofSignups = pctOfSignups(step.count, cohort);
          const isDrop = dropIndex === index;
          return (
            <div
              key={step.key}
              role="listitem"
              className={cn(
                "rounded-xl border border-border/70 p-3",
                isDrop && "border-amber-500/80 bg-amber-500/10 dark:border-amber-400/70 dark:bg-amber-500/15",
              )}
              data-testid={`funnel-step-${step.key}`}
              data-biggest-drop={isDrop ? "true" : undefined}
            >
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-medium">{step.label_vi}</p>
                {isDrop ? (
                  <span
                    className="rounded-full bg-amber-600 px-2 py-0.5 text-xs font-medium text-white dark:bg-amber-500"
                    data-testid="funnel-biggest-drop-badge"
                  >
                    {t("biggestDrop")}
                  </span>
                ) : null}
              </div>
              <div className="h-3 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-primary transition-[width]"
                  style={{ width: `${width}%` }}
                  data-testid={`funnel-bar-${step.key}`}
                />
              </div>
              <p className="mt-2 text-sm text-muted-foreground">
                <span className="font-medium text-foreground tabular-nums">
                  {formatter.number(step.count)}
                </span>{" "}
                {t("people")}
                {index > 0 && step.pct_from_previous != null ? (
                  <>
                    {" · "}
                    {t("keptFromPrevious", { pct: formatPct(step.pct_from_previous) })}
                  </>
                ) : null}
                {ofSignups != null ? (
                  <>
                    {" · "}
                    {t("ofSignups", { pct: formatPct(ofSignups) })}
                  </>
                ) : null}
              </p>
            </div>
          );
        })}
      </div>

      <ul className="space-y-1 text-xs text-muted-foreground" data-testid="new-user-funnel-notes">
        <li>
          {t("noteMaturedSecond", {
            count: formatter.number(stats.matured_for_second),
          })}
        </li>
        <li>
          {t("noteOnboardingSkipped", {
            count: formatter.number(stats.onboarding_skipped),
          })}
        </li>
        <li>
          {t("noteExcluded", {
            test: formatter.number(stats.excluded.test),
            staff: formatter.number(stats.excluded.staff),
          })}
        </li>
      </ul>

      {stats.by_source.length > 0 ? (
        <div className="-mx-1 overflow-x-auto px-1" data-testid="new-user-funnel-by-source">
          <table className="w-full min-w-[36rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b text-xs uppercase tracking-wide text-muted-foreground">
                <th className="sticky left-0 z-[1] bg-card px-2 py-2 font-medium whitespace-nowrap">
                  {t("colSource")}
                </th>
                {stepHeaders.map((label) => (
                  <th
                    key={label}
                    className="px-2 py-2 text-right font-medium whitespace-nowrap"
                  >
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {stats.by_source.map((row) => (
                <tr key={row.source} className="border-b border-border/50">
                  <td className="sticky left-0 z-[1] bg-card px-2 py-2.5 font-medium whitespace-nowrap">
                    {newUserFunnelSourceLabel(row.source)}
                  </td>
                  {row.steps.map((cell) => (
                    <td
                      key={`${row.source}-${cell.key}`}
                      className="px-2 py-2.5 text-right tabular-nums whitespace-nowrap"
                    >
                      {formatter.number(cell.count)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
}

function Notice({
  children,
  testId,
}: {
  children: ReactNode;
  testId: string;
}) {
  return (
    <div
      className="flex flex-col items-start gap-3 py-2 text-sm text-muted-foreground"
      data-testid={testId}
    >
      {children}
    </div>
  );
}