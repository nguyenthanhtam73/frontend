"use client";

import type { TurnstileInstance } from "@marsidev/react-turnstile";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";

import { LegalInlineLinks } from "@/components/legal/legal-links";
import { CheckoutPlanSummary } from "@/components/pricing/checkout-plan-summary";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { Link, useRouter } from "@/i18n/navigation";
import { apiBaseUrl } from "@/lib/api";
import { type ApiEnvelope } from "@/lib/api-envelope";
import { getAccessToken, setAuthTokens } from "@/lib/auth-token";
import {
  describeAccountEmailIssue,
  isRegisterInvalidEmailResponse,
  normalizeAccountEmail,
  type AccountEmailIssue,
} from "@/lib/auth/email-format";
import { mapRegisterApiErrors } from "@/lib/auth/register-api-errors";
import { isValidRegisterPassword } from "@/lib/auth/register-validation";
import { suggestEmailDomain } from "@/lib/auth/email-domain-typo";
import {
  buildAuthHref,
  buildPricingCheckoutHref,
} from "@/lib/premium/checkout-intent";
import { useCheckoutIntent } from "@/lib/premium/use-checkout-intent";
import { BE_DA_PATH, readAuthReturnPathFromSearch } from "@/lib/auth/return-path";
import {
  accountEmailKey,
  isRegisterEmailTakenResponse,
  isRegisterSubmitHeld,
  stashLoginPrefillEmail,
} from "@/lib/auth/register-email-taken";
import {
  buildRegisterAttribution,
  readStoredAdAttribution,
} from "@/lib/analytics/ad-attribution";
import { withFirstTouch } from "@/lib/analytics/first-touch";
import {
  FUNNEL_EVENTS,
  trackFunnelEvent,
  trackRegisterConversion,
} from "@/lib/analytics/funnel";
import {
  claimLocalGuestCheckInIfNeeded,
  isGuestCheckInClaimFailure,
  isGuestCheckInPhotosMissing,
} from "@/lib/check-in/claim-guest-check-in";
import { hasPersistedGuestCheckIn } from "@/lib/check-in/guest-check-in-persist";
import {
  claimGuestCoachWelcomeIfNeeded,
  isClaimableGuestCoachSession,
  isGuestRoutineSaveReturn,
} from "@/lib/onboarding/claim-guest-coach-welcome";
import { readClaimableGuestSession } from "@/lib/onboarding/coach-welcome-session";
import { markAwaitingFirstCheckIn } from "@/lib/activation/first-check-in";
import { postRegisterDestination } from "@/lib/onboarding/post-auth-destination";
import { useAuthStore, type AuthUser } from "@/lib/stores/auth-store";

const turnstileSiteKey = process.env.NEXT_PUBLIC_CLOUDFLARE_TURNSTILE_SITE_KEY?.trim() ?? "";
const captchaEnabled = turnstileSiteKey.length > 0;

const TurnstileWidget = dynamic(
  () => import("@marsidev/react-turnstile").then((m) => m.Turnstile),
  { ssr: false },
);

export default function RegisterPage() {
  return (
    <Suspense fallback={<RegisterPageFallback />}>
      <RegisterPageInner />
    </Suspense>
  );
}

function RegisterPageFallback() {
  return (
    <div className="mx-auto max-w-md space-y-6 px-4 py-8 sm:py-16">
      <div className="h-8 w-48 animate-pulse rounded-md bg-muted mx-auto" />
      <div className="h-64 animate-pulse rounded-xl bg-muted" />
    </div>
  );
}

function RegisterPageInner() {
  const t = useTranslations("auth");
  const tPricing = useTranslations("pricing");
  const router = useRouter();
  const searchParams = useSearchParams();
  const checkoutIntent = useCheckoutIntent(searchParams);
  const returnPath = useMemo(
    () => readAuthReturnPathFromSearch(searchParams),
    [searchParams],
  );

  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState<string | null>(null);
  const [emailSuggestion, setEmailSuggestion] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [displayName, setDisplayName] = useState("");
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [takenEmail, setTakenEmail] = useState<string | null>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const inFlightRef = useRef(false);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [turnstileInteractive, setTurnstileInteractive] = useState(false);
  // "checking" while the button waits on a token. Failures that leave it
  // disabled switch to "unavailable" so the line does not stay optimistic.
  const [captchaNotice, setCaptchaNotice] = useState<"checking" | "unavailable" | null>(
    captchaEnabled ? "checking" : null,
  );
  const turnRef = useRef<TurnstileInstance | undefined>(undefined);
  const toast = useToast();
  const [, startTransition] = useTransition();

  // Already logged in + came from pricing upgrade → go straight to checkout handoff.
  useEffect(() => {
    if (!checkoutIntent || !getAccessToken()) return;
    router.replace(buildPricingCheckoutHref(checkoutIntent));
  }, [checkoutIntent, router]);

  const markCaptchaUnavailable = useCallback(() => {
    setTurnstileToken(null);
    setTurnstileInteractive(false);
    setCaptchaNotice("unavailable");
  }, []);

  const invalidateCaptcha = useCallback(() => {
    // Error and expiry clear the token and reset. The widget is taken out of
    // flow, so there is no retry checkbox — the button stays disabled until a
    // new token arrives. Say the check failed instead of "still checking".
    markCaptchaUnavailable();
    turnRef.current?.reset();
  }, [markCaptchaUnavailable]);

  const onTurnstileSuccess = useCallback((token: string) => {
    setTurnstileToken(token);
    setCaptchaNotice(null);
    setErr(null);
  }, []);

  const onTurnstileBeforeInteractive = useCallback(() => {
    setTurnstileInteractive(true);
  }, []);

  const turnstileScriptOptions = useMemo(
    () => ({ onError: markCaptchaUnavailable }),
    [markCaptchaUnavailable],
  );

  const submitBlocked = captchaEnabled && !turnstileToken;
  const loginHref = buildAuthHref("/login", {
    intent: checkoutIntent,
    next: returnPath,
  });
  const [hasGuestSession, setHasGuestSession] = useState(false);
  useEffect(() => {
    setHasGuestSession(isClaimableGuestCoachSession(readClaimableGuestSession()));
  }, []);
  const savingGuestRoutine =
    !checkoutIntent &&
    (isGuestRoutineSaveReturn(returnPath) || hasGuestSession);

  const title = checkoutIntent
    ? t("registerTitleUpgrade")
    : savingGuestRoutine
      ? t("registerTitleSaveRoutine")
      : t("registerTitle");
  const subtitle = checkoutIntent
    ? t("registerSubUpgrade")
    : savingGuestRoutine
      ? t("registerSubSaveRoutine")
      : t("registerSub");
  // Ad entry only. Guest save-routine and checkout keep their own heading.
  const reassurance =
    !checkoutIntent && !savingGuestRoutine ? t("registerReassurance") : null;
  const ctaLabel = checkoutIntent
    ? t("registerCtaUpgrade")
    : savingGuestRoutine
      ? t("registerCtaSaveRoutine")
      : t("registerCta");
  const registerFormMessages = useMemo(
    () => ({
      generic: t("errorGeneric"),
      invalidEmail: t("invalidEmail"),
      invalidEmailAscii: t("invalidEmailAscii"),
      invalidPassword: t("invalidPassword"),
      missingFields: t("registerMissingFields"),
    }),
    [t],
  );

  const emailIssueMessage = useCallback(
    (issue: AccountEmailIssue) =>
      issue === "ascii" ? t("invalidEmailAscii") : t("invalidEmail"),
    [t],
  );

  const submitHeld = isRegisterSubmitHeld({
    inFlight: loading,
    email,
    takenEmail,
  });
  const emailMatchesTaken = isRegisterSubmitHeld({
    inFlight: false,
    email,
    takenEmail,
  });

  return (
    <div className="mx-auto max-w-md space-y-3 px-4 pb-8 pt-3 sm:space-y-6 sm:py-16">
      <div className="space-y-1 text-center">
        <h1 className="text-2xl font-semibold leading-tight tracking-tight">{title}</h1>
        <p className="text-sm leading-snug text-muted-foreground">{subtitle}</p>
        {reassurance ? (
          <p className="text-xs leading-4 text-muted-foreground">{reassurance}</p>
        ) : null}
      </div>
      {checkoutIntent ? (
        <CheckoutPlanSummary
          intent={checkoutIntent}
          footnote={tPricing("summary.afterRegister")}
        />
      ) : null}
      <Card>
        <CardContent className="space-y-3 sm:space-y-4">
          <form
            className="space-y-4"
            noValidate
            onSubmit={async (e) => {
              e.preventDefault();
              if (inFlightRef.current) return;
              if (isRegisterSubmitHeld({ inFlight: false, email, takenEmail })) return;
              const emailIssue = describeAccountEmailIssue(email);
              if (emailIssue) {
                setEmailError(emailIssueMessage(emailIssue));
                return;
              }
              setEmailError(null);
              if (!isValidRegisterPassword(password)) {
                setPasswordError(t("invalidPassword"));
                return;
              }
              setPasswordError(null);
              setErr(null);
              if (submitBlocked) {
                setErr(t("captchaRequired"));
                return;
              }
              inFlightRef.current = true;
              setLoading(true);
              try {
                const body: Record<string, unknown> = {
                  email: normalizeAccountEmail(email),
                  password,
                  display_name: displayName.trim() || undefined,
                };
                const attribution = withFirstTouch(
                  buildRegisterAttribution(readStoredAdAttribution()),
                );
                if (attribution) body.attribution = attribution;
                if (captchaEnabled && turnstileToken) {
                  body.turnstile_token = turnstileToken;
                }
                const res = await fetch(`${apiBaseUrl}/api/v1/auth/register`, {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify(body),
                });
                const json = (await res.json().catch(() => ({}))) as ApiEnvelope<{
                  tokens?: { access_token?: string; refresh_token?: string };
                  user?: AuthUser;
                }>;
                const token = json.data?.tokens?.access_token;
                const refresh = json.data?.tokens?.refresh_token;
                if (!res.ok || !token) {
                  inFlightRef.current = false;
                  invalidateCaptcha();
                  if (isRegisterInvalidEmailResponse(res.status, json)) {
                    setTakenEmail(null);
                    setPasswordError(null);
                    setEmailError(t("invalidEmail"));
                    setLoading(false);
                    return;
                  }
                  if (isRegisterEmailTakenResponse(res.status, json)) {
                    setErr(null);
                    setEmailError(null);
                    setTakenEmail(accountEmailKey(email));
                    setLoading(false);
                    return;
                  }
                  setTakenEmail(null);
                  const code = json.error?.code?.trim().toLowerCase();
                  if (code === "captcha_required") {
                    setEmailError(null);
                    setPasswordError(null);
                    setErr(t("captchaRequired"));
                  } else if (code === "captcha_failed") {
                    setEmailError(null);
                    setPasswordError(null);
                    setErr(t("captchaFailed"));
                  } else if (code === "captcha_unavailable") {
                    setEmailError(null);
                    setPasswordError(null);
                    setErr(t("captchaUnavailable"));
                  } else {
                    const mapped = mapRegisterApiErrors(res.status, json, registerFormMessages);
                    setEmailError(mapped.email ?? null);
                    setPasswordError(mapped.password ?? null);
                    setErr(mapped.form ?? null);
                  }
                  setLoading(false);
                  return;
                }
                setAuthTokens(token, refresh);
                if (json.data?.user) {
                  useAuthStore.setState({ user: json.data.user, loading: false });
                } else {
                  void useAuthStore.getState().refresh();
                }
                // Once per user. Event id is register_<userId>.
                trackRegisterConversion(json.data?.user?.id);
                let claimed = false;
                const alreadyDone =
                  json.data?.user?.onboarding_completed === true;
                const hadClaimableGuest =
                  !alreadyDone &&
                  isClaimableGuestCoachSession(readClaimableGuestSession());
                try {
                  const claim = await claimGuestCoachWelcomeIfNeeded(token, {
                    alreadyCompleted: alreadyDone,
                    onPhotosAttachFailed: () =>
                      toast.warning(t("claimGuestPhotosFailed")),
                  });
                  claimed = Boolean(claim);
                } catch {
                  claimed = false;
                }
                const hadGuestCheckIn = hasPersistedGuestCheckIn();
                let claimedCheckIn = false;
                try {
                  const checkInClaim = await claimLocalGuestCheckInIfNeeded(token);
                  claimedCheckIn = checkInClaim.ok;
                  if (isGuestCheckInClaimFailure(checkInClaim)) {
                    toast.error(
                      isGuestCheckInPhotosMissing(checkInClaim.reason)
                        ? t("claimGuestCheckInPhotosMissing")
                        : t("claimGuestCheckInFailed"),
                    );
                  }
                } catch {
                  claimedCheckIn = false;
                  toast.error(t("claimGuestCheckInFailed"));
                }
                // `claimed` stays routine-only — check-in uses had_guest_checkin / claimed_checkin.
                trackFunnelEvent(FUNNEL_EVENTS.registerSuccess, {
                  claimed,
                  had_guest_routine: hadClaimableGuest,
                  had_guest_checkin: hadGuestCheckIn,
                  claimed_checkin: claimedCheckIn,
                });
                if (hadClaimableGuest && !claimed) {
                  toast.error(t("claimGuestFailed"));
                }
                if (!claimedCheckIn) {
                  markAwaitingFirstCheckIn(json.data?.user?.id);
                }
                const nextPath = checkoutIntent
                  ? buildPricingCheckoutHref(checkoutIntent)
                  : postRegisterDestination({
                      claimed,
                      hadClaimableGuest,
                      claimedCheckIn,
                      user: json.data?.user,
                      returnPath,
                    });
                // Register answers without `features`; /be-da reads them from GET /me.
                if (nextPath === BE_DA_PATH) await useAuthStore.getState().refresh();
                // Keep loading until navigation replaces this screen.
                startTransition(() => {
                  router.push(nextPath);
                });
              } catch {
                inFlightRef.current = false;
                invalidateCaptcha();
                setTakenEmail(null);
                setErr(t("networkError"));
                setLoading(false);
              }
            }}
          >
            <fieldset disabled={loading} className="relative space-y-4 disabled:opacity-70">
              <Field label={t("email")} htmlFor="register-email">
                <input
                  ref={emailRef}
                  id="register-email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  required
                  value={email}
                  aria-invalid={emailError ? true : undefined}
                  aria-describedby={emailError ? "register-email-error" : undefined}
                  onFocus={() => {
                    setEmailSuggestion(null);
                  }}
                  onChange={(e) => {
                    const next = e.target.value;
                    setEmail(next);
                    setEmailSuggestion(null);
                    if (emailError) {
                      const issue = describeAccountEmailIssue(next);
                      if (!issue) setEmailError(null);
                    }
                  }}
                  onBlur={(e) => {
                    const next = e.currentTarget.value;
                    if (!normalizeAccountEmail(next)) {
                      setEmailSuggestion(null);
                      return;
                    }
                    const issue = describeAccountEmailIssue(next);
                    if (issue) {
                      setEmailError(emailIssueMessage(issue));
                      setEmailSuggestion(null);
                      return;
                    }
                    setEmailSuggestion(suggestEmailDomain(next));
                  }}
                  className={`flex h-11 w-full rounded-md border bg-background px-3 text-base outline-none ring-ring/40 focus:ring-2 sm:h-9 sm:text-sm ${emailError ? "border-destructive/60" : "border-input"}`}
                />
                {emailError ? (
                  <p
                    id="register-email-error"
                    role="alert"
                    className="text-sm leading-5 text-destructive"
                  >
                    {emailError}
                  </p>
                ) : null}
                {emailSuggestion ? (
                  <div className="grid grid-cols-[minmax(0,1fr)]" aria-live="polite">
                    <button
                      type="button"
                      id="register-email-suggestion"
                      data-testid="register-email-suggestion"
                      className="block w-full min-w-0 cursor-pointer truncate border-0 bg-transparent p-0 text-left text-sm font-medium leading-5 text-primary underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
                      onMouseDown={(e) => {
                        e.preventDefault();
                      }}
                      onClick={() => {
                        setEmail(emailSuggestion);
                        setEmailError(null);
                        setEmailSuggestion(null);
                        emailRef.current?.focus();
                      }}
                    >
                      {t("emailDomainSuggestion", { email: emailSuggestion })}
                    </button>
                  </div>
                ) : null}
              </Field>
              <Field label={t("displayNameOptional")} htmlFor="register-display-name">
                <input
                  id="register-display-name"
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="flex h-11 w-full rounded-md border border-input bg-background px-3 text-base outline-none ring-ring/40 focus:ring-2 sm:h-9 sm:text-sm"
                />
              </Field>
              <Field label={t("password")} htmlFor="register-password">
                <input
                  ref={passwordRef}
                  id="register-password"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={8}
                  value={password}
                  aria-invalid={passwordError ? true : undefined}
                  aria-describedby={passwordError ? "register-password-error" : undefined}
                  onChange={(e) => {
                    const next = e.target.value;
                    setPassword(next);
                    if (passwordError && isValidRegisterPassword(next)) setPasswordError(null);
                  }}
                  onBlur={() => {
                    if (!password) {
                      setPasswordError(null);
                      return;
                    }
                    if (!isValidRegisterPassword(password)) {
                      setPasswordError(t("invalidPassword"));
                    }
                  }}
                  className={`flex h-11 w-full rounded-md border bg-background px-3 text-base outline-none ring-ring/40 focus:ring-2 sm:h-9 sm:text-sm ${passwordError ? "border-destructive/60" : "border-input"}`}
                />
                {passwordError ? (
                  <p
                    id="register-password-error"
                    role="alert"
                    className="text-sm leading-5 text-destructive"
                  >
                    {passwordError}
                  </p>
                ) : null}
              </Field>
              {captchaEnabled ? (
                // Idle widget stays out of flow (no min-height or margin). A
                // challenge moves it back into the form at its natural height.
                <div
                  data-testid="register-turnstile"
                  data-state={turnstileInteractive ? "interactive" : "idle"}
                  className={
                    turnstileInteractive
                      ? "flex w-full flex-col items-center gap-2"
                      : "absolute h-0 w-0 overflow-hidden"
                  }
                >
                  {turnstileInteractive ? (
                    <p className="text-center text-xs text-muted-foreground">{t("captchaHint")}</p>
                  ) : null}
                  <TurnstileWidget
                    ref={turnRef}
                    className="max-w-full"
                    siteKey={turnstileSiteKey}
                    onSuccess={onTurnstileSuccess}
                    onBeforeInteractive={onTurnstileBeforeInteractive}
                    onExpire={invalidateCaptcha}
                    onError={invalidateCaptcha}
                    onTimeout={markCaptchaUnavailable}
                    onUnsupported={markCaptchaUnavailable}
                    scriptOptions={turnstileScriptOptions}
                    options={{
                      theme: "auto",
                      size: "normal",
                      appearance: "interaction-only",
                    }}
                  />
                </div>
              ) : null}
              {emailMatchesTaken ? (
                <div className="space-y-2" data-testid="register-email-taken">
                  <p role="alert" className="text-sm text-destructive">
                    {t("emailAlreadyHasAccount")}
                  </p>
                  <Button
                    type="button"
                    className="w-full"
                    data-testid="register-email-taken-login"
                    onClick={() => {
                      // Same loginHref as the footer link: keeps next and plan.
                      // Login still claims a pending guest routine or check-in.
                      stashLoginPrefillEmail(email);
                      startTransition(() => {
                        router.push(loginHref);
                      });
                    }}
                  >
                    {t("signInWithThisEmail")}
                  </Button>
                </div>
              ) : err ? (
                <p role="alert" className="text-sm text-destructive">
                  {err}
                </p>
              ) : null}
              <div className="relative">
                <Button
                  type="submit"
                  data-testid="register-submit"
                  className="w-full"
                  disabled={submitHeld || submitBlocked}
                >
                  {loading ? t("submitting") : ctaLabel}
                </Button>
                {captchaNotice ? (
                  <p
                    data-testid="register-captcha-status"
                    role={captchaNotice === "unavailable" ? "alert" : "status"}
                    className={`pointer-events-none absolute inset-x-0 top-[calc(100%+1rem)] text-center text-xs leading-4 ${captchaNotice === "unavailable" ? "text-destructive" : "text-muted-foreground"}`}
                  >
                    {captchaNotice === "unavailable"
                      ? t("captchaUnavailable")
                      : t("captchaChecking")}
                  </p>
                ) : null}
              </div>
              <p
                data-testid="register-legal-consent"
                aria-hidden={captchaNotice ? true : undefined}
                className={`text-center text-xs leading-relaxed text-muted-foreground${captchaNotice ? " invisible" : ""}`}
              >
                {t("legalConsent")} <LegalInlineLinks />
              </p>
            </fieldset>
          </form>
          <p className="text-center text-sm text-muted-foreground">
            {t("haveAccount")}{" "}
            <Link
              href={loginHref}
              className="font-medium text-primary underline underline-offset-4"
            >
              {t("loginLink")}
            </Link>
          </p>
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
      <label htmlFor={htmlFor} className="text-xs font-medium text-muted-foreground">
        {label}
      </label>
      {children}
    </div>
  );
}
