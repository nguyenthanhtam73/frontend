"use client";

import { useQuery } from "@tanstack/react-query";
import { useFormatter, useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { adminFunnelLoadError } from "@/lib/admin/funnel-stats";
import {
  heatLevel,
  RETENTION_DAYS,
  RETENTION_MODES,
  RETENTION_WEEKS,
  retentionValue,
  type RetentionMode,
} from "@/lib/admin/retention-stats";
import { isTrafficSourceGroup } from "@/lib/admin/traffic-stats";
import { adminRetentionStatsQueryKey, fetchAdminRetentionStats } from "@/lib/api/admin-retention";
import type { AdminRetentionStats, AdminRetentionWindow } from "@/lib/types/admin-retention";
import { cn } from "@/lib/utils";

/**
 * Account retention on `/admin/funnel`. It renders nothing while the backend
 * has no report (404). Mount it only for an admin.
 */
export function RetentionStatsSection() {
  const t = useTranslations("adminFunnel");
  const tUsers = useTranslations("adminUsers");
  const formatter = useFormatter();
  const [mode, setMode] = useState<RetentionMode>(RETENTION_MODES[0]);

  // No polling: the numbers move once a day and the report scans every account.
  const { data, error, refetch } = useQuery({
    queryKey: adminRetentionStatsQueryKey(),
    queryFn: fetchAdminRetentionStats,
    retry: false,
    staleTime: 5 * 60_000,
  });

  if (!data && error?.message === "not_found") return null;

  let body: ReactNode;
  if (data) {
    body =
      data.accounts.included === 0 ? (
        <Notice testId="retention-empty">{t("retention.empty")}</Notice>
      ) : (
        <RetentionReport stats={data} mode={mode} />
      );
  } else if (error) {
    const kind = adminFunnelLoadError(error);
    body = (
      <Notice testId="retention-error">
        <span role="alert">
          {kind === "auth"
            ? tUsers("needAuth")
            : kind === "forbidden"
              ? tUsers("forbidden")
              : t("retention.loadError")}
        </span>
        <Button
          type="button"
          variant="outline"
          className="min-h-10"
          data-testid="retention-retry"
          onClick={() => void refetch()}
        >
          {t("retention.retry")}
        </Button>
      </Notice>
    );
  } else {
    body = (
      <div className="space-y-3" data-testid="retention-loading" aria-busy="true">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {RETENTION_DAYS.map((day) => (
            <Skeleton key={day} className="h-24 w-full rounded-xl" />
          ))}
        </div>
        <Skeleton className="h-56 w-full rounded-xl" />
      </div>
    );
  }

  return (
    <section className="space-y-3" aria-labelledby="retention-stats-title">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1">
          <h2 id="retention-stats-title" className="text-lg font-semibold tracking-tight">
            {t("retention.title")}
          </h2>
          {data ? (
            <p className="text-xs text-muted-foreground">
              {t("retention.accounts", { count: data.accounts.included })}
              {" · "}
              {t("asOf", {
                time: formatter.dateTime(new Date(data.as_of), {
                  dateStyle: "short",
                  timeStyle: "short",
                }),
              })}
            </p>
          ) : null}
        </div>
        <div role="group" aria-label={t("retention.mode")} className="flex gap-1">
          {RETENTION_MODES.map((option) => (
            <Button
              key={option}
              type="button"
              variant={option === mode ? "default" : "outline"}
              className="min-h-10 px-4"
              aria-pressed={option === mode}
              data-testid={`retention-mode-${option}`}
              onClick={() => setMode(option)}
            >
              {t(`retention.${option}`)}
            </Button>
          ))}
        </div>
      </div>
      {body}
    </section>
  );
}

function RetentionReport({ stats, mode }: { stats: AdminRetentionStats; mode: RetentionMode }) {
  const t = useTranslations("adminFunnel.retention");
  const tSources = useTranslations("adminFunnel.traffic.sources");
  const formatter = useFormatter();
  const percent = (rate: number) =>
    formatter.number(rate / 100, { style: "percent", maximumFractionDigits: 1 });

  const cohortRows = stats.weekly_cohorts.map((cohort) => ({
    key: cohort.week_start,
    // `vi` formats a day and month alone as "21-12".
    label: cohort.week_start.slice(5).split("-").reverse().join("/"),
    accounts: cohort.accounts,
    windows: cohort.windows,
  }));
  const sourceRows = stats.by_source
    .filter((row) => row.accounts > 0)
    .map((row) => ({
      key: row.source_group,
      label: isTrafficSourceGroup(row.source_group)
        ? tSources(row.source_group)
        : row.source_group,
      accounts: row.accounts,
      windows: row.windows,
    }));

  return (
    <div className="space-y-3" data-testid="retention-report">
      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {RETENTION_DAYS.map((day) => {
          const value = retentionValue(stats.overall, day, mode);
          const pending = stats.accounts.included - value.eligible;
          return (
            <div
              key={day}
              className="rounded-xl border border-border/70 bg-card px-3 py-2.5"
              data-testid={`retention-card-${day}`}
            >
              <dt className="text-xs font-medium text-muted-foreground">
                {t(mode === "exact" ? "dayExact" : "dayWithin", { day })}
              </dt>
              <dd>
                <p
                  className={cn(
                    "text-2xl font-semibold tracking-tight tabular-nums",
                    value.rate === null && "text-muted-foreground",
                  )}
                >
                  {value.rate === null ? "—" : percent(value.rate)}
                </p>
                <p className="text-xs tabular-nums">
                  {value.rate === null
                    ? t("notReached")
                    : t("people", { returned: value.returned, eligible: value.eligible })}
                </p>
                {value.rate !== null && pending > 0 ? (
                  <p className="text-xs text-muted-foreground">{t("pending", { count: pending })}</p>
                ) : null}
              </dd>
            </div>
          );
        })}
      </dl>

      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <li className="flex items-center gap-1.5">
          <span aria-hidden className="flex gap-0.5">
            {[1, 3, 5].map((level) => (
              <span key={level} className={cn("size-3 rounded-sm", HEAT_CLASSES[level])} />
            ))}
          </span>
          {t("legendHeat")}
        </li>
        <li className="flex items-center gap-1.5">
          <span aria-hidden className={cn("size-3 rounded-sm", HEAT_CLASSES[2], PARTIAL_CLASS)} />
          {t("legendPartial")}
        </li>
        <li className="flex items-center gap-1.5">
          <span aria-hidden className={cn("size-3 rounded-sm", NOT_REACHED_CLASS)} />
          {t("notReached")}
        </li>
      </ul>

      <div className="grid items-start gap-3 md:grid-cols-2">
        <HeatTable
          testId="retention-cohorts"
          title={t("cohorts")}
          labelColumn={t("colWeek")}
          rows={cohortRows}
          mode={mode}
          empty={t("noCohorts", { weeks: RETENTION_WEEKS })}
        />
        <HeatTable
          testId="retention-sources"
          title={t("bySource")}
          labelColumn={t("colSource")}
          rows={sourceRows}
          mode={mode}
          empty={t("empty")}
        />
      </div>

      <div
        className="space-y-1 rounded-xl bg-muted/50 px-3 py-2.5 text-xs text-muted-foreground"
        data-testid="retention-note"
      >
        <p>
          <span className="font-medium text-foreground">{t("noteTitle")}</span> {t("note")}
        </p>
        <p>{t("noteRule")}</p>
      </div>
    </div>
  );
}

const HEAT_CLASSES = [
  "bg-muted text-muted-foreground",
  "bg-primary/10 text-foreground",
  "bg-primary/25 text-foreground",
  "bg-primary/45 text-foreground",
  "bg-primary/75 text-primary-foreground",
  "bg-primary text-primary-foreground",
];
const PARTIAL_CLASS = "border-2 border-dashed border-foreground/60";
const NOT_REACHED_CLASS = "border border-dashed border-border text-muted-foreground";

type HeatRow = {
  key: string;
  label: string;
  accounts: number;
  windows: AdminRetentionWindow[];
};

function HeatTable({
  testId,
  title,
  labelColumn,
  rows,
  mode,
  empty,
}: {
  testId: string;
  title: string;
  labelColumn: string;
  rows: HeatRow[];
  mode: RetentionMode;
  empty: string;
}) {
  const t = useTranslations("adminFunnel.retention");
  const formatter = useFormatter();

  return (
    <Card className="border-border/70" data-testid={testId}>
      <CardContent className="space-y-2 p-3 sm:p-4">
        <h3 className="text-sm font-semibold">{title}</h3>
        {rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">{empty}</p>
        ) : (
          <table className="-mx-0.5 w-[calc(100%+0.25rem)] table-fixed border-separate border-spacing-0.5 text-center">
            <thead className="text-xs text-muted-foreground">
              <tr>
                <th className="w-[5.25rem] text-left font-medium">{labelColumn}</th>
                {RETENTION_DAYS.map((day) => (
                  <th key={day} className="font-medium">
                    {t(mode === "exact" ? "dayExact" : "colWithin", { day })}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.key}>
                  <th scope="row" className="pr-1 text-left font-normal leading-tight">
                    <span className="block text-xs font-medium [overflow-wrap:anywhere]">
                      {row.label}
                    </span>
                    <span className="block text-[0.6875rem] text-muted-foreground">
                      {t("size", { count: row.accounts })}
                    </span>
                  </th>
                  {RETENTION_DAYS.map((day) => {
                    const value = retentionValue(row.windows, day, mode);
                    if (value.rate === null) {
                      return (
                        <td
                          key={day}
                          className={cn("h-10 rounded-md text-xs", NOT_REACHED_CLASS)}
                          data-state="not-reached"
                        >
                          <span aria-hidden>·</span>
                          <span className="sr-only">{t("notReached")}</span>
                        </td>
                      );
                    }
                    return (
                      <td
                        key={day}
                        className={cn(
                          "h-10 rounded-md leading-tight tabular-nums",
                          HEAT_CLASSES[heatLevel(value.rate)],
                          value.partial && PARTIAL_CLASS,
                        )}
                        data-state={value.partial ? "partial" : "complete"}
                      >
                        <span className="block text-xs font-semibold">
                          {formatter.number(value.rate / 100, {
                            style: "percent",
                            maximumFractionDigits: 0,
                          })}
                        </span>
                        <span className="block text-[0.625rem] opacity-80">
                          {value.returned}/{value.eligible}
                        </span>
                        {value.partial ? <span className="sr-only">{t("legendPartial")}</span> : null}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </CardContent>
    </Card>
  );
}

function Notice({ testId, children }: { testId: string; children: ReactNode }) {
  return (
    <Card className="border-border/70">
      <CardContent
        className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm text-muted-foreground"
        data-testid={testId}
      >
        {children}
      </CardContent>
    </Card>
  );
}
