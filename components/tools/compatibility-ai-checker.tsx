"use client";

import { ArrowRight, Loader2, ScanLine, Sparkles } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";

import { AiAnswer, ErrorNotice, QuotaBanner, type AiOutcome } from "@/components/tools/compatibility-ai-parts";
import {
  CompatibilityBottleCard,
  EMPTY_BOTTLE,
  type Bottle,
} from "@/components/tools/compatibility-bottle-card";
import { CompatibilityCta } from "@/components/tools/compatibility-cta";
import { useCompatibilityQuota } from "@/components/tools/use-compatibility-quota";
import { Button } from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button-link";
import { Link } from "@/i18n/navigation";
import { submitCompatibilityCheck, toCompatibilityError } from "@/lib/api/compatibility";
import { buildAuthHrefWithNext } from "@/lib/auth/return-path";
import { compatibilityAiCopy } from "@/lib/tools/compatibility/ai-copy";
import { prepareBottlePhoto } from "@/lib/tools/compatibility/bottle-photo";
import { COMPATIBILITY_TOOL_PATH, compatibilityToolCopy } from "@/lib/tools/compatibility/copy";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useHasAppSession } from "@/lib/use-show-guest-nav";

const RETURN_PATH = `${COMPATIBILITY_TOOL_PATH}?tab=ai`;

type Props = { locale: string; onUseFreeTab: () => void };

export function CompatibilityAiChecker({ locale, onUseFreeTab }: Props) {
  const ai = compatibilityAiCopy(locale);
  const mounted = useClientMounted();
  const signedIn = useHasAppSession();

  const {
    state: quotaState,
    quota,
    exhausted,
    apply: applyQuota,
    retry: retryQuota,
  } = useCompatibilityQuota(signedIn);
  const [bottles, setBottles] = useState<[Bottle, Bottle]>([EMPTY_BOTTLE, EMPTY_BOTTLE]);
  const [submitting, setSubmitting] = useState(false);
  const [outcome, setOutcome] = useState<AiOutcome | null>(null);
  const inFlight = useRef(false);
  const photoRequest = useRef<[number, number]>([0, 0]);
  const quotaRef = useRef<HTMLDivElement>(null);
  const outcomeRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!signedIn) setOutcome(null);
  }, [signedIn]);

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
    return <div className="h-64 animate-pulse rounded-3xl bg-muted/60" aria-hidden />;
  }

  if (!signedIn) {
    return (
      <div className="space-y-3" data-testid="compatibility-ai-guest">
        <section className="space-y-2 rounded-3xl border border-primary/30 bg-primary/[0.08] px-4 py-4 text-center sm:px-8">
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
        <div className="grid gap-2 sm:grid-cols-2" role="group" aria-label={ai.previewLabel}>
          <CompatibilityBottleCard number={1} bottle={EMPTY_BOTTLE} copy={ai} disabled />
          <CompatibilityBottleCard number={2} bottle={EMPTY_BOTTLE} copy={ai} disabled />
        </div>
      </div>
    );
  }

  const error = outcome?.type === "error" ? outcome.error : null;
  const freeAction = (
    <Button
      type="button"
      variant="outline"
      data-testid="compatibility-use-free-tab"
      onClick={onUseFreeTab}
      className="h-auto min-h-11 w-full whitespace-normal text-balance px-4 py-2 sm:w-auto"
    >
      {ai.useFreeTab}
    </Button>
  );

  return (
    <div className="space-y-3">
      <div ref={quotaRef} aria-live="polite">
        <QuotaBanner
          state={quotaState}
          message={error?.kind === "quota" && locale !== "en" ? error.message : null}
          locale={locale}
          ai={ai}
          onRetry={retryQuota}
          freeAction={freeAction}
        />
      </div>

      <form className="space-y-2.5" onSubmit={(event) => void submit(event)} data-testid="compatibility-ai-form">
        <div className="grid gap-2 sm:grid-cols-2">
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
      </form>

      <div ref={outcomeRef} className="space-y-4" aria-live="polite">
        {outcome?.type === "answer" ? (
          <AiAnswer
            response={outcome.response}
            locale={locale}
            ai={ai}
            footer={<CompatibilityCta copy={compatibilityToolCopy(locale)} signedInMessage={ai.signedInCta} />}
          />
        ) : null}
        {error && !(error.kind === "quota" && exhausted) ? (
          <ErrorNotice error={error} locale={locale} ai={ai} freeAction={freeAction} />
        ) : null}
      </div>
    </div>
  );
}
