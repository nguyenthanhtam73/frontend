"use client";

import { Globe, MoreHorizontal, MoreVertical, X } from "lucide-react";
import { useTranslations } from "next-intl";

import type { InAppBrowser, MobileOs } from "@/lib/handoff/in-app-browser";

/** A drawing of the app's top bar and menu: tap the dots, then the browser item. */
export function AppMenuGuide({ app, os }: { app: InAppBrowser; os: MobileOs }) {
  const t = useTranslations("handoff.guide");
  const vertical = os === "android" && (app === "facebook" || app === "messenger");
  const Dots = vertical ? MoreVertical : MoreHorizontal;
  const item = t(app);

  return (
    <figure data-testid="handoff-guide" data-app={app} className="w-full space-y-2">
      <div
        aria-hidden
        className="mx-auto w-full max-w-72 rounded-2xl border border-border bg-background p-3 text-left"
      >
        <div className="flex items-center gap-2">
          <X className="size-4 shrink-0 text-muted-foreground" />
          <span className="h-6 flex-1 rounded-full bg-muted" />
          <span className="relative inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary ring-2 ring-primary">
            <Dots className="size-5" />
            <StepBadge step={1} />
          </span>
        </div>
        <div className="mt-2 ml-auto w-[92%] space-y-1 rounded-xl border border-border bg-popover p-1.5 shadow-md">
          <MenuPlaceholder className="w-24" />
          <div className="relative flex items-center gap-2 rounded-lg bg-primary/10 px-2 py-2 ring-2 ring-primary">
            <Globe className="size-4 shrink-0 text-primary" />
            <span className="min-w-0 text-xs font-semibold leading-tight">{item}</span>
            <StepBadge step={2} />
          </div>
          <MenuPlaceholder className="w-16" />
        </div>
      </div>
      <figcaption className="text-sm leading-snug text-pretty text-muted-foreground">
        {t("caption", { menu: vertical ? "⋮" : "⋯", item })}
      </figcaption>
    </figure>
  );
}

function StepBadge({ step }: { step: number }) {
  return (
    <span className="absolute -top-2 -left-2 inline-flex size-5 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-primary-foreground">
      {step}
    </span>
  );
}

function MenuPlaceholder({ className }: { className: string }) {
  return (
    <div className="flex items-center gap-2 px-2 py-1">
      <span className="size-4 rounded bg-muted" />
      <span className={`h-2 rounded-full bg-muted ${className}`} />
    </div>
  );
}
