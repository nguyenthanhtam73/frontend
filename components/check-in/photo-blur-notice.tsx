"use client";

import type { LucideIcon } from "lucide-react";
import { AlertCircle } from "lucide-react";

import { Button } from "@/components/ui/button";

/** Soft photo-quality warning (blur, light, face). Does not block sending. */
export function PhotoBlurNotice({
  slot,
  message,
  icon: Icon = AlertCircle,
  retakeLabel,
  sendAnywayLabel,
  onRetake,
  onSendAnyway,
}: {
  slot: 0 | 1;
  message: string;
  icon?: LucideIcon;
  retakeLabel: string;
  sendAnywayLabel: string;
  onRetake: () => void;
  onSendAnyway: () => void;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="checkin-photo-blur-warning"
      data-slot={slot}
      className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2.5"
    >
      <p className="flex items-start gap-2 text-sm leading-snug text-foreground">
        <Icon className="mt-0.5 size-4 shrink-0 text-amber-700 dark:text-amber-300" aria-hidden />
        <span>{message}</span>
      </p>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <Button
          type="button"
          data-testid="checkin-photo-blur-retake"
          className="min-h-11 whitespace-normal text-center text-xs"
          onClick={onRetake}
        >
          {retakeLabel}
        </Button>
        <Button
          type="button"
          variant="outline"
          data-testid="checkin-photo-blur-send"
          className="min-h-11 whitespace-normal text-center text-xs"
          onClick={onSendAnyway}
        >
          {sendAnywayLabel}
        </Button>
      </div>
    </div>
  );
}
