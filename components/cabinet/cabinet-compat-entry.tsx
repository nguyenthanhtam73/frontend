"use client";

/** «Kiểm tra 2 lọ dùng chung»: the entry button and its sheet, shared by /cabinet and the Bé Da cabinet. */

import { Dialog } from "@base-ui/react/dialog";
import { ChevronRight, FlaskConical, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";

import {
  CabinetCompatAiBranch,
  CabinetCompatMatrixResult,
  CabinetCompatPicker,
  type CabinetPair,
} from "@/components/cabinet/cabinet-compat-views";
import type { AiOutcome } from "@/components/tools/compatibility-ai-parts";
import { useCompatibilityQuota } from "@/components/tools/use-compatibility-quota";
import { Button } from "@/components/ui/button";
import { submitCompatibilityCheck, toCompatibilityError } from "@/lib/api/compatibility";
import { aiBottleText, planCabinetCheck } from "@/lib/cabinet/compat-match";
import type { WardrobeProductDTO } from "@/lib/types/wardrobe";
import { cn } from "@/lib/utils";

/** `result` shows the free table when both bottles match, and the AI check otherwise. */
type View = "pick" | "result" | "ai";

/** Order does not matter; a renamed product is a new question. */
function pairKey(pair: CabinetPair): string {
  return JSON.stringify(pair.map((product) => [product.id, product.name]).sort());
}

export function CabinetCompatEntry({
  products,
  onOpenChange,
  className,
}: {
  products: WardrobeProductDTO[];
  /** Lets a host sheet keep its own Escape handling out of the way. */
  onOpenChange?: (open: boolean) => void;
  className?: string;
}) {
  const t = useTranslations("cabinet.compat");
  const [open, setOpen] = useState(false);
  const [picks, setPicks] = useState<string[]>([]);
  const [view, setView] = useState<View>("pick");
  // Held here, not in the sheet, so closing it never throws away an answer that used up a check.
  const [outcomes, setOutcomes] = useState<Record<string, AiOutcome>>({});
  const [submittingKey, setSubmittingKey] = useState<string | null>(null);
  const inFlight = useRef(false);
  const bodyRef = useRef<HTMLDivElement>(null);

  const enough = products.length >= 2;
  const selected = picks.filter((id) => products.some((product) => product.id === id));
  const chosen = selected.map((id) => products.find((product) => product.id === id)!);
  const pair: CabinetPair | null = chosen.length === 2 ? [chosen[0]!, chosen[1]!] : null;
  const plan = pair ? planCabinetCheck(...pair) : null;
  const screen: View = !pair ? "pick" : view === "result" && plan?.mode === "ai" ? "ai" : view;
  const key = pair ? pairKey(pair) : "";
  const quota = useCompatibilityQuota(open && screen === "ai");

  useEffect(() => {
    bodyRef.current?.scrollTo({ top: 0 });
  }, [screen]);

  const changeOpen = (next: boolean) => {
    setOpen(next);
    onOpenChange?.(next);
    if (next) {
      setPicks([]);
      setView("pick");
    }
  };

  const toggle = (id: string) => {
    if (selected.includes(id)) {
      setPicks(selected.filter((other) => other !== id));
    } else if (selected.length === 2) {
      setPicks([selected[0]!, id]);
    } else {
      setPicks([...selected, id]);
      // The second tap answers straight away.
      if (selected.length === 1) setView("result");
    }
  };

  const submit = async () => {
    if (!pair || inFlight.current || quota.exhausted) return;
    inFlight.current = true;
    setSubmittingKey(key);
    setOutcomes((current) => {
      const next = { ...current };
      delete next[key];
      return next;
    });
    let outcome: AiOutcome;
    try {
      const response = await submitCompatibilityCheck(
        { text: aiBottleText(pair[0]), image: null },
        { text: aiBottleText(pair[1]), image: null },
      );
      quota.apply(response.quota);
      outcome = { type: "answer", response };
    } catch (err) {
      const error = toCompatibilityError(err);
      // A timeout may still have spent the check, so ask the server again.
      quota.apply(error.quota);
      outcome = { type: "error", error };
    }
    inFlight.current = false;
    setSubmittingKey(null);
    setOutcomes((current) => ({ ...current, [key]: outcome }));
  };

  return (
    <div className={cn("space-y-1", className)} data-testid="cabinet-compat-entry">
      <button
        type="button"
        data-testid="cabinet-compat-open"
        disabled={!enough}
        aria-describedby={enough ? undefined : "cabinet-compat-need-two"}
        onClick={() => changeOpen(true)}
        className="flex min-h-12 w-full items-center gap-2 rounded-2xl border-2 border-primary/30 bg-primary/[0.08] px-3 py-2 text-left text-sm font-extrabold text-primary transition-colors hover:bg-primary/15 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/60 disabled:cursor-not-allowed disabled:border-dashed disabled:opacity-60"
      >
        <FlaskConical className="size-5 shrink-0" aria-hidden />
        <span className="min-w-0 flex-1">{t("cta")}</span>
        <ChevronRight className="size-4 shrink-0" aria-hidden />
      </button>
      {enough ? null : (
        <span
          id="cabinet-compat-need-two"
          data-testid="cabinet-compat-need-two"
          className="block text-center text-xs leading-snug text-muted-foreground"
        >
          {t("needTwo")}
        </span>
      )}

      <Dialog.Root open={open} onOpenChange={changeOpen}>
        <Dialog.Portal>
          {/* Above the Bé Da room sheets (z-index 1200). */}
          <Dialog.Backdrop className="fixed inset-0 z-[1300] bg-black/45 backdrop-blur-[2px]" />
          <Dialog.Viewport className="fixed inset-0 z-[1300] flex items-end justify-center sm:items-center sm:p-4">
            <Dialog.Popup
              data-testid="cabinet-compat-sheet"
              data-screen={screen}
              className="cab-theme flex max-h-[92dvh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl border border-border bg-background shadow-xl outline-none sm:rounded-3xl"
            >
              <div className="flex items-center justify-between gap-3 px-4 pt-3 pb-2">
                <div className="min-w-0">
                  <Dialog.Title className="text-base font-extrabold leading-tight">{t("title")}</Dialog.Title>
                  <Dialog.Description className="text-xs text-muted-foreground">
                    {screen === "pick" ? t("picked", { n: selected.length }) : t("reference")}
                  </Dialog.Description>
                </div>
                <Dialog.Close
                  data-testid="cabinet-compat-close"
                  aria-label={t("close")}
                  className="flex size-11 shrink-0 items-center justify-center rounded-full bg-secondary text-secondary-foreground focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/60"
                >
                  <X className="size-5" aria-hidden />
                </Dialog.Close>
              </div>

              <div
                ref={bodyRef}
                className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]"
              >
                {screen === "pick" || !pair || !plan ? (
                  <CabinetCompatPicker products={products} picks={selected} onToggle={toggle} />
                ) : screen === "result" && plan.mode === "matrix" ? (
                  <CabinetCompatMatrixResult
                    pair={pair}
                    a={plan.a}
                    b={plan.b}
                    onBack={() => setView("pick")}
                    onAskAi={() => setView("ai")}
                  />
                ) : (
                  <CabinetCompatAiBranch
                    pair={pair}
                    matched={plan.mode === "matrix"}
                    quotaState={quota.state}
                    exhausted={quota.exhausted}
                    outcome={outcomes[key] ?? null}
                    busy={submittingKey !== null}
                    submitting={submittingKey === key}
                    onSubmit={() => void submit()}
                    onRetryQuota={quota.retry}
                    onBack={() => setView("pick")}
                    onQuickResult={() => setView("result")}
                  />
                )}
              </div>

              {screen === "pick" ? (
                <div className="border-t border-border px-3 pt-2.5 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
                  <Button
                    type="button"
                    size="lg"
                    data-testid="cabinet-compat-check"
                    disabled={!pair}
                    onClick={() => setView("result")}
                    className="min-h-12 w-full text-base"
                  >
                    {t("checkNow")}
                  </Button>
                </div>
              ) : null}
            </Dialog.Popup>
          </Dialog.Viewport>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
