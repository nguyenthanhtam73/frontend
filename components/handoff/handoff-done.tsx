"use client";

import { BellRing, Check, Loader2, SquarePlus } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";

import {
  HANDOFF_BUTTON,
  HandoffCard,
  HandoffSpinner,
  leaveHandoff,
} from "@/components/handoff/handoff-ui";
import { IosInstallSteps } from "@/components/pwa/ios-install-banner";
import { Button } from "@/components/ui/button";
import { useActivationPushPrompt } from "@/lib/hooks/use-activation-push";
import { isIosDevice, isPwaCapableIosBrowser, isStandalone } from "@/lib/pwa/ios";
import { getLocalPushEnabled } from "@/lib/web-push";

/**
 * Signed in, in a real browser: the first place a notification can be offered.
 * iOS only pushes to Home Screen apps, so there it guides that instead.
 */
export function HandoffDone({ returnPath }: { returnPath: string }) {
  const t = useTranslations("handoff.done");
  const locale = useLocale();
  const [needsHomeScreen] = useState(
    () => isIosDevice() && !isStandalone() && isPwaCapableIosBrowser(),
  );
  const push = useActivationPushPrompt({ surface: "handoff", mode: "pre_checkin" });
  const enabled = !push.visible && push.ready && getLocalPushEnabled();

  const continueButton = (
    <Button
      type="button"
      data-testid="handoff-continue"
      variant={needsHomeScreen ? "outline" : "default"}
      className={HANDOFF_BUTTON}
      onClick={() => leaveHandoff(locale, returnPath)}
    >
      {t("continue")}
    </Button>
  );

  if (needsHomeScreen) {
    return (
      <HandoffCard testId="handoff-done-ios" icon={SquarePlus} title={t("iosTitle")}>
        <SignedInChip label={t("signedIn")} />
        <div className="w-full text-left">
          <IosInstallSteps />
        </div>
        <p className="text-sm leading-relaxed text-muted-foreground">{t("iosNote")}</p>
        {continueButton}
      </HandoffCard>
    );
  }

  if (!push.ready) {
    return (
      <HandoffCard testId="handoff-done" icon={Check} tone="success" title={t("signedIn")}>
        <HandoffSpinner label="" />
      </HandoffCard>
    );
  }

  if (push.visible) {
    return (
      <HandoffCard
        testId="handoff-done-push"
        icon={BellRing}
        title={t("pushTitle")}
        body={t("pushBody")}
      >
        <SignedInChip label={t("signedIn")} />
        <Button
          type="button"
          data-testid="handoff-push-enable"
          className={HANDOFF_BUTTON}
          disabled={push.enabling}
          onClick={() => void push.enable()}
        >
          {push.enabling ? (
            <Loader2 className="size-4 animate-spin" aria-hidden />
          ) : (
            <BellRing className="size-4" aria-hidden />
          )}
          {push.enabling ? t("enabling") : t("enable")}
        </Button>
        {push.error ? (
          <p role="alert" className="text-sm text-destructive">
            {t("failed")}
          </p>
        ) : null}
        <Button
          type="button"
          variant="ghost"
          data-testid="handoff-push-later"
          className="min-h-11 rounded-full px-5 text-muted-foreground"
          disabled={push.enabling}
          onClick={push.dismiss}
        >
          {t("later")}
        </Button>
      </HandoffCard>
    );
  }

  return (
    <HandoffCard
      testId="handoff-done"
      icon={enabled ? BellRing : Check}
      tone="success"
      title={enabled ? t("enabled") : t("signedIn")}
    >
      {continueButton}
    </HandoffCard>
  );
}

function SignedInChip({ label }: { label: string }) {
  return (
    <p className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
      <Check className="size-3.5" aria-hidden />
      {label}
    </p>
  );
}
