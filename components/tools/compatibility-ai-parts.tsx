"use client";

/** Quota, error and answer blocks of the AI two-bottle check, shared with the cabinet. */

import { AlertTriangle, Clock, Loader2, Sparkles } from "lucide-react";
import type { ReactNode } from "react";

import { CompatibilityResultCard } from "@/components/tools/compatibility-result-card";
import type { QuotaState } from "@/components/tools/use-compatibility-quota";
import {
  formatNextAvailable,
  toResultCard,
  type AiCheckResponse,
  type AiError,
} from "@/lib/tools/compatibility/ai";
import type { CompatibilityAiCopy } from "@/lib/tools/compatibility/ai-copy";
import { compatibilityToolCopy } from "@/lib/tools/compatibility/copy";
import { cn } from "@/lib/utils";

export type AiOutcome = { type: "answer"; response: AiCheckResponse } | { type: "error"; error: AiError };

function NextCheck({ at, locale, ai }: { at: string | null; locale: string; ai: CompatibilityAiCopy }) {
  const next = formatNextAvailable(at, locale);
  if (!next) return null;
  return (
    <p data-testid="compatibility-next-check" className="text-sm leading-relaxed">
      <span className="font-semibold">{ai.nextCheck(next.relative)}</span>
      <span className="block text-muted-foreground">{next.absolute}</span>
    </p>
  );
}

export function QuotaBanner({
  state,
  message,
  locale,
  ai,
  onRetry,
  freeAction,
}: {
  state: QuotaState;
  message: string | null;
  locale: string;
  ai: CompatibilityAiCopy;
  onRetry: () => void;
  /** Offered once the checks are used up. */
  freeAction?: ReactNode;
}) {
  const pill =
    "flex min-h-11 items-center justify-center gap-2 rounded-2xl border px-4 py-2 text-center text-sm font-semibold";

  if (state.status === "loading") {
    return (
      <p className={cn(pill, "border-border/70 font-normal text-muted-foreground")}>
        <Loader2 className="size-4 animate-spin" aria-hidden />
        {ai.quotaLoading}
      </p>
    );
  }
  if (state.status === "failed") {
    return (
      <div className={cn(pill, "flex-wrap border-border/70 font-normal")}>
        <span>{ai.quotaFailed}</span>
        <button type="button" onClick={onRetry} className="min-h-9 font-medium text-primary underline underline-offset-4">
          {ai.retry}
        </button>
      </div>
    );
  }

  const { quota } = state;
  if (quota.remaining > 0) {
    return (
      <p data-testid="compatibility-quota" className={cn(pill, "border-primary/30 bg-primary/[0.08]")}>
        <Sparkles className="size-4 shrink-0 text-primary" aria-hidden />
        {ai.quotaLeft(quota)}
      </p>
    );
  }
  return (
    <section
      data-testid="compatibility-quota"
      className="space-y-3 rounded-3xl border-2 border-amber-300/80 bg-amber-50 px-4 py-4 text-center dark:border-amber-400/30 dark:bg-amber-950/30"
    >
      <h2 className="flex items-center justify-center gap-2 text-base font-semibold">
        <Clock className="size-5 shrink-0 text-amber-700 dark:text-amber-300" aria-hidden />
        {ai.quotaUsedUp(quota)}
      </h2>
      {message ? <p className="text-pretty text-sm leading-relaxed">{message}</p> : null}
      <NextCheck at={quota.next_available_at} locale={locale} ai={ai} />
      {freeAction}
    </section>
  );
}

const WARNING_CARD =
  "space-y-3 rounded-3xl border-2 border-amber-300/80 bg-amber-50 px-4 py-5 text-center dark:border-amber-400/30 dark:bg-amber-950/30";

export function ErrorNotice({
  error,
  locale,
  ai,
  freeAction,
}: {
  error: AiError;
  locale: string;
  ai: CompatibilityAiCopy;
  /** Offered when the viewer is rate limited. */
  freeAction?: ReactNode;
}) {
  const limited = error.kind === "ip_limit" || error.kind === "quota";
  const fallback = ai.errors[error.kind === "quota" ? "unknown" : error.kind];
  // Server messages are Vietnamese, and only these codes carry one written for people.
  const useServerText =
    locale !== "en" && !["unknown", "session", "offline", "timeout"].includes(error.kind);
  const message = (useServerText && error.message) || fallback;

  return (
    <div role="alert" data-testid="compatibility-ai-error" data-kind={error.kind} className={WARNING_CARD}>
      <h2 className="flex items-center justify-center gap-2 text-base font-semibold">
        <AlertTriangle className="size-5 shrink-0 text-amber-700 dark:text-amber-300" aria-hidden />
        {error.kind === "ip_limit" ? ai.ipLimitTitle : ai.errorTitle}
      </h2>
      <p className="text-pretty text-sm leading-relaxed">{message}</p>
      {limited ? (
        <>
          <NextCheck at={error.nextAvailableAt} locale={locale} ai={ai} />
          {freeAction}
        </>
      ) : null}
    </div>
  );
}

export function AiAnswer({
  response,
  locale,
  ai,
  footer,
}: {
  response: AiCheckResponse;
  locale: string;
  ai: CompatibilityAiCopy;
  /** Shown under a successful answer. */
  footer?: ReactNode;
}) {
  const copy = compatibilityToolCopy(locale);

  if (!response.valid) {
    return (
      <div role="alert" data-testid="compatibility-ai-refused" className={WARNING_CARD}>
        <h2 className="flex items-center justify-center gap-2 text-base font-semibold">
          <AlertTriangle className="size-5 shrink-0 text-amber-700 dark:text-amber-300" aria-hidden />
          {ai.refusedTitle}
        </h2>
        <p className="text-pretty text-sm leading-relaxed">
          {(locale !== "en" && response.message) || ai.refusedMessage}
        </p>
        <p className="text-xs text-muted-foreground">{ai.refusedSpent}</p>
      </div>
    );
  }

  const { analysis } = response;
  const first = analysis.item1_name || ai.bottle(1);
  const second = analysis.item2_name || ai.bottle(2);

  return (
    <>
      {ai.answerLanguageNote ? (
        <p className="text-center text-xs text-muted-foreground">{ai.answerLanguageNote}</p>
      ) : null}
      <CompatibilityResultCard
        title={`${first} + ${second}`}
        result={toResultCard(analysis, locale)}
        copy={copy}
        actives={{
          heading: ai.detectedHeading,
          empty: ai.noActives,
          groups: [
            { name: first, items: analysis.detected_actives.item1 },
            { name: second, items: analysis.detected_actives.item2 },
          ],
        }}
      />
      {footer}
    </>
  );
}
