"use client";

import { AlertTriangle, ArrowRight, Clock, Loader2, ScanLine, Sparkles } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";

import {
  CompatibilityBottleCard,
  EMPTY_BOTTLE,
  type Bottle,
} from "@/components/tools/compatibility-bottle-card";
import { CompatibilityCta } from "@/components/tools/compatibility-cta";
import { CompatibilityResultCard } from "@/components/tools/compatibility-result-card";
import { Button } from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button-link";
import { Link } from "@/i18n/navigation";
import {
  fetchCompatibilityQuota,
  submitCompatibilityCheck,
  toCompatibilityError,
} from "@/lib/api/compatibility";
import { buildAuthHrefWithNext } from "@/lib/auth/return-path";
import {
  formatNextAvailable,
  toResultCard,
  type AiCheckResponse,
  type AiError,
  type AiQuota,
} from "@/lib/tools/compatibility/ai";
import { compatibilityAiCopy, type CompatibilityAiCopy } from "@/lib/tools/compatibility/ai-copy";
import { prepareBottlePhoto } from "@/lib/tools/compatibility/bottle-photo";
import { COMPATIBILITY_TOOL_PATH, compatibilityToolCopy } from "@/lib/tools/compatibility/copy";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useHasAppSession } from "@/lib/use-show-guest-nav";
import { cn } from "@/lib/utils";

const RETURN_PATH = `${COMPATIBILITY_TOOL_PATH}?tab=ai`;

type QuotaState = { status: "loading" } | { status: "failed" } | { status: "ready"; quota: AiQuota };

type Outcome = { type: "answer"; response: AiCheckResponse } | { type: "error"; error: AiError };

type Props = { locale: string; onUseFreeTab: () => void };

export function CompatibilityAiChecker({ locale, onUseFreeTab }: Props) {
  const ai = compatibilityAiCopy(locale);
  const mounted = useClientMounted();
  const signedIn = useHasAppSession();

  const [quotaState, setQuotaState] = useState<QuotaState>({ status: "loading" });
  const [bottles, setBottles] = useState<[Bottle, Bottle]>([EMPTY_BOTTLE, EMPTY_BOTTLE]);
  const [submitting, setSubmitting] = useState(false);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const inFlight = useRef(false);
  const quotaRequest = useRef(0);
  const photoRequest = useRef<[number, number]>([0, 0]);
  const quotaRef = useRef<HTMLDivElement>(null);
  const outcomeRef = useRef<HTMLDivElement>(null);

  const loadQuota = useCallback(async () => {
    const request = ++quotaRequest.current;
    try {
      const quota = await fetchCompatibilityQuota();
      if (request === quotaRequest.current) setQuotaState({ status: "ready", quota });
    } catch {
      if (request !== quotaRequest.current) return;
      setQuotaState((current) => (current.status === "ready" ? current : { status: "failed" }));
    }
  }, []);

  const applyQuota = (quota: AiQuota | null) => {
    if (!quota) {
      void loadQuota();
      return;
    }
    quotaRequest.current += 1;
    setQuotaState({ status: "ready", quota });
  };

  useEffect(() => {
    if (!signedIn) {
      quotaRequest.current += 1;
      setQuotaState({ status: "loading" });
      setOutcome(null);
      return;
    }
    void loadQuota();
  }, [signedIn, loadQuota]);

  const quota = quotaState.status === "ready" ? quotaState.quota : null;
  const exhausted = quota !== null && quota.remaining === 0;
  const nextAvailableAt = quota?.next_available_at ?? null;

  // Unlock the button if the page is still open when the window rolls over.
  useEffect(() => {
    if (!exhausted || !nextAvailableAt) return;
    const wait = Date.parse(nextAvailableAt) - Date.now();
    if (!(wait > 0 && wait < 24 * 60 * 60 * 1000)) return;
    const timer = window.setTimeout(() => void loadQuota(), wait + 1000);
    return () => window.clearTimeout(timer);
  }, [exhausted, nextAvailableAt, loadQuota]);

  const [firstPreview, secondPreview] = [bottles[0].previewUrl, bottles[1].previewUrl];
  useEffect(() => (firstPreview ? () => URL.revokeObjectURL(firstPreview) : undefined), [firstPreview]);
  useEffect(() => (secondPreview ? () => URL.revokeObjectURL(secondPreview) : undefined), [secondPreview]);

  useEffect(() => {
    if (!outcome) return;
    const quotaBlocked = outcome.type === "error" && outcome.error.kind === "quota";
    const answered = outcome.type === "answer" && outcome.response.valid;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Warnings stay next to the form so the bottles can be fixed and sent again.
    (quotaBlocked ? quotaRef : outcomeRef).current?.scrollIntoView({
      behavior: reduceMotion ? "auto" : "smooth",
      block: quotaBlocked || answered ? "start" : "nearest",
    });
  }, [outcome]);

  const updateBottle = (index: 0 | 1, patch: Partial<Bottle>) =>
    setBottles((current) => {
      const next: [Bottle, Bottle] = [current[0], current[1]];
      next[index] = { ...next[index], ...patch };
      return next;
    });

  const pickPhoto = async (index: 0 | 1, file: File) => {
    const request = ++photoRequest.current[index];
    updateBottle(index, { compressing: true, photoError: null });
    const prepared = await prepareBottlePhoto(file);
    if (request !== photoRequest.current[index]) return;
    if ("error" in prepared) {
      updateBottle(index, { compressing: false, photoError: prepared.error });
      return;
    }
    updateBottle(index, {
      compressing: false,
      image: prepared.file,
      previewUrl: URL.createObjectURL(prepared.file),
    });
  };

  const removePhoto = (index: 0 | 1) => {
    photoRequest.current[index] += 1;
    updateBottle(index, { compressing: false, image: null, previewUrl: null, photoError: null });
  };

  const bothFilled = bottles.every((bottle) => bottle.text.trim() || bottle.image);
  const compressing = bottles.some((bottle) => bottle.compressing);
  const canSubmit = bothFilled && !compressing && !submitting && !exhausted;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (inFlight.current || !canSubmit) return;
    inFlight.current = true;
    setSubmitting(true);
    setOutcome(null);
    try {
      const response = await submitCompatibilityCheck(bottles[0], bottles[1]);
      applyQuota(response.quota);
      setOutcome({ type: "answer", response });
    } catch (err) {
      const error = toCompatibilityError(err);
      // A timeout may still have spent the check, so ask the server again.
      applyQuota(error.quota);
      setOutcome({ type: "error", error });
    } finally {
      inFlight.current = false;
      setSubmitting(false);
    }
  };

  if (!mounted) {
    return <div className="h-72 animate-pulse rounded-3xl bg-muted/60" aria-hidden />;
  }

  if (!signedIn) {
    return (
      <div className="space-y-4" data-testid="compatibility-ai-guest">
        <section className="space-y-3 rounded-3xl border border-primary/30 bg-primary/[0.08] px-4 py-5 text-center sm:px-8">
          <ScanLine className="mx-auto size-6 text-primary" aria-hidden />
          <h2 className="text-balance text-lg font-semibold leading-snug">{ai.loggedOutTitle}</h2>
          <p className="text-pretty text-sm leading-relaxed text-foreground/90">{ai.loggedOutBody}</p>
          <ButtonLink
            data-testid="compatibility-ai-login"
            href={buildAuthHrefWithNext("/login", RETURN_PATH)}
            size="lg"
            className="h-auto min-h-12 w-full gap-2 whitespace-normal px-5 py-2.5 text-base sm:w-auto"
          >
            {ai.loginButton}
            <ArrowRight className="size-4 shrink-0" aria-hidden />
          </ButtonLink>
          <p>
            <Link
              data-testid="compatibility-ai-register"
              href={buildAuthHrefWithNext("/register", RETURN_PATH)}
              className="inline-flex min-h-11 items-center text-sm font-medium text-primary underline underline-offset-4"
            >
              {ai.registerLink}
            </Link>
          </p>
        </section>
        <div className="grid gap-3 sm:grid-cols-2" role="group" aria-label={ai.previewLabel}>
          <CompatibilityBottleCard number={1} bottle={EMPTY_BOTTLE} copy={ai} disabled />
          <CompatibilityBottleCard number={2} bottle={EMPTY_BOTTLE} copy={ai} disabled />
        </div>
      </div>
    );
  }

  const error = outcome?.type === "error" ? outcome.error : null;

  return (
    <div className="space-y-4">
      <div ref={quotaRef} aria-live="polite">
        <QuotaBanner
          state={quotaState}
          message={error?.kind === "quota" && locale !== "en" ? error.message : null}
          locale={locale}
          ai={ai}
          onRetry={() => {
            setQuotaState({ status: "loading" });
            void loadQuota();
          }}
          onUseFreeTab={onUseFreeTab}
        />
      </div>

      <form className="space-y-3" onSubmit={(event) => void submit(event)} data-testid="compatibility-ai-form">
        <div className="grid gap-3 sm:grid-cols-2">
          {([0, 1] as const).map((index) => (
            <CompatibilityBottleCard
              key={index}
              number={index === 0 ? 1 : 2}
              bottle={bottles[index]}
              copy={ai}
              disabled={submitting}
              onText={(text) => updateBottle(index, { text })}
              onPhoto={(file) => void pickPhoto(index, file)}
              onRemovePhoto={() => removePhoto(index)}
            />
          ))}
        </div>

        <Button
          type="submit"
          size="lg"
          data-testid="compatibility-ai-submit"
          disabled={!canSubmit}
          aria-busy={submitting}
          className="h-auto min-h-12 w-full gap-2 whitespace-normal px-4 py-2.5 text-base"
        >
          {submitting ? (
            <Loader2 className="size-5 shrink-0 animate-spin" aria-hidden />
          ) : (
            <Sparkles className="size-4 shrink-0" aria-hidden />
          )}
          {submitting ? ai.loading : exhausted && quota ? ai.submitUsedUp(quota) : ai.submit}
        </Button>
        <p className="sr-only" role="status">
          {submitting ? ai.loading : ""}
        </p>
        {!bothFilled && !exhausted ? (
          <p className="text-center text-xs text-muted-foreground">{ai.submitHint}</p>
        ) : null}
      </form>

      <div ref={outcomeRef} className="space-y-4" aria-live="polite">
        {outcome?.type === "answer" ? <Answer response={outcome.response} locale={locale} ai={ai} /> : null}
        {error && !(error.kind === "quota" && exhausted) ? (
          <ErrorNotice error={error} locale={locale} ai={ai} onUseFreeTab={onUseFreeTab} />
        ) : null}
      </div>
    </div>
  );
}

function FreeTabButton({ ai, onClick }: { ai: CompatibilityAiCopy; onClick: () => void }) {
  return (
    <Button
      type="button"
      variant="outline"
      data-testid="compatibility-use-free-tab"
      onClick={onClick}
      className="h-auto min-h-11 w-full whitespace-normal text-balance px-4 py-2 sm:w-auto"
    >
      {ai.useFreeTab}
    </Button>
  );
}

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

function QuotaBanner({
  state,
  message,
  locale,
  ai,
  onRetry,
  onUseFreeTab,
}: {
  state: QuotaState;
  message: string | null;
  locale: string;
  ai: CompatibilityAiCopy;
  onRetry: () => void;
  onUseFreeTab: () => void;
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
      <FreeTabButton ai={ai} onClick={onUseFreeTab} />
    </section>
  );
}

const WARNING_CARD =
  "space-y-3 rounded-3xl border-2 border-amber-300/80 bg-amber-50 px-4 py-5 text-center dark:border-amber-400/30 dark:bg-amber-950/30";

function ErrorNotice({
  error,
  locale,
  ai,
  onUseFreeTab,
}: {
  error: AiError;
  locale: string;
  ai: CompatibilityAiCopy;
  onUseFreeTab: () => void;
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
          <FreeTabButton ai={ai} onClick={onUseFreeTab} />
        </>
      ) : null}
    </div>
  );
}

function Answer({ response, locale, ai }: { response: AiCheckResponse; locale: string; ai: CompatibilityAiCopy }) {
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
      <CompatibilityCta copy={copy} signedInMessage={ai.signedInCta} />
    </>
  );
}
