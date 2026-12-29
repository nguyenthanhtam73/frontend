"use client";

import { ArrowRight } from "lucide-react";

import { ButtonLink } from "@/components/ui/button-link";
import { useHasAppSession } from "@/lib/use-show-guest-nav";

/**
 * Signup button for guests, plain app link once there is a session. The server
 * renders the signup link, which the traffic tracker counts on click.
 */
export function AccountCta({
  signupHref,
  memberHref,
  signupLabel,
  memberLabel,
}: {
  signupHref: string;
  memberHref: string;
  signupLabel: string;
  memberLabel: string;
}) {
  const member = useHasAppSession();
  return (
    <ButtonLink href={member ? memberHref : signupHref} className="h-12 w-full gap-2 text-base" data-testid="account-cta">
      {member ? memberLabel : signupLabel}
      <ArrowRight className="size-4 shrink-0" aria-hidden />
    </ButtonLink>
  );
}
