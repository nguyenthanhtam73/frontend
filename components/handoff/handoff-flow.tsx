"use client";

import { useLocale } from "next-intl";
import { useEffect, useState } from "react";

import { HandoffReceive } from "@/components/handoff/handoff-receive";
import { HandoffSend } from "@/components/handoff/handoff-send";
import { HandoffShell, leaveHandoff } from "@/components/handoff/handoff-ui";
import { buildAuthHrefWithNext } from "@/lib/auth/return-path";
import { getAccessToken, getRefreshToken } from "@/lib/auth-token";
import { readInAppBrowser, type InAppBrowser } from "@/lib/handoff/in-app-browser";
import { handoffReturnPath } from "@/lib/handoff/links";
import { takeHandoffToken } from "@/lib/handoff/token";

type View =
  | { kind: "send"; app: InAppBrowser; next: string; carriedToken: string | null }
  | { kind: "receive"; token: string; next: string };

export function HandoffFlow() {
  const locale = useLocale();
  const [view, setView] = useState<View | null>(null);

  useEffect(() => {
    const token = takeHandoffToken();
    const next = handoffReturnPath(new URLSearchParams(window.location.search).get("next"));
    const app = readInAppBrowser();
    const signedIn = Boolean(getRefreshToken() || getAccessToken());
    if (app) {
      // Never exchange inside the in-app browser; pass a received token along.
      setView({ kind: "send", app, next, carriedToken: signedIn ? null : token });
    } else if (token) {
      setView({ kind: "receive", token, next });
    } else {
      // Nothing to receive: the app's own menu opened a link with no token.
      leaveHandoff(locale, signedIn ? next : buildAuthHrefWithNext("/login", next));
    }
  }, [locale]);

  return (
    <HandoffShell>
      {view?.kind === "send" ? (
        <HandoffSend app={view.app} next={view.next} carriedToken={view.carriedToken} />
      ) : view?.kind === "receive" ? (
        <HandoffReceive token={view.token} next={view.next} />
      ) : null}
    </HandoffShell>
  );
}
