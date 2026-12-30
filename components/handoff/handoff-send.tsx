"use client";

import { Check, Clock, Copy, Globe } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";

import { AppMenuGuide } from "@/components/handoff/app-menu-guide";
import {
  HANDOFF_BUTTON,
  HandoffCard,
  HandoffSpinner,
  leaveHandoff,
} from "@/components/handoff/handoff-ui";
import { Button, buttonVariants } from "@/components/ui/button";
import { getRefreshToken } from "@/lib/auth-token";
import { mintHandoff } from "@/lib/handoff/api";
import { isHandoffPromptRolloutEnabled } from "@/lib/handoff/rollout";
import { detectMobileOs, IN_APP_NAMES, type InAppBrowser } from "@/lib/handoff/in-app-browser";
import { externalOpener, handoffUrl, localePath } from "@/lib/handoff/links";
import { stripHandoffToken } from "@/lib/handoff/token";
import { copyText } from "@/lib/mascot/game/caro-share";
import { cn } from "@/lib/utils";

type SendState =
  | { kind: "loading" }
  /** `deadline` is null for a token this document did not mint. */
  | { kind: "ready"; url: string; deadline: number | null }
  | { kind: "expired" }
  /** No token: the person signs in again on the other side. */
  | { kind: "plain"; url: string };

/** Inside Facebook / TikTok / Zalo: get the person out to a real browser. */
export function HandoffSend({
  app,
  next,
  carriedToken,
}: {
  app: InAppBrowser;
  next: string;
  carriedToken: string | null;
}) {
  const t = useTranslations("handoff");
  const locale = useLocale();
  const os = detectMobileOs(navigator.userAgent);
  const browser = os === "ios" ? "Safari" : "Chrome";
  const [state, setState] = useState<SendState>({ kind: "loading" });
  const [copied, setCopied] = useState<boolean | null>(null);
  const [now, setNow] = useState(() => Date.now());

  // The token also goes on this page's own URL, so the app's "Open in browser"
  // menu item carries the session. Nothing on this route reads or reports URLs.
  const showToken = useCallback(
    (token: string, deadline: number | null) => {
      window.history.replaceState(
        null,
        "",
        `${window.location.pathname}?next=${encodeURIComponent(next)}#t=${token}`,
      );
      setState({ kind: "ready", url: handoffUrl(window.location.origin, locale, token), deadline });
    },
    [locale, next],
  );

  const plain = useCallback(() => {
    setState({ kind: "plain", url: `${window.location.origin}${localePath(locale, next)}` });
  }, [locale, next]);

  const mint = useCallback(async () => {
    setState({ kind: "loading" });
    setCopied(null);
    const minted = await mintHandoff(next);
    if (!minted) return plain();
    setNow(Date.now());
    showToken(minted.token, Date.now() + minted.expiresIn * 1000);
  }, [next, plain, showToken]);

  // Once only: every mint revokes the one before it.
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    if (carriedToken) showToken(carriedToken, null);
    else if (!isHandoffPromptRolloutEnabled()) plain();
    else if (getRefreshToken()) void mint();
    else plain();
  }, [carriedToken, mint, plain, showToken]);

  const deadline = state.kind === "ready" ? state.deadline : null;
  useEffect(() => {
    if (!deadline) return;
    const tick = () => {
      if (Date.now() < deadline) {
        setNow(Date.now());
        return;
      }
      stripHandoffToken();
      setState({ kind: "expired" });
    };
    const id = setInterval(tick, 1000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [deadline]);

  const later = (
    <Button
      type="button"
      variant="ghost"
      data-testid="handoff-later"
      className="min-h-11 rounded-full px-5 text-muted-foreground"
      onClick={() => leaveHandoff(locale, next)}
    >
      {t("send.later")}
    </Button>
  );

  if (state.kind === "expired") {
    return (
      <HandoffCard testId="handoff-expired" icon={Clock} tone="muted" title={t("expired.title")}>
        <Button
          type="button"
          data-testid="handoff-new-link"
          className={HANDOFF_BUTTON}
          onClick={() => void mint()}
        >
          {t("expired.send")}
        </Button>
        {later}
      </HandoffCard>
    );
  }

  const url = state.kind === "loading" ? null : state.url;
  const opener = url ? externalOpener({ app, os, userAgent: navigator.userAgent, url }) : null;
  const secondsLeft = deadline ? Math.max(0, Math.ceil((deadline - now) / 1000)) : null;
  const time =
    secondsLeft === null
      ? null
      : `${Math.floor(secondsLeft / 60)}:${String(secondsLeft % 60).padStart(2, "0")}`;

  return (
    <HandoffCard
      testId="handoff-send"
      icon={Globe}
      title={t("send.title", { browser })}
      body={t(
        state.kind === "plain"
          ? "send.bodyPlain"
          : os === "ios"
            ? "send.bodyIos"
            : "send.body",
        { app: IN_APP_NAMES[app], browser },
      )}
    >
      {!url ? (
        <HandoffSpinner label={t("send.preparing")} />
      ) : (
        <>
          {opener?.primary ? (
            <>
              <a
                href={opener.href}
                data-testid="handoff-open"
                referrerPolicy="no-referrer"
                className={cn(buttonVariants(), HANDOFF_BUTTON)}
              >
                {t("send.open", { browser })}
              </a>
              <p className="flex w-full items-center gap-3 text-xs text-muted-foreground">
                <span aria-hidden className="h-px flex-1 bg-border" />
                {t("send.stuck")}
                <span aria-hidden className="h-px flex-1 bg-border" />
              </p>
            </>
          ) : null}

          <AppMenuGuide app={app} os={os} />

          <Button
            type="button"
            variant={opener?.primary ? "outline" : "default"}
            data-testid="handoff-copy"
            className={HANDOFF_BUTTON}
            onClick={() => void copyText(url).then(setCopied)}
          >
            {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
            {t("copy.cta")}
          </Button>

          {opener && !opener.primary ? (
            <a
              href={opener.href}
              data-testid="handoff-open"
              referrerPolicy="no-referrer"
              className={cn(buttonVariants({ variant: "link" }), "min-h-11 text-sm")}
            >
              {t("send.tryOpen", { browser })}
            </a>
          ) : null}

          {copied !== null ? (
            <p role="status" data-testid="handoff-copied" className="text-sm font-medium text-primary">
              {copied ? t("copy.done", { browser }) : t("copy.failed")}
            </p>
          ) : null}
          {copied === false ? (
            <p className="w-full rounded-xl bg-muted p-3 text-left text-xs break-all select-all">{url}</p>
          ) : null}

          {state.kind === "ready" ? (
            <p data-testid="handoff-warning" className="text-xs leading-relaxed text-muted-foreground">
              {t("copy.warn")}
              {time ? <span className="block tabular-nums">{t("copy.ttl", { time })}</span> : null}
            </p>
          ) : null}
        </>
      )}
      {later}
    </HandoffCard>
  );
}
