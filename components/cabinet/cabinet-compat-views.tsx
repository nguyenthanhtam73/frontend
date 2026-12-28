"use client";

/** The three screens of the «2 bottles» sheet: picker, free table answer, AI check. */

import { ChevronLeft, FlaskConical, Loader2, Sparkles } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef } from "react";

import { CosmeticIcon } from "@/components/cabinet/cosmetic-icon";
import { categoryLabelFor } from "@/components/cabinet/wardrobe-product-fields";
import { AiAnswer, ErrorNotice, QuotaBanner, type AiOutcome } from "@/components/tools/compatibility-ai-parts";
import { CompatibilityResultCard } from "@/components/tools/compatibility-result-card";
import type { QuotaState } from "@/components/tools/use-compatibility-quota";
import { Button } from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button-link";
import { matchCabinetActive, type CabinetActiveMatch } from "@/lib/cabinet/compat-match";
import { resolveCosmeticKind, resolveUsageTime } from "@/lib/cabinet/usage-guide";
import { compatibilityAiCopy } from "@/lib/tools/compatibility/ai-copy";
import { COMPATIBILITY_TOOL_PATH, compatibilityToolCopy, ingredientCopy } from "@/lib/tools/compatibility/copy";
import { checkCompatibility, type IngredientId } from "@/lib/tools/compatibility/engine";
import type { WardrobeProductDTO } from "@/lib/types/wardrobe";
import { cn } from "@/lib/utils";

export type CabinetPair = [WardrobeProductDTO, WardrobeProductDTO];

const focusRing = "focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/60";

function ActiveChip({ match }: { match: CabinetActiveMatch }) {
  const t = useTranslations("cabinet.compat");
  const locale = useLocale();
  return (
    <span
      data-testid="cabinet-compat-active"
      data-active={match.id ?? "unknown"}
      className={cn(
        "inline-block max-w-full truncate rounded-full border px-2 py-0.5 text-[11px] font-bold leading-4",
        match.id ? "border-primary/30 bg-primary/10 text-primary" : "border-dashed border-border text-muted-foreground",
      )}
    >
      {match.id ? ingredientCopy(match.id, locale).short : t(`miss.${match.reason}`)}
    </span>
  );
}

function NumberBadge({ n }: { n: number }) {
  return (
    <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-extrabold text-primary-foreground">
      {n}
    </span>
  );
}

export function CabinetCompatPicker({
  products,
  picks,
  onToggle,
}: {
  products: WardrobeProductDTO[];
  /** Product ids in the order they were tapped. */
  picks: readonly string[];
  onToggle: (id: string) => void;
}) {
  const t = useTranslations("cabinet");
  return (
    <ul className="space-y-2" data-testid="cabinet-compat-picker">
      {products.map((product) => {
        const order = picks.indexOf(product.id) + 1;
        const match = matchCabinetActive(product);
        const category = product.category ? categoryLabelFor(t, product.category) : null;
        const time = t(`shelf.time.${resolveUsageTime(product).time}`);
        return (
          <li key={product.id}>
            <button
              type="button"
              data-testid="cabinet-compat-row"
              data-product-id={product.id}
              data-order={order || undefined}
              aria-pressed={order > 0}
              onClick={() => onToggle(product.id)}
              className={cn(
                "flex min-h-16 w-full items-center gap-2.5 rounded-2xl border-2 px-2.5 py-2 text-left transition-colors",
                focusRing,
                order ? "border-primary bg-primary/[0.08]" : "border-border bg-card hover:border-primary/40",
              )}
            >
              <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-secondary">
                <CosmeticIcon kind={resolveCosmeticKind(product.category, product.name)} className="size-9" />
              </span>
              <span className="min-w-0 flex-1 space-y-0.5">
                <span className="line-clamp-2 break-words text-sm font-bold leading-snug">{product.name}</span>
                <span className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-muted-foreground">
                  <span>{category ? `${category} · ${time}` : time}</span>
                  {match.id ? <ActiveChip match={match} /> : null}
                </span>
              </span>
              {order ? (
                <NumberBadge n={order} />
              ) : (
                <span aria-hidden className="size-7 shrink-0 rounded-full border-2 border-dashed border-border" />
              )}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/** The two picked bottles with the active read from each. */
function PickedBottles({ pair }: { pair: CabinetPair }) {
  return (
    <ul className="grid grid-cols-2 gap-2" data-testid="cabinet-compat-pair">
      {pair.map((product, index) => (
        <li key={product.id} className="flex min-w-0 flex-col items-start gap-1 rounded-2xl border border-border bg-card p-2">
          <span className="flex min-w-0 items-start gap-1.5">
            <span className="mt-px flex size-5 shrink-0 items-center justify-center rounded-full bg-primary text-[11px] font-extrabold text-primary-foreground">
              {index + 1}
            </span>
            <span className="line-clamp-2 min-w-0 break-words text-xs font-semibold leading-snug">{product.name}</span>
          </span>
          <ActiveChip match={matchCabinetActive(product)} />
        </li>
      ))}
    </ul>
  );
}

function BackButton({ label, onClick, testId }: { label: string; onClick: () => void; testId: string }) {
  return (
    <button
      type="button"
      data-testid={testId}
      onClick={onClick}
      className={cn("-my-1 inline-flex min-h-11 items-center gap-1 rounded-full pr-2 text-sm font-semibold text-primary", focusRing)}
    >
      <ChevronLeft className="size-4" aria-hidden />
      {label}
    </button>
  );
}

/** Answer from the free 10×10 table. No request is made. */
export function CabinetCompatMatrixResult({
  pair,
  a,
  b,
  onBack,
  onAskAi,
}: {
  pair: CabinetPair;
  a: IngredientId;
  b: IngredientId;
  onBack: () => void;
  onAskAi: () => void;
}) {
  const t = useTranslations("cabinet.compat");
  const locale = useLocale();
  const short = (id: IngredientId) => ingredientCopy(id, locale).short;
  return (
    <div className="space-y-2.5" data-testid="cabinet-compat-matrix">
      <BackButton testId="cabinet-compat-back" label={t("back")} onClick={onBack} />
      <PickedBottles pair={pair} />
      <CompatibilityResultCard
        title={`${short(a)} + ${short(b)}`}
        result={checkCompatibility(a, b, locale)}
        copy={compatibilityToolCopy(locale)}
      />
      <button
        type="button"
        data-testid="cabinet-compat-ask-ai"
        onClick={onAskAi}
        className={cn(
          "flex min-h-11 w-full items-center justify-center gap-1.5 rounded-full px-2 text-center text-[13px] font-semibold text-primary underline underline-offset-4",
          focusRing,
        )}
      >
        <Sparkles className="size-4 shrink-0" aria-hidden />
        {t("aiDeeper")}
      </button>
    </div>
  );
}

export function CabinetCompatAiBranch({
  pair,
  matched,
  quotaState,
  exhausted,
  outcome,
  busy,
  submitting,
  onSubmit,
  onRetryQuota,
  onBack,
  onQuickResult,
}: {
  pair: CabinetPair;
  /** True when the free table already answered this pair. */
  matched: boolean;
  quotaState: QuotaState;
  exhausted: boolean;
  outcome: AiOutcome | null;
  /** A check is running, for this pair or another. */
  busy: boolean;
  /** This pair's check is running. */
  submitting: boolean;
  onSubmit: () => void;
  onRetryQuota: () => void;
  onBack: () => void;
  onQuickResult: () => void;
}) {
  const t = useTranslations("cabinet.compat");
  const locale = useLocale();
  const ai = compatibilityAiCopy(locale);
  const outcomeRef = useRef<HTMLDivElement>(null);
  const error = outcome?.type === "error" ? outcome.error : null;
  const answered = outcome?.type === "answer" && outcome.response.valid;
  const quota = quotaState.status === "ready" ? quotaState.quota : null;

  useEffect(() => {
    if (outcome) outcomeRef.current?.scrollIntoView({ block: answered ? "start" : "nearest" });
  }, [outcome, answered]);

  const freeAction = matched ? (
    <Button type="button" variant="outline" className="min-h-11 w-full" onClick={onQuickResult}>
      {t("quickResult")}
    </Button>
  ) : (
    <ButtonLink
      href={COMPATIBILITY_TOOL_PATH}
      variant="outline"
      className="h-auto min-h-11 w-full whitespace-normal text-balance px-4 py-2"
    >
      {ai.useFreeTab}
    </ButtonLink>
  );

  return (
    <div className="space-y-2.5" data-testid="cabinet-compat-ai">
      {matched ? (
        <BackButton testId="cabinet-compat-quick-result" label={t("quickResult")} onClick={onQuickResult} />
      ) : (
        <BackButton testId="cabinet-compat-back" label={t("back")} onClick={onBack} />
      )}

      {answered ? null : (
        <>
          <PickedBottles pair={pair} />
          <div className="space-y-2 rounded-3xl border-2 border-primary/25 bg-primary/[0.06] p-3 text-center">
            <p className="flex items-center justify-center gap-2 text-sm font-bold">
              <FlaskConical className="size-4 shrink-0 text-primary" aria-hidden />
              {t(matched ? "aiTitleMatched" : "aiTitle")}
            </p>
            <div aria-live="polite">
              <QuotaBanner
                state={quotaState}
                message={error?.kind === "quota" && locale !== "en" ? error.message : null}
                locale={locale}
                ai={ai}
                onRetry={onRetryQuota}
                freeAction={freeAction}
              />
            </div>
            <Button
              type="button"
              size="lg"
              data-testid="cabinet-compat-ai-submit"
              disabled={busy || exhausted}
              aria-busy={submitting}
              onClick={onSubmit}
              className="h-auto min-h-12 w-full gap-2 whitespace-normal px-4 py-2.5 text-base"
            >
              {submitting ? (
                <Loader2 className="size-5 shrink-0 animate-spin" aria-hidden />
              ) : (
                <Sparkles className="size-4 shrink-0" aria-hidden />
              )}
              {submitting ? ai.loading : exhausted && quota ? ai.submitUsedUp(quota) : t("aiRun")}
            </Button>
          </div>
        </>
      )}

      <div ref={outcomeRef} className="space-y-2.5" aria-live="polite">
        {outcome?.type === "answer" ? <AiAnswer response={outcome.response} locale={locale} ai={ai} /> : null}
        {error && !(error.kind === "quota" && exhausted) ? (
          <ErrorNotice error={error} locale={locale} ai={ai} freeAction={freeAction} />
        ) : null}
      </div>
    </div>
  );
}
