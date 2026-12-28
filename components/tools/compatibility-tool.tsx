"use client";

import { Camera, FlaskConical } from "lucide-react";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";

import { CompatibilityAiChecker } from "@/components/tools/compatibility-ai-checker";
import { CompatibilityChecker } from "@/components/tools/compatibility-checker";
import { readToolTab, withToolTab, type ToolTab } from "@/lib/tools/compatibility/ai";
import { compatibilityAiCopy } from "@/lib/tools/compatibility/ai-copy";
import { cn } from "@/lib/utils";

const TABS: readonly ToolTab[] = ["actives", "ai"];

/** The free ingredient matrix and the signed-in AI check, side by side as tabs. */
export function CompatibilityTool({ locale }: { locale: string }) {
  const ai = compatibilityAiCopy(locale);
  const [tab, setTab] = useState<ToolTab>("actives");
  // The AI panel mounts on first visit, then stays so typed text and photos survive tab switches.
  const [aiOpened, setAiOpened] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<Partial<Record<ToolTab, HTMLButtonElement | null>>>({});

  useEffect(() => {
    if (readToolTab(window.location.search) !== "ai") return;
    setTab("ai");
    setAiOpened(true);
  }, []);

  const select = (next: ToolTab) => {
    setTab(next);
    if (next === "ai") setAiOpened(true);
    const search = withToolTab(window.location.search, next);
    window.history.replaceState(null, "", `${window.location.pathname}${search}${window.location.hash}`);
  };

  const goToFreeTab = () => {
    select("actives");
    tabRefs.current.actives?.focus({ preventScroll: true });
    rootRef.current?.scrollIntoView({ block: "start" });
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const next = tab === "actives" ? "ai" : "actives";
    select(next);
    tabRefs.current[next]?.focus();
  };

  return (
    <div ref={rootRef} className="space-y-3 sm:space-y-5">
      <div
        role="tablist"
        aria-label={ai.tabsLabel}
        onKeyDown={onKeyDown}
        className="grid grid-cols-2 gap-1 rounded-2xl border border-border/70 bg-muted/50 p-1"
      >
        {TABS.map((id) => {
          const active = tab === id;
          const Icon = id === "actives" ? FlaskConical : Camera;
          return (
            <button
              key={id}
              ref={(node) => {
                tabRefs.current[id] = node;
              }}
              type="button"
              role="tab"
              id={`compat-tab-${id}`}
              data-testid={`compat-tab-${id}`}
              aria-selected={active}
              aria-controls={`compat-panel-${id}`}
              tabIndex={active ? 0 : -1}
              onClick={() => select(id)}
              className={cn(
                "relative flex min-h-11 min-w-0 items-center justify-center gap-1.5 rounded-xl px-1.5 transition-colors focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/60",
                active
                  ? "bg-card text-foreground shadow-sm ring-1 ring-primary/40"
                  : "text-muted-foreground hover:bg-card/60 hover:text-foreground",
              )}
            >
              <Icon className={cn("size-4 shrink-0", active && "text-primary")} aria-hidden />
              <span className="whitespace-nowrap text-[13px] font-semibold sm:text-sm">
                {id === "actives" ? ai.tabActives : ai.tabAi}
              </span>
              <span
                className={cn(
                  "absolute -top-2.5 right-1 whitespace-nowrap rounded-full px-1.5 text-[10px] font-bold leading-4 ring-2 ring-background",
                  id === "actives"
                    ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-100"
                    : "bg-violet-100 text-violet-800 dark:bg-violet-900 dark:text-violet-100",
                )}
              >
                {id === "actives" ? ai.tabActivesBadge : ai.tabAiBadge}
              </span>
            </button>
          );
        })}
      </div>

      <div
        role="tabpanel"
        id="compat-panel-actives"
        aria-labelledby="compat-tab-actives"
        hidden={tab !== "actives"}
      >
        <CompatibilityChecker locale={locale} />
      </div>
      <div role="tabpanel" id="compat-panel-ai" aria-labelledby="compat-tab-ai" hidden={tab !== "ai"}>
        {aiOpened ? <CompatibilityAiChecker locale={locale} onUseFreeTab={goToFreeTab} /> : null}
      </div>
    </div>
  );
}
