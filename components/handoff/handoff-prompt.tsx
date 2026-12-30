"use client";

import { ExternalLink, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { getRefreshToken } from "@/lib/auth-token";
import { probeHandoff } from "@/lib/handoff/api";
import { detectMobileOs } from "@/lib/handoff/in-app-browser";
import { isHandoffPromptRolloutEnabled } from "@/lib/handoff/rollout";
import { HANDOFF_PATH, localePath } from "@/lib/handoff/links";
import { useInAppBrowser } from "@/lib/handoff/use-in-app-browser";

export const HANDOFF_DISMISS_KEY = "dadiary_handoff_prompt_dismissed";

function wasDismissed(): boolean {
  try {
    return localStorage.getItem(HANDOFF_DISMISS_KEY) === "1";
  } catch {
    return false;
  }
}

/**
 * "Open DaDiary in Chrome / Safari". Renders only for a signed-in person inside
 * Facebook, TikTok or Zalo, and only while the API offers the handoff.
 * The Settings copy is not dismissible, so there is a way back after "Later".
 */
export function HandoffPrompt({
  returnPath,
  dismissible = true,
}: {
  returnPath: string;
  dismissible?: boolean;
}) {
  const t = useTranslations("handoff.prompt");
  const locale = useLocale();
  const app = useInAppBrowser();
  const [visible, setVisible] = useState(false);

  const os = detectMobileOs(typeof navigator !== "undefined" ? navigator.userAgent : "");

  useEffect(() => {
    if (!isHandoffPromptRolloutEnabled() || !app || !getRefreshToken() || (dismissible && wasDismissed())) return;
    let alive = true;
    void probeHandoff().then((available) => {
      if (alive) setVisible(available);
    });
    return () => {
      alive = false;
    };
  }, [app, dismissible]);

  if (!app || !visible) return null;

  const browser = os === "ios" ? "Safari" : "Chrome";

  return (
    <aside
      data-testid="handoff-prompt"
      className="relative w-full rounded-2xl border border-primary/30 bg-gradient-to-br from-primary/10 to-accent/60 p-4 dark:from-primary/15 dark:to-accent/40"
    >
      <div className={`flex items-start gap-3 ${dismissible ? "pr-8" : ""}`}>
        <span
          aria-hidden
          className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground"
        >
          <ExternalLink className="size-5" />
        </span>
        <div className="min-w-0 space-y-0.5">
          <h3 className="text-sm font-semibold leading-snug">{t("title", { browser })}</h3>
          <p className="text-sm leading-relaxed text-muted-foreground">
            {t(os === "ios" ? "bodyIos" : "body")}
          </p>
        </div>
      </div>
      <Button
        type="button"
        data-testid="handoff-prompt-open"
        className="mt-3 h-auto min-h-11 w-full rounded-full text-sm font-semibold"
        // A full load, so no pixel is running when the token reaches the URL.
        onClick={() =>
          window.location.assign(
            `${localePath(locale, HANDOFF_PATH)}?next=${encodeURIComponent(returnPath)}`,
          )
        }
      >
        {t("cta", { browser })}
      </Button>
      {dismissible ? (
        <button
          type="button"
          data-testid="handoff-prompt-dismiss"
          aria-label={t("dismiss")}
          className="absolute top-1 right-1 inline-flex size-11 items-center justify-center rounded-full text-muted-foreground"
          onClick={() => {
            try {
              localStorage.setItem(HANDOFF_DISMISS_KEY, "1");
            } catch {
              // Private mode: hidden for this visit only.
            }
            setVisible(false);
          }}
        >
          <X className="size-4" aria-hidden />
        </button>
      ) : null}
    </aside>
  );
}
