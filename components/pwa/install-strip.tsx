"use client";

import { X, type LucideIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { IconDismissButton } from "@/components/ui/icon-dismiss-button";

/**
 * Slim install prompt that takes its own row above the page, so it never covers
 * content or collides with anything pinned to the bottom edge.
 */
export function InstallStrip({
  icon: Icon,
  label,
  title,
  action,
  onAction,
  busy = false,
  dismissLabel,
  onDismiss,
}: {
  icon: LucideIcon;
  label: string;
  title: string;
  action: string;
  onAction: () => void;
  busy?: boolean;
  dismissLabel: string;
  onDismiss: () => void;
}) {
  return (
    <div role="region" aria-label={label} data-install-strip className="border-b border-primary/20 bg-primary/[0.06]">
      <div className="mx-auto flex w-full max-w-6xl items-center gap-2 py-1 pl-3 pr-1 sm:gap-3 sm:pl-6 sm:pr-4">
        <span aria-hidden className="inline-flex size-7 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary">
          <Icon className="size-4" />
        </span>
        <p className="line-clamp-2 min-w-0 flex-1 text-xs font-semibold leading-snug text-foreground sm:text-sm">
          {title}
        </p>
        <Button size="sm" className="min-h-9 shrink-0" onClick={onAction} disabled={busy}>
          {action}
        </Button>
        <IconDismissButton
          onClick={onDismiss}
          ariaLabel={dismissLabel}
          className="text-muted-foreground hover:text-foreground"
        >
          <X className="size-4" aria-hidden />
        </IconDismissButton>
      </div>
    </div>
  );
}
