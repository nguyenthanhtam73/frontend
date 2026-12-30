"use client";

import { CalendarCheck, RefreshCw, UserPlus } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button-link";
import { Card, CardContent } from "@/components/ui/card";
import { Link } from "@/i18n/navigation";
import { FUNNEL_EVENTS, trackFunnelEvent } from "@/lib/analytics/funnel";
import { buildAuthHrefWithNext } from "@/lib/auth/return-path";
import {
  isGuestCheckInPhotosMissing,
  type GuestCheckInClaimReason,
} from "@/lib/check-in/claim-guest-check-in";
import type { GuestCheckInPayload } from "@/lib/check-in/guest-check-in-persist";

const GUEST_CHECKIN_AUTH_NEXT = "/check-in";

export function GuestLocalCheckInCard({
  payload,
  onRedo,
  variant = "guest",
  claimReason = null,
  onRetryClaim,
  claiming = false,
}: {
  payload: GuestCheckInPayload;
  onRedo: () => void;
  variant?: "guest" | "retry";
  claimReason?: GuestCheckInClaimReason | null;
  onRetryClaim?: () => void;
  claiming?: boolean;
}) {
  const t = useTranslations("checkIn.guestLocal");
  const photosMissing = isGuestCheckInPhotosMissing(claimReason);
  const isRetry = variant === "retry";

  return (
    <Card
      className="border-primary/30 bg-gradient-to-br from-primary/[0.08] via-background to-emerald-500/[0.05]"
      data-testid={isRetry ? "guest-checkin-retry" : "guest-checkin-saved"}
    >
      <CardContent className="space-y-4 p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">
            <CalendarCheck className="size-5" aria-hidden />
          </span>
          <div className="min-w-0 space-y-1">
            <p className="text-base font-semibold leading-snug">
              {isRetry ? t("retryTitle") : t("savedTitle")}
            </p>
            <p className="text-sm leading-relaxed text-muted-foreground">
              {isRetry ? t("retryBody") : t("savedBody")}
            </p>
            {isRetry && photosMissing ? (
              <p
                className="text-sm leading-relaxed text-amber-800 dark:text-amber-200"
                data-testid="guest-checkin-photos-missing"
              >
                {t("retryPhotosMissing")}
              </p>
            ) : null}
            {payload.userNote.trim() ? (
              <p className="break-words text-sm leading-snug text-foreground/90">
                “{payload.userNote.trim()}”
              </p>
            ) : null}
          </div>
        </div>
        {isRetry ? (
          <Button
            type="button"
            size="lg"
            className="min-h-12 w-full max-w-full gap-2 whitespace-normal text-base font-bold"
            data-testid="guest-checkin-retry-cta"
            disabled={claiming}
            onClick={onRetryClaim}
          >
            <RefreshCw
              className={`size-5 shrink-0 ${claiming ? "animate-spin" : ""}`}
              aria-hidden
            />
            {claiming ? t("retrying") : t("retryCta")}
          </Button>
        ) : (
          <ButtonLink
            href={buildAuthHrefWithNext("/register", GUEST_CHECKIN_AUTH_NEXT)}
            size="lg"
            className="min-h-12 w-full gap-1.5 text-sm font-bold max-sm:whitespace-nowrap sm:gap-2 sm:text-base"
            data-testid="guest-checkin-register-cta"
            onClick={() =>
              trackFunnelEvent(FUNNEL_EVENTS.signupCtaClick, {
                surface: "guest_checkin_saved",
                intent: "register",
              })
            }
          >
            <UserPlus className="size-5 shrink-0" aria-hidden />
            {t("registerCta")}
          </ButtonLink>
        )}
        {isRetry ? null : (
          <Link
            href={buildAuthHrefWithNext("/login", GUEST_CHECKIN_AUTH_NEXT)}
            className="block text-center text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
            onClick={() =>
              trackFunnelEvent(FUNNEL_EVENTS.signupCtaClick, {
                surface: "guest_checkin_saved",
                intent: "login",
              })
            }
          >
            {t("loginCta")}
          </Link>
        )}
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-auto min-h-11 w-full whitespace-normal text-xs leading-relaxed text-muted-foreground"
          data-testid="guest-checkin-redo"
          disabled={claiming}
          onClick={onRedo}
        >
          {t("redo")}
        </Button>
      </CardContent>
    </Card>
  );
}

export function GuestCheckInHint() {
  const t = useTranslations("checkIn.guestLocal");
  return (
    <p
      className="rounded-xl border border-dashed border-primary/25 bg-primary/[0.04] px-3.5 py-2.5 text-xs leading-relaxed text-muted-foreground"
      data-testid="guest-checkin-hint"
    >
      {t("hint")}
    </p>
  );
}
