"use client";

import { Clock, KeyRound, Loader2, LogIn, ShieldAlert, UserRound, WifiOff } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";

import { HandoffDone } from "@/components/handoff/handoff-done";
import {
  EmailPill,
  HANDOFF_BUTTON,
  HandoffCard,
  HandoffSpinner,
  leaveHandoff,
} from "@/components/handoff/handoff-ui";
import { Button } from "@/components/ui/button";
import { buildAuthHrefWithNext } from "@/lib/auth/return-path";
import { getAccessToken, getRefreshToken } from "@/lib/auth-token";
import { acceptHandoff, previewHandoff, type HandoffPreview } from "@/lib/handoff/api";
import { handoffReturnPath } from "@/lib/handoff/links";
import { useAuthStore } from "@/lib/stores/auth-store";

type ReceiveState =
  | { kind: "checking" }
  | { kind: "confirm"; preview: HandoffPreview; busy: boolean }
  | { kind: "done"; returnPath: string }
  | { kind: "invalid" | "unavailable" | "network" | "rate_limited" };

/** In Chrome / Safari: show whose session this is, and sign in only on a tap. */
export function HandoffReceive({ token, next }: { token: string; next: string }) {
  const t = useTranslations("handoff");
  const locale = useLocale();
  const currentEmail = useAuthStore((s) => s.user?.email);
  const [state, setState] = useState<ReceiveState>({ kind: "checking" });

  const check = useCallback(async () => {
    setState({ kind: "checking" });
    const result = await previewHandoff(token);
    if (!result.ok) {
      setState({ kind: result.reason === "mismatch" ? "unavailable" : result.reason });
      return;
    }
    if (result.data.current_account === "other") void useAuthStore.getState().refresh();
    setState({ kind: "confirm", preview: result.data, busy: false });
  }, [token]);

  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void check();
  }, [check]);

  const accept = async (preview: HandoffPreview, replace: boolean) => {
    setState({ kind: "confirm", preview, busy: true });
    const result = await acceptHandoff(token, replace);
    if (result.ok) {
      setState({
        kind: "done",
        returnPath: handoffReturnPath(result.data.returnPath ?? preview.return_path),
      });
      return;
    }
    // Someone signed in between preview and confirm: ask again.
    if (result.reason === "mismatch") return void check();
    setState({ kind: result.reason });
  };

  const signedIn = () => Boolean(getRefreshToken() || getAccessToken());
  const leave = () =>
    leaveHandoff(locale, signedIn() ? next : buildAuthHrefWithNext("/login", next));
  const leaveButton = () => (
    <Button type="button" data-testid="handoff-leave" className={HANDOFF_BUTTON} onClick={leave}>
      {signedIn() ? t("problem.home") : t("problem.signIn")}
    </Button>
  );

  if (state.kind === "done") return <HandoffDone returnPath={state.returnPath} />;

  if (state.kind === "checking") {
    return (
      <HandoffCard testId="handoff-checking" icon={KeyRound} title={t("metaTitle")}>
        <HandoffSpinner label={t("receive.checking")} />
      </HandoffCard>
    );
  }

  if (state.kind === "invalid") {
    const signed = signedIn();
    return (
      <HandoffCard
        testId="handoff-expired"
        icon={Clock}
        tone="muted"
        title={t("expired.title")}
        body={t(signed ? "expired.receiveSignedIn" : "expired.receiveSignIn")}
      >
        {leaveButton()}
      </HandoffCard>
    );
  }

  if (state.kind === "unavailable") {
    return (
      <HandoffCard
        testId="handoff-unavailable"
        icon={LogIn}
        tone="muted"
        title={t("problem.unavailableTitle")}
        body={t("problem.unavailableBody")}
      >
        {leaveButton()}
      </HandoffCard>
    );
  }

  if (state.kind === "network" || state.kind === "rate_limited") {
    const offline = state.kind === "network";
    return (
      <HandoffCard
        testId={offline ? "handoff-network" : "handoff-rate-limited"}
        icon={offline ? WifiOff : Clock}
        tone="muted"
        title={t(offline ? "problem.networkTitle" : "problem.busyTitle")}
        body={t(offline ? "problem.networkBody" : "problem.busyBody")}
      >
        <Button
          type="button"
          data-testid="handoff-retry"
          className={HANDOFF_BUTTON}
          onClick={() => void check()}
        >
          {t("problem.retry")}
        </Button>
      </HandoffCard>
    );
  }

  if (state.kind !== "confirm") return null;
  const { preview, busy } = state;
  const account = preview.current_account;
  const spinner = busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null;

  return (
    <HandoffCard
      testId={`handoff-confirm-${account}`}
      icon={account === "other" ? ShieldAlert : UserRound}
      title={t(
        account === "other"
          ? "receive.otherTitle"
          : account === "same"
            ? "receive.sameTitle"
            : "receive.confirmTitle",
      )}
    >
      {account === "other" ? (
        <>
          {currentEmail ? <EmailPill label={t("receive.current")} email={currentEmail} /> : null}
          <EmailPill label={t("receive.next")} email={preview.email_masked} />
        </>
      ) : (
        <EmailPill email={preview.email_masked} />
      )}

      {!preview.same_network && account !== "same" ? (
        <p
          data-testid="handoff-other-network"
          className="w-full rounded-2xl border border-amber-300/70 bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-950 dark:border-amber-500/30 dark:bg-amber-950/40 dark:text-amber-100"
        >
          {t("receive.network")}
        </p>
      ) : null}

      <Button
        type="button"
        data-testid="handoff-confirm"
        className={HANDOFF_BUTTON}
        disabled={busy}
        onClick={() => {
          if (account === "same") {
            setState({ kind: "done", returnPath: handoffReturnPath(preview.return_path) });
            return;
          }
          void accept(preview, account === "other");
        }}
      >
        {spinner}
        {busy
          ? t("receive.signingIn")
          : t(
              account === "other"
                ? "receive.switch"
                : account === "same"
                  ? "receive.continue"
                  : "receive.confirm",
            )}
      </Button>

      {account !== "same" ? (
        <Button
          type="button"
          variant="ghost"
          data-testid="handoff-decline"
          className="min-h-11 rounded-full px-5 text-muted-foreground"
          disabled={busy}
          onClick={leave}
        >
          {t(account === "other" ? "receive.keep" : "receive.notMe")}
        </Button>
      ) : null}
    </HandoffCard>
  );
}
