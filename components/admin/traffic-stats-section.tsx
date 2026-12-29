"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { adminFunnelLoadError } from "@/lib/admin/funnel-stats";
import { REGISTRATION_STATS_TZ, vietnamCivilNoon } from "@/lib/admin/registrations-by-source";
import {
  ingredientLabel,
  isTrafficEmpty,
  isTrafficSourceGroup,
  signupRate,
  TRAFFIC_DAY_OPTIONS,
  type TrafficDays,
} from "@/lib/admin/traffic-stats";
import { adminTrafficStatsQueryKey, fetchAdminTrafficStats } from "@/lib/api/admin-traffic";
import type { AdminTrafficStats } from "@/lib/types/admin-traffic";
import { cn } from "@/lib/utils";

/**
 * Visits and signups on `/admin/funnel`. It has its own query and error state so
 * a failure here, such as a 404 before the backend ships, stays in this section.
 * Mount it only for an admin.
 */
export function TrafficStatsSection() {
  const t = useTranslations("adminFunnel");
  const tUsers = useTranslations("adminUsers");
  const formatter = useFormatter();
  const [days, setDays] = useState<TrafficDays>(TRAFFIC_DAY_OPTIONS[0]);

  const { data, error, isFetching, isPlaceholderData, refetch } = useQuery({
    queryKey: adminTrafficStatsQueryKey(days),
    queryFn: () => fetchAdminTrafficStats(days),
    retry: false,
    // A shorter loading state while switching range would make the page jump.
    placeholderData: keepPreviousData,
    // Polling a failing report would swap the error for a skeleton every minute.
    refetchInterval: (query) => (query.state.status === "error" ? false : 60_000),
  });

  const civilDay = (iso: string) =>
    formatter.dateTime(vietnamCivilNoon(iso), {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      timeZone: REGISTRATION_STATS_TZ,
    });

  let body: ReactNode;
  if (data) {
    body = (
      <div
        className={cn(isPlaceholderData && "opacity-50")}
        aria-busy={isPlaceholderData}
        data-testid="traffic-body"
      >
        {isTrafficEmpty(data) ? (
          <Notice testId="traffic-empty">{t("traffic.empty")}</Notice>
        ) : (
          <TrafficReport stats={data} />
        )}
      </div>
    );
  } else if (error) {
    const kind = adminFunnelLoadError(error);
    body = (
      <Notice testId="traffic-error">
        <span role="alert">
          {kind === "auth"
            ? tUsers("needAuth")
            : kind === "forbidden"
              ? tUsers("forbidden")
              : error.message === "not_found"
                ? t("traffic.notAvailable")
                : t("traffic.loadError")}
        </span>
        <Button
          type="button"
          variant="outline"
          className="min-h-10"
          data-testid="traffic-retry"
          onClick={() => void refetch()}
        >
          {t("traffic.retry")}
        </Button>
      </Notice>
    );
  } else {
    body = (
      <div className="space-y-3" data-testid="traffic-loading" aria-busy="true">
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  return (
    <section className="space-y-3" aria-labelledby="traffic-stats-title">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1">
          <h2 id="traffic-stats-title" className="text-lg font-semibold tracking-tight">
            {t("traffic.title")}
          </h2>
          <p className="text-xs text-muted-foreground">
            {t("traffic.hint")}
            {data ? ` ${civilDay(data.from)} – ${civilDay(data.to)}` : null}
          </p>
        </div>
        <div role="group" aria-label={t("traffic.range")} className="flex gap-1">
          {TRAFFIC_DAY_OPTIONS.map((option) => (
            <Button
              key={option}
              type="button"
              variant={option === days ? "default" : "outline"}
              className="min-h-10 px-4"
              aria-pressed={option === days}
              data-testid={`traffic-days-${option}`}
              onClick={() => setDays(option)}
            >
              {t("traffic.days", { count: option })}
            </Button>
          ))}
        </div>
      </div>
      {body}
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

function TrafficReport({ stats }: { stats: AdminTrafficStats }) {
  const t = useTranslations("adminFunnel.traffic");
  const formatter = useFormatter();
  const locale = useLocale();
  const { totals } = stats;

  return (
    <div className="space-y-3" data-testid="traffic-report">
      <dl className="grid grid-cols-3 gap-2 lg:grid-cols-6">
        {(
          [
            ["visits", totals.visits],
            ["signups", totals.signups],
            ["guideViews", totals.guide_views],
            ["ctaClicks", totals.signup_cta_clicks],
            ["toolFree", totals.tool_uses_free],
            ["toolAi", totals.tool_uses_ai],
          ] as const
        ).map(([key, value]) => (
          <div key={key} className="rounded-xl border border-border/70 bg-card px-3 py-2">
            <dt className="text-xs text-muted-foreground">{t(key)}</dt>
            <dd className="text-xl font-semibold tabular-nums">{formatter.number(value)}</dd>
          </div>
        ))}
      </dl>

      <TableCard
        title={t("bySource")}
        columns={[t("colSource"), t("visits"), t("signups"), t("colRate")]}
        rows={stats.by_source.map((row) => {
          const rate = signupRate(row);
          return {
            key: row.source_group,
            cells: [
              isTrafficSourceGroup(row.source_group)
                ? t(`sources.${row.source_group}`)
                : row.source_group,
              formatter.number(row.visits),
              formatter.number(row.signups),
              rate === null
                ? "—"
                : formatter.number(rate, { style: "percent", maximumFractionDigits: 1 }),
            ],
          };
        })}
        empty={t("emptyList")}
        note={t("rateNote")}
      />

      <div className="grid gap-3 md:grid-cols-2">
        <TableCard
          title={t("topPages")}
          columns={[t("colPage"), t("visits"), t("signups")]}
          rows={stats.top_landing_pages.map((row) => ({
            key: row.landing_path,
            cells: [
              row.landing_path,
              formatter.number(row.visits),
              formatter.number(row.signups),
            ],
          }))}
          empty={t("emptyList")}
        />
        <TableCard
          title={t("topPairs")}
          columns={[t("colPair"), t("colFree"), t("colAi"), t("colTotal")]}
          rows={stats.top_ingredient_pairs.map((row) => ({
            key: `${row.ingredient_a}+${row.ingredient_b}`,
            cells: [
              `${ingredientLabel(row.ingredient_a, locale)} + ${ingredientLabel(row.ingredient_b, locale)}`,
              formatter.number(row.free),
              formatter.number(row.ai),
              formatter.number(row.total),
            ],
          }))}
          empty={t("emptyList")}
        />
      </div>
    </div>
  );
}

/** The first column is the label and may wrap; the rest are right-aligned counts. */
function TableCard({
  title,
  columns,
  rows,
  empty,
  note,
}: {
  title: string;
  columns: string[];
  rows: { key: string; cells: string[] }[];
  empty: string;
  note?: string;
}) {
  return (
    <Card className="border-border/70">
      <CardContent className="space-y-2 p-3 sm:p-4">
        <h3 className="text-sm font-semibold">{title}</h3>
        {rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">{empty}</p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="border-b text-xs text-muted-foreground">
              <tr>
                {columns.map((column, i) => (
                  <th key={column} className={i === 0 ? "py-1 font-medium" : "py-1 pl-2 text-right font-medium"}>
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.key} className="border-b border-border/50 last:border-0">
                  {row.cells.map((cell, i) => (
                    <td
                      key={columns[i]}
                      className={
                        i === 0
                          ? "break-all py-1 [word-break:break-word]"
                          : "py-1 pl-2 text-right tabular-nums"
                      }
                    >
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {note ? <p className="text-xs text-muted-foreground">{note}</p> : null}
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
