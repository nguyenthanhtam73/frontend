"use client";

import { AlertCircle, Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState, type SyntheticEvent } from "react";

import { Button } from "@/components/ui/button";
import {
  activeLineParts,
  ownedInsightUse,
  parseWardrobeProductInsight,
  WARDROBE_INSIGHT_DISCLAIMER,
  type OwnedInsightUse,
  type WardrobeInsightFitVerdict,
  type WardrobeProductInsight,
} from "@/lib/cabinet/product-insight";
import { useRequestWardrobeInsight } from "@/lib/hooks/use-wardrobe";
import type { WardrobeProductDTO } from "@/lib/types/wardrobe";
import { cn } from "@/lib/utils";

function fitClass(verdict: WardrobeInsightFitVerdict): string {
  if (verdict === "yes") return "text-emerald-800 dark:text-emerald-200";
  if (verdict === "no") return "text-rose-800 dark:text-rose-200";
  return "text-amber-800 dark:text-amber-200";
}

function useClass(use: OwnedInsightUse): string {
  if (use === "keep") return "text-emerald-800 dark:text-emerald-200";
  if (use === "pause") return "text-amber-900 dark:text-amber-100";
  return "text-muted-foreground";
}

/** A saved insight folded under one line that already carries the verdict. */
export function SavedProductInsight({ product }: { product: WardrobeProductDTO }) {
  const insight = parseWardrobeProductInsight(product.insight);
  return insight ? <InsightDisclosure insight={insight} /> : null;
}

/** `nearest` shows the whole block when it fits, and otherwise starts at its top. */
function revealOpenedInsight(event: SyntheticEvent<HTMLDetailsElement>) {
  const panel = event.currentTarget;
  if (!panel.open) return;
  const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  panel.scrollIntoView({ block: "nearest", behavior: still ? "instant" : "smooth" });
}

function InsightDisclosure({ insight }: { insight: WardrobeProductInsight }) {
  const t = useTranslations("cabinet");
  const fit =
    insight.fit.verdict === "yes"
      ? t("insight.verdictYes")
      : insight.fit.verdict === "no"
        ? t("insight.verdictNo")
        : t("insight.verdictMaybe");

  return (
    <details className="cab-insight" data-testid="cabinet-product-insight-toggle" onToggle={revealOpenedInsight}>
      <summary>
        <span>✨ {t("shelf.aiTitle")}</span>
        <span className={fitClass(insight.fit.verdict)}>{fit}</span>
      </summary>
      <InsightBody insight={insight} />
    </details>
  );
}

function InsightBody({ insight }: { insight: WardrobeProductInsight }) {
  const t = useTranslations("cabinet");
  const fitLabel =
    insight.fit.verdict === "yes"
      ? t("insight.verdictYes")
      : insight.fit.verdict === "no"
        ? t("insight.verdictNo")
        : t("insight.verdictMaybe");
  const useKind = ownedInsightUse(insight.buy.advice, insight.buy.why);
  const useLabel =
    useKind === "keep"
      ? t("insight.keepUsing")
      : useKind === "pause"
        ? t("insight.pauseUsing")
        : t("insight.unknownUsing");
  const useWhy = useKind === "unknown" ? t("insight.unknownUsingWhy") : insight.buy.why;

  return (
    <section
      className="space-y-2.5 rounded-lg border border-border/70 bg-muted/40 p-3"
      data-testid="cabinet-product-insight"
      data-insight-fit={insight.fit.verdict}
      data-insight-use={useKind}
      aria-label={t("insight.regionLabel")}
    >
      <div>
        <p className="text-xs font-semibold text-foreground">{t("insight.whatLabel")}</p>
        <p className="mt-0.5 text-sm leading-relaxed">{insight.what_it_does}</p>
      </div>

      {insight.actives && insight.actives.length > 0 ? (
        <div>
          <p className="text-xs font-semibold text-foreground">{t("insight.activesLabel")}</p>
          <ul className="mt-0.5 space-y-1">
            {insight.actives.map((active) => {
              const parts = activeLineParts(active.name, active.gloss);
              return (
                <li key={active.name} className="text-sm leading-relaxed">
                  <span className="font-medium">
                    {parts.name}
                    {parts.mark}
                  </span>
                  {parts.gloss}
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}

      <div>
        <p className="text-xs font-semibold text-foreground">{t("insight.fitLabel")}</p>
        <p className={cn("mt-0.5 text-sm font-semibold", fitClass(insight.fit.verdict))}>{fitLabel}</p>
        <p className="text-sm leading-relaxed text-muted-foreground">{insight.fit.reason}</p>
      </div>

      <div>
        <p className={cn("text-sm font-semibold", useClass(useKind))}>{useLabel}</p>
        <p className="text-sm leading-relaxed text-muted-foreground">{useWhy}</p>
      </div>

      <p className="text-xs leading-relaxed text-muted-foreground">
        {insight.disclaimer || WARDROBE_INSIGHT_DISCLAIMER}
      </p>
    </section>
  );
}

export function ProductInsightCard({ product }: { product: WardrobeProductDTO }) {
  const t = useTranslations("cabinet");
  const requestInsight = useRequestWardrobeInsight();
  const insight = parseWardrobeProductInsight(product.insight);
  const needsInsight = insight == null;
  const [attempt, setAttempt] = useState(0);
  const [phase, setPhase] = useState<"loading" | "error">("loading");
  const [errorKind, setErrorKind] = useState<"generic" | "rate_limited">("generic");

  useEffect(() => {
    if (!needsInsight) return;
    let cancelled = false;
    setPhase("loading");
    requestInsight(product.id)
      .then((saved) => {
        if (cancelled) return;
        if (!parseWardrobeProductInsight(saved.insight)) {
          setErrorKind("generic");
          setPhase("error");
        }
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setErrorKind(err instanceof Error && err.message === "rate_limited" ? "rate_limited" : "generic");
        setPhase("error");
      });
    return () => {
      cancelled = true;
    };
  }, [attempt, needsInsight, product.id, requestInsight]);

  if (insight) return <InsightDisclosure insight={insight} />;

  if (phase === "error") {
    return (
      <div
        role="alert"
        className="space-y-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3"
        data-testid="cabinet-product-insight-error"
      >
        <p className="flex items-start gap-2 text-sm text-destructive">
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
          {errorKind === "rate_limited" ? t("insight.rateLimited") : t("insight.error")}
        </p>
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="min-h-11"
          onClick={() => setAttempt((n) => n + 1)}
          data-testid="cabinet-product-insight-retry"
        >
          {t("insight.retry")}
        </Button>
      </div>
    );
  }

  return (
    <p
      role="status"
      className="flex items-center gap-2 text-sm text-muted-foreground"
      data-testid="cabinet-product-insight-loading"
    >
      <Loader2 className="size-4 animate-spin" aria-hidden />
      {t("insight.loading")}
    </p>
  );
}
