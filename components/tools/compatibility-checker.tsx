"use client";

import { Plus, RotateCcw } from "lucide-react";
import { Fragment, useCallback, useEffect, useRef, useState } from "react";

import { CompatibilityCta } from "@/components/tools/compatibility-cta";
import { CompatibilityResultCard } from "@/components/tools/compatibility-result-card";
import { compatibilityToolCopy, ingredientCopy } from "@/lib/tools/compatibility/copy";
import {
  INGREDIENT_IDS,
  QUICK_PAIRS,
  checkCompatibility,
  parseIngredientParam,
  withPairParams,
  type IngredientId,
} from "@/lib/tools/compatibility/engine";
import { cn } from "@/lib/utils";

type Picks = { a: IngredientId | null; b: IngredientId | null; slot: "a" | "b" };

const EMPTY: Picks = { a: null, b: null, slot: "a" };

const focusRing = "focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/60";

export function CompatibilityChecker({ locale }: { locale: string }) {
  const copy = compatibilityToolCopy(locale);
  const [picks, setPicks] = useState<Picks>(EMPTY);
  const [shareStatus, setShareStatus] = useState<"idle" | "copied" | "failed">("idle");
  const [scrollRequest, setScrollRequest] = useState(0);
  const resultRef = useRef<HTMLDivElement>(null);
  const { a, b, slot } = picks;

  const apply = useCallback((next: Picks, reveal: boolean) => {
    setPicks(next);
    setShareStatus("idle");
    const search = withPairParams(window.location.search, next.a, next.b);
    window.history.replaceState(null, "", `${window.location.pathname}${search}${window.location.hash}`);
    if (reveal && next.a && next.b) setScrollRequest((n) => n + 1);
  }, []);

  // Read a shared link after hydration so the page itself stays statically rendered.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const first = parseIngredientParam(params.get("a"));
    const second = parseIngredientParam(params.get("b"));
    if (!first && !second) return;
    setPicks({ a: first, b: second, slot: first ? "b" : "a" });
    if (first && second) setScrollRequest((n) => n + 1);
  }, []);

  useEffect(() => {
    if (scrollRequest === 0) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    resultRef.current?.scrollIntoView({
      behavior: reduceMotion ? "auto" : "smooth",
      block: "start",
    });
  }, [scrollRequest]);

  const pick = (id: IngredientId) => {
    const next = { ...picks, [slot]: id };
    if (slot === "a" && !next.b) next.slot = "b";
    apply(next, true);
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setShareStatus("copied");
    } catch {
      setShareStatus("failed");
    }
  };

  const result = a && b ? checkCompatibility(a, b, locale) : null;

  return (
    <div className="space-y-6">
      <section aria-labelledby="quick-pairs" className="space-y-3">
        <h2 id="quick-pairs" className="text-sm font-semibold">
          {copy.quickHeading}
        </h2>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {QUICK_PAIRS.map((pair) => {
            const active = a === pair.a && b === pair.b;
            return (
              <button
                key={pair.label}
                type="button"
                data-testid={`quick-${pair.a}-${pair.b}`}
                aria-pressed={active}
                onClick={() => apply({ a: pair.a, b: pair.b, slot: "b" }, true)}
                className={cn(
                  "flex min-h-12 items-center justify-center rounded-2xl border px-1.5 text-center text-[13px] font-medium leading-tight transition-colors sm:px-3 sm:text-sm",
                  focusRing,
                  active
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-primary/30 bg-card hover:bg-primary/10",
                )}
              >
                {pair.label}
              </button>
            );
          })}
        </div>
      </section>

      <section aria-labelledby="pick-own" className="space-y-3 rounded-3xl border border-border/70 bg-card/70 p-3 sm:p-5">
        <div className="flex items-center justify-between gap-3">
          <h2 id="pick-own" className="text-sm font-semibold">
            {copy.pickHeading}
          </h2>
          <button
            type="button"
            onClick={() => apply(EMPTY, false)}
            disabled={!a && !b}
            className={cn(
              "inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-muted-foreground hover:text-foreground disabled:invisible",
              focusRing,
            )}
          >
            <RotateCcw className="size-4" aria-hidden />
            {copy.reset}
          </button>
        </div>

        <div className="grid grid-cols-[1fr_auto_1fr] items-stretch gap-2">
          {(["a", "b"] as const).map((key) => {
            const id = picks[key];
            const active = slot === key;
            return (
              <Fragment key={key}>
                {key === "b" ? (
                  <span
                    aria-hidden
                    className="flex size-7 items-center justify-center self-center rounded-full border border-primary/30 bg-primary/10 text-primary"
                  >
                    <Plus className="size-4" />
                  </span>
                ) : null}
                <button
                  type="button"
                  data-testid={`slot-${key}`}
                  aria-pressed={active}
                  onClick={() => setPicks((current) => ({ ...current, slot: key }))}
                  className={cn(
                    "flex min-h-20 min-w-0 flex-col items-center justify-center gap-1 rounded-2xl border-2 px-2 py-2 text-center transition-colors",
                    focusRing,
                    active ? "border-primary bg-primary/10" : "border-dashed border-border",
                  )}
                >
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                    {key === "a" ? copy.slotFirst : copy.slotSecond}
                  </span>
                  <span
                    className={cn(
                      "text-balance break-words text-sm font-semibold leading-snug",
                      !id && "font-medium text-muted-foreground",
                    )}
                  >
                    {id ? ingredientCopy(id, locale).name : copy.slotEmpty}
                  </span>
                </button>
              </Fragment>
            );
          })}
        </div>
        <p className="text-xs text-muted-foreground" aria-live="polite">
          {slot === "a" ? copy.pickHintFirst : copy.pickHintSecond}
        </p>

        <ul className="grid auto-rows-fr grid-cols-2 items-stretch gap-2 md:grid-cols-5">
          {INGREDIENT_IDS.map((id) => {
            const item = ingredientCopy(id, locale);
            const marks = [a === id ? "1" : null, b === id ? "2" : null].filter(Boolean);
            return (
              <li key={id} className="flex h-full min-w-0">
                <button
                  type="button"
                  data-testid={`ingredient-${id}`}
                  aria-pressed={marks.length > 0}
                  onClick={() => pick(id)}
                  className={cn(
                    "relative flex h-full w-full min-w-0 flex-col items-start gap-0.5 rounded-2xl border px-3 py-2.5 text-left transition-colors md:px-2.5",
                    focusRing,
                    marks.length > 0
                      ? "border-primary bg-primary/10"
                      : "border-border/70 bg-card hover:border-primary/40 hover:bg-primary/[0.05]",
                  )}
                >
                  {marks.length > 0 ? (
                    <span
                      aria-hidden
                      className="absolute right-2 top-2 rounded-full bg-primary px-1.5 text-[11px] font-bold leading-5 text-primary-foreground"
                    >
                      {marks.join(" · ")}
                    </span>
                  ) : null}
                  <span className={cn("text-sm font-semibold leading-snug", marks.length > 0 && "pr-9")}>
                    {item.name}
                  </span>
                  <span className="line-clamp-1 text-[11px] leading-snug text-muted-foreground">{item.detail}</span>
                  <span className="line-clamp-2 text-xs leading-snug text-foreground/80">{item.hint}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      <div ref={resultRef} className="scroll-mt-3 space-y-4" aria-live="polite">
        {result && a && b ? (
          <>
            <CompatibilityResultCard
              title={`${ingredientCopy(a, locale).name} + ${ingredientCopy(b, locale).name}`}
              result={result}
              copy={copy}
              share={{ status: shareStatus, onCopyLink: () => void copyLink() }}
            />
            <CompatibilityCta copy={copy} />
          </>
        ) : (
          <p className="rounded-3xl border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground">
            {copy.emptyResult}
          </p>
        )}
      </div>
    </div>
  );
}
