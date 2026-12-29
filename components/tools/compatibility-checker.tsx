"use client";

import { Plus, RotateCcw } from "lucide-react";
import { Fragment, useCallback, useEffect, useRef, useState } from "react";

import { CompatibilityCta } from "@/components/tools/compatibility-cta";
import { IngredientIcon } from "@/components/tools/compatibility-ingredient-icon";
import { CompatibilityResultCard } from "@/components/tools/compatibility-result-card";
import { trackToolUse } from "@/lib/analytics/traffic";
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
    if (next.a && next.b) trackToolUse(next.a, next.b);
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
  const short = (id: IngredientId) => ingredientCopy(id, locale).short;

  return (
    <div className="space-y-3 sm:space-y-6">
      <section aria-labelledby="quick-pairs" className="space-y-1.5 sm:space-y-3">
        <h2 id="quick-pairs" className="text-sm font-semibold">
          {copy.quickHeading}
        </h2>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" data-testid="quick-pairs">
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
                  "flex min-h-11 items-center justify-center whitespace-nowrap rounded-xl border px-1.5 text-[13px] font-semibold transition-colors",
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

      <section
        aria-labelledby="pick-own"
        className="space-y-2 sm:space-y-3 sm:rounded-3xl sm:border sm:border-border/70 sm:bg-card/70 sm:p-5"
      >
        <div className="flex min-h-7 items-center justify-between gap-3">
          <h2 id="pick-own" className="text-sm font-semibold">
            {copy.pickHeading}
          </h2>
          <button
            type="button"
            onClick={() => apply(EMPTY, false)}
            disabled={!a && !b}
            className={cn(
              "-my-2 inline-flex min-h-11 items-center gap-1.5 rounded-full px-2 text-sm font-medium text-muted-foreground hover:text-foreground disabled:invisible",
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
                  <span aria-hidden className="flex items-center self-center text-primary">
                    <Plus className="size-4" />
                  </span>
                ) : null}
                <button
                  type="button"
                  data-testid={`slot-${key}`}
                  aria-pressed={active}
                  onClick={() => setPicks((current) => ({ ...current, slot: key }))}
                  className={cn(
                    "flex h-14 min-w-0 items-center justify-center gap-2 rounded-2xl border-2 px-2 transition-colors",
                    focusRing,
                    active
                      ? "border-primary bg-primary/10"
                      : id
                        ? "border-primary/50 bg-card"
                        : "border-dashed border-border bg-card/60",
                  )}
                >
                  {id ? (
                    <>
                      <IngredientIcon id={id} className="size-8" />
                      <span className="flex min-w-0 flex-col items-start leading-tight">
                        <span className="text-[11px] font-medium text-muted-foreground">
                          {key === "a" ? copy.slotFirst : copy.slotSecond}
                        </span>
                        <span className="max-w-full truncate text-sm font-bold">{short(id)}</span>
                      </span>
                    </>
                  ) : (
                    <span
                      className={cn(
                        "flex items-center gap-1 text-sm font-semibold",
                        active ? "text-primary" : "text-muted-foreground",
                      )}
                    >
                      <Plus className="size-4 shrink-0" aria-hidden />
                      {key === "a" ? copy.pickFirst : copy.pickSecond}
                    </span>
                  )}
                </button>
              </Fragment>
            );
          })}
        </div>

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
                    "relative flex min-h-16 w-full min-w-0 items-center gap-2.5 rounded-2xl border px-2.5 py-2 text-left transition-colors md:flex-col md:justify-center md:gap-1.5 md:text-center",
                    focusRing,
                    marks.length > 0
                      ? "border-primary bg-primary/10"
                      : "border-border/70 bg-card hover:border-primary/40 hover:bg-primary/[0.05]",
                  )}
                >
                  <IngredientIcon id={id} />
                  <span className="flex min-w-0 flex-col leading-tight">
                    <span className="text-sm font-bold">{item.short}</span>
                    <span className="text-xs text-muted-foreground">{item.tag}</span>
                  </span>
                  {marks.length > 0 ? (
                    <span
                      aria-hidden
                      className="absolute -right-1 -top-1 rounded-full bg-primary px-1.5 text-[10px] font-bold leading-4 text-primary-foreground"
                    >
                      {marks.join(" · ")}
                    </span>
                  ) : null}
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      <div ref={resultRef} className="scroll-mt-3 space-y-3" aria-live="polite">
        {result && a && b ? (
          <>
            <CompatibilityResultCard
              key={`${a}-${b}`}
              title={`${short(a)} + ${short(b)}`}
              result={result}
              copy={copy}
              share={{ status: shareStatus, onCopyLink: () => void copyLink() }}
            />
            <CompatibilityCta copy={copy} />
          </>
        ) : null}
      </div>
    </div>
  );
}
