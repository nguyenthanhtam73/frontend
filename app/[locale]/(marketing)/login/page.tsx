"use client";

import { Mail } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";

import {
  AUTH_BUTTON_CLASS,
  AUTH_INPUT_CLASS,
  EmailCodeFlow,
} from "@/components/auth/email-code-flow";
import { useFinishSignIn } from "@/components/auth/use-finish-sign-in";
import { CheckoutPlanSummary } from "@/components/pricing/checkout-plan-summary";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Link } from "@/i18n/navigation";
import { apiBaseUrl } from "@/lib/api";
import { getApiErrorMessage, type ApiEnvelope } from "@/lib/api-envelope";
import { fetchAuthMethods, type AuthMethods } from "@/lib/auth/email-codes";
import { readAuthReturnPathFromSearch } from "@/lib/auth/return-path";
import {
  clearLoginPrefillEmail,
  readLoginPrefillEmail,
} from "@/lib/auth/register-email-taken";
import { isGuestRoutineSaveReturn } from "@/lib/onboarding/claim-guest-coach-welcome";
import { buildAuthHref } from "@/lib/premium/checkout-intent";
import { useCheckoutIntent } from "@/lib/premium/use-checkout-intent";
import type { AuthUser } from "@/lib/stores/auth-store";

/** `?mode=` of each view, so reload and the Android back button keep their place. */
const MODE_EMAIL_CODE = "email-code";
const MODE_FORGOT = "forgot";

function loginUrlWithMode(mode: string | null): string {
  const params = new URLSearchParams(window.location.search);
  if (mode) params.set("mode", mode);
  else params.delete("mode");
  const query = params.toString();
  return `${window.location.pathname}${query ? `?${query}` : ""}`;
}

export default function LoginPage() {
  return (
    <Suspense fallback={<LoginPageFallback />}>
      <LoginPageInner />
    </Suspense>
  );
}

function LoginPageFallback() {
  return (
    <div className="mx-auto max-w-md space-y-6 px-4 py-8 sm:py-16">
      <div className="mx-auto h-8 w-40 animate-pulse rounded-md bg-muted" />
      <div className="h-56 animate-pulse rounded-xl bg-muted" />
    </div>
  );
}

function LoginPageInner() {
  const t = useTranslations("auth");
  const tCode = useTranslations("authCode");
  const searchParams = useSearchParams();
  const checkoutIntent = useCheckoutIntent(searchParams);
  const returnPath = useMemo(
    () => readAuthReturnPathFromSearch(searchParams),
    [searchParams],
  );
  const finishSignIn = useFinishSignIn({ checkoutIntent, returnPath });
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [passwordWasReset, setPasswordWasReset] = useState(false);
  /** Undefined while asking; null when the API cannot say. */
  const [methods, setMethods] = useState<AuthMethods | null | undefined>(undefined);
  const pushedMode = useRef(false);

  useEffect(() => {
    let live = true;
    void fetchAuthMethods().then((value) => {
      if (live) setMethods(value);
    });
    return () => {
      live = false;
    };
  }, []);

  // Register 409 hands the address over in this tab only. Drop it after the
  // field is filled so a later visit does not refill it, and so it never sits
  // on the URL. The timeout is cancelled if this effect re-runs immediately
  // (strict mode) so the second read still sees the value.
  useEffect(() => {
    const prefilled = readLoginPrefillEmail();
    if (prefilled) {
      setEmail((current) => (current.trim() ? current : prefilled));
    }
    const id = window.setTimeout(() => {
      clearLoginPrefillEmail();
    }, 0);
    return () => window.clearTimeout(id);
  }, []);

  function openMode(mode: string) {
    setErr(null);
    setPasswordWasReset(false);
    pushedMode.current = true;
    window.history.pushState(null, "", loginUrlWithMode(mode));
  }

  function closeMode() {
    if (pushedMode.current) {
      pushedMode.current = false;
      window.history.back();
    } else {
      window.history.replaceState(null, "", loginUrlWithMode(null));
    }
  }

  const registerHref = buildAuthHref("/register", {
    intent: checkoutIntent,
    next: returnPath,
  });
  const loginSub = checkoutIntent
    ? t("loginSubUpgrade")
    : isGuestRoutineSaveReturn(returnPath)
      ? t("loginSubSaveRoutine")
      : methods?.emailCode
        ? tCode("loginSub")
        : t("loginSub");
  const registerLine = (
    <p className="text-center text-sm text-muted-foreground">
      {t("noAccount")}{" "}
      <Link
        href={registerHref}
        className="font-medium text-primary underline underline-offset-4"
      >
        {t("registerLink")}
      </Link>
    </p>
  );

  const mode = searchParams.get("mode");
  if (mode === MODE_EMAIL_CODE || mode === MODE_FORGOT) {
    if (methods === undefined) return <LoginPageFallback />;
    // Forgot password stays reachable when reset is off: it offers support.
    if (methods && (mode === MODE_FORGOT || methods.emailCode)) {
      const flow = mode === MODE_FORGOT ? "reset" : "login";
      return (
        <EmailCodeFlow
          key={flow}
          flow={flow}
          methods={methods}
          initialEmail={email}
          finishSignIn={finishSignIn}
          footer={flow === "login" ? registerLine : null}
          onBack={closeMode}
          onPasswordLogin={(address, afterReset) => {
            setEmail(address);
            setPassword("");
            setPasswordWasReset(Boolean(afterReset));
            closeMode();
          }}
        />
      );
    }
  }

  return (
    <div className="mx-auto max-w-md space-y-6 px-4 py-8 sm:py-16">
      <div className="space-y-1 text-center">
        <h1 className="text-2xl font-semibold tracking-tight">{t("loginTitle")}</h1>
        <p className="text-sm text-muted-foreground">{loginSub}</p>
      </div>
      {checkoutIntent ? <CheckoutPlanSummary intent={checkoutIntent} /> : null}
      <Card>
        <CardContent className="space-y-4 p-6">
          {passwordWasReset ? (
            <p role="status" className="rounded-xl bg-primary/10 px-3 py-2.5 text-sm text-primary">
              {tCode("resetDoneSignIn")}
            </p>
          ) : null}
          <form
            className="space-y-4"
            onSubmit={async (e) => {
              e.preventDefault();
              setErr(null);
              clearLoginPrefillEmail();
              setLoading(true);
              try {
                const res = await fetch(`${apiBaseUrl}/api/v1/auth/login`, {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ email, password }),
                });
                const json = (await res.json().catch(() => ({}))) as ApiEnvelope<{
                  tokens?: { access_token?: string; refresh_token?: string };
                  user?: AuthUser;
                }>;
                const token = json.data?.tokens?.access_token;
                if (!res.ok || !token) {
                  setErr(getApiErrorMessage(json, t("errorGeneric")));
                  setLoading(false);
                  return;
                }
                // Keep loading until navigation replaces this screen — avoids an
                // idle login form while Next.js still loads the next route.
                await finishSignIn({
                  user: json.data?.user,
                  tokens: {
                    access_token: token,
                    refresh_token: json.data?.tokens?.refresh_token,
                  },
                });
              } catch {
                setErr(t("networkError"));
                setLoading(false);
              }
            }}
          >
            {/*
              `<fieldset disabled>` disables every nested input + button while the
              request is in flight — prevents accidental double submits and
              accidental edits mid-request.
            */}
            <fieldset disabled={loading} className="space-y-4 disabled:opacity-70">
              <Field label={t("email")} htmlFor="login-email">
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className={AUTH_INPUT_CLASS}
                />
              </Field>
              <Field label={t("password")} htmlFor="login-password">
                <input
                  id="login-password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className={AUTH_INPUT_CLASS}
                />
                {methods ? (
                  <div className="flex justify-end">
                    <button
                      type="button"
                      data-testid="login-forgot"
                      onClick={() => openMode(MODE_FORGOT)}
                      className="-mb-1 inline-flex min-h-11 cursor-pointer items-center px-1 text-sm font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                    >
                      {tCode("forgot")}
                    </button>
                  </div>
                ) : null}
              </Field>
              {err && (
                <p role="alert" className="text-sm text-destructive">
                  {err}
                </p>
              )}
              <Button type="submit" className={AUTH_BUTTON_CLASS} disabled={loading}>
                {loading ? t("submitting") : t("loginCta")}
              </Button>
            </fieldset>
          </form>
          {methods?.emailCode ? (
            <div className="space-y-4">
              <div className="flex items-center gap-3 text-xs text-muted-foreground">
                <span className="h-px flex-1 bg-border" />
                {tCode("or")}
                <span className="h-px flex-1 bg-border" />
              </div>
              <Button
                type="button"
                variant="outline"
                className={AUTH_BUTTON_CLASS}
                data-testid="login-email-code"
                disabled={loading}
                onClick={() => openMode(MODE_EMAIL_CODE)}
              >
                <Mail aria-hidden className="mr-2 size-5" />
                {tCode("codeLoginCta")}
              </Button>
            </div>
          ) : null}
          {registerLine}
        </CardContent>
      </Card>
    </div>
  );
}

function Field({
  label,
  htmlFor,
  children,
}: {
  label: string;
  htmlFor?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <label
        htmlFor={htmlFor}
        className="text-xs font-medium text-muted-foreground"
      >
        {label}
      </label>
      {children}
    </div>
  );
}
