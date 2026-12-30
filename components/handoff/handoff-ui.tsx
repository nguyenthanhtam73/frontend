"use client";

import type { LucideIcon } from "lucide-react";
import { Loader2 } from "lucide-react";
import type { ReactNode } from "react";

import { Logo } from "@/components/site/logo";
import { localePath } from "@/lib/handoff/links";
import { stripHandoffToken } from "@/lib/handoff/token";
import { cn } from "@/lib/utils";

export const HANDOFF_BUTTON =
  "h-auto min-h-12 w-full whitespace-normal rounded-full px-4 py-2 text-base font-semibold";

/**
 * Leaving is always a full load: the pixels and analytics this page skips must
 * only ever start on a clean URL.
 */
export function leaveHandoff(locale: string, path: string): void {
  stripHandoffToken();
  window.location.replace(localePath(locale, path));
}

export function HandoffShell({ children }: { children: ReactNode }) {
  return (
    <div className="relative flex min-h-dvh w-full flex-col items-center overflow-x-hidden px-4 pt-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-gradient-to-b from-primary/15 via-accent/40 to-transparent dark:from-primary/10 dark:via-accent/20"
      />
      <Logo className="relative" />
      <div className="relative flex w-full max-w-sm flex-1 flex-col justify-center py-4 sm:max-w-md">
        {children}
      </div>
    </div>
  );
}

export function HandoffCard({
  testId,
  icon: Icon,
  tone = "primary",
  title,
  body,
  children,
}: {
  testId: string;
  icon: LucideIcon;
  tone?: "primary" | "muted" | "success";
  title: string;
  body?: string;
  children?: ReactNode;
}) {
  return (
    <section
      data-testid={testId}
      className="w-full rounded-3xl border border-border/70 bg-card px-5 py-6 text-center shadow-lg shadow-primary/5 sm:px-8"
    >
      <span
        aria-hidden
        className={cn(
          "mx-auto inline-flex size-14 items-center justify-center rounded-full ring-8",
          tone === "muted"
            ? "bg-muted text-muted-foreground ring-muted/50"
            : tone === "success"
              ? "bg-primary text-primary-foreground ring-primary/15"
              : "bg-primary/15 text-primary ring-primary/5",
        )}
      >
        <Icon className="size-7" />
      </span>
      <h1 className="mt-4 text-xl font-semibold leading-snug tracking-tight text-balance">{title}</h1>
      {body ? (
        <p className="mt-1.5 text-sm leading-relaxed text-pretty text-muted-foreground">{body}</p>
      ) : null}
      {children ? <div className="mt-5 flex flex-col items-center gap-3">{children}</div> : null}
    </section>
  );
}

export function HandoffSpinner({ label }: { label: string }) {
  return (
    <p
      role="status"
      data-testid="handoff-loading"
      className="flex items-center justify-center gap-2 py-4 text-sm text-muted-foreground"
    >
      <Loader2 className="size-5 animate-spin text-primary" aria-hidden />
      {label}
    </p>
  );
}

export function EmailPill({ email, label }: { email: string; label?: string }) {
  return (
    <div className="w-full rounded-2xl border border-border/70 bg-muted px-4 py-3">
      {label ? <p className="text-xs text-muted-foreground">{label}</p> : null}
      <p className="text-base font-semibold break-all" data-testid="handoff-email">
        {email}
      </p>
    </div>
  );
}
