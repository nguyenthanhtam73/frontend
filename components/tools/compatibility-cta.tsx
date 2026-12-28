"use client";

import { ArrowRight, Sparkles } from "lucide-react";

import { ButtonLink } from "@/components/ui/button-link";
import { Link } from "@/i18n/navigation";
import { buildAuthHrefWithNext } from "@/lib/auth/return-path";
import type { CompatibilityToolCopy } from "@/lib/tools/compatibility/copy";
import { useHasAppSession } from "@/lib/use-show-guest-nav";

const CABINET_PATH = "/cabinet";

export function CompatibilityCta({
  copy,
  signedInMessage,
}: {
  copy: CompatibilityToolCopy;
  /** Replaces the "sign in" pitch where the reader already has a session. */
  signedInMessage?: string;
}) {
  const signedIn = useHasAppSession();

  return (
    <aside
      data-testid="compatibility-cta"
      className="space-y-4 rounded-3xl border border-primary/30 bg-primary/[0.08] px-4 py-5 text-center sm:px-8 sm:py-6"
    >
      <Sparkles className="mx-auto size-6 text-primary" aria-hidden />
      <p className="text-pretty text-base font-semibold leading-relaxed">
        {signedIn && signedInMessage ? signedInMessage : copy.ctaMessage}
      </p>
      <ButtonLink
        href={signedIn ? CABINET_PATH : buildAuthHrefWithNext("/register", CABINET_PATH)}
        size="lg"
        className="h-12 w-full gap-2 px-6 text-base sm:w-auto"
      >
        {copy.ctaButton}
        <ArrowRight className="size-4" aria-hidden />
      </ButtonLink>
      {signedIn ? null : (
        <p>
          <Link
            href={buildAuthHrefWithNext("/login", CABINET_PATH)}
            className="inline-flex min-h-11 items-center text-sm font-medium text-primary underline underline-offset-4"
          >
            {copy.ctaLogin}
          </Link>
        </p>
      )}
    </aside>
  );
}
