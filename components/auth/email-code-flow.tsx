"use client";

import {
  ArrowLeft,
  Check,
  CircleAlert,
  Eye,
  EyeOff,
  KeyRound,
  LifeBuoy,
  Loader2,
  Mail,
  MailCheck,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { CodeInput } from "@/components/auth/code-input";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { clearAccessToken } from "@/lib/auth-token";
import {
  confirmPasswordReset,
  formatClock,
  formatWait,
  loginWithCode,
  loginWithPassword,
  newPasswordIssue,
  readPendingCode,
  rejectedPasswordIssue,
  requestCode,
  supportEmailAddress,
  writePendingCode,
  type AuthFailure,
  type AuthMethods,
  type AuthSession,
  type CodeFlow,
  type PasswordIssue,
} from "@/lib/auth/email-codes";
import { describeAccountEmailIssue, normalizeAccountEmail } from "@/lib/auth/email-format";
import { FACEBOOK_PROFILE_URL } from "@/lib/seo";
import { useAuthStore } from "@/lib/stores/auth-store";
import { cn } from "@/lib/utils";

export const AUTH_INPUT_CLASS =
  "flex h-12 w-full rounded-xl border border-input bg-background px-3 text-base outline-none ring-ring/40 focus:ring-2";
export const AUTH_BUTTON_CLASS = "h-12 w-full rounded-xl text-base";

const LIMIT_ERRORS = new Set([
  "code_rate_limited",
  "rate_limited",
  "code_daily_limit",
  "code_attempts_exceeded",
]);

type Session = AuthSession & { tokens: { access_token: string } };

type Props = {
  flow: CodeFlow;
  methods: AuthMethods;
  initialEmail: string;
  finishSignIn: (session: Session) => Promise<void>;
  onBack: () => void;
  /** Leave for the password form, with the address filled in. */
  onPasswordLogin: (email: string, afterReset?: boolean) => void;
  footer?: ReactNode;
};

type Step = "email" | "code" | "done" | "support";

type FlowError = { code: string; retryAt: number | null };

function hasSession(data: AuthSession): data is Session {
  return Boolean(data.tokens?.access_token);
}

/**
 * Read off the clock on every render, so a phone that slept through the
 * countdown wakes up right. The interval only asks for the next render.
 */
function useSecondsLeft(until: number): number {
  const [, setTick] = useState(0);
  useEffect(() => {
    if (until <= Date.now()) return;
    const id = window.setInterval(() => {
      setTick((n) => n + 1);
      if (Date.now() >= until) window.clearInterval(id);
    }, 500);
    return () => window.clearInterval(id);
  }, [until]);
  return Math.max(0, Math.ceil((until - Date.now()) / 1000));
}

export function EmailCodeFlow({
  flow,
  methods,
  initialEmail,
  finishSignIn,
  onBack,
  onPasswordLogin,
  footer,
}: Props) {
  const t = useTranslations("authCode");
  const tAuth = useTranslations("auth");
  const locale = useLocale();
  const available = flow === "login" ? methods.emailCode : methods.passwordReset;

  const [restored] = useState(() => {
    const pending = readPendingCode(flow);
    const typed = normalizeAccountEmail(initialEmail);
    return pending && (!typed || typed === pending.email) ? pending : null;
  });
  const [step, setStep] = useState<Step>(!available ? "support" : restored ? "code" : "email");
  const [email, setEmail] = useState(restored?.email ?? initialEmail);
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [passwordIssue, setPasswordIssue] = useState<PasswordIssue | null>(null);
  const [busy, setBusy] = useState<"send" | "verify" | "enter" | null>(null);
  const [error, setError] = useState<FlowError | null>(null);
  const [exhausted, setExhausted] = useState(false);
  const [deliveryAcknowledged, setDeliveryAcknowledged] = useState(Boolean(restored));
  const [resendAt, setResendAt] = useState(restored?.resendAt ?? 0);

  const inFlight = useRef(false);
  const codeRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  const resendIn = useSecondsLeft(resendAt);
  const retryIn = useSecondsLeft(error?.retryAt ?? 0);

  useEffect(() => {
    if (step !== "code" || exhausted) return;
    const id = window.setTimeout(() => {
      codeRef.current?.focus();
    }, 0);
    return () => window.clearTimeout(id);
  }, [step, exhausted]);

  const scrollSubmitIntoView = () => {
    window.setTimeout(() => {
      const el = document.querySelector<HTMLElement>('[data-testid="auth-flow-submit"]');
      if (!el) return;
      const header = document.querySelector<HTMLElement>("[data-site-header]");
      const chrome = (header?.getBoundingClientRect().height ?? 56) + 8;
      const viewport = window.visualViewport;
      if (viewport) {
        const rect = el.getBoundingClientRect();
        const overflow = rect.bottom - (viewport.offsetTop + viewport.height) + 12;
        if (overflow > 0) {
          window.scrollBy({ top: overflow, behavior: "smooth" });
          return;
        }
        if (rect.top < viewport.offsetTop + chrome) {
          window.scrollBy({ top: rect.top - viewport.offsetTop - chrome, behavior: "smooth" });
          return;
        }
      }
      el.scrollIntoView({ block: "end", behavior: "smooth" });
    }, 300);
  };

  useEffect(() => {
    if (flow !== "reset" || step !== "code") return;
    const viewport = window.visualViewport;
    if (!viewport) return;
    const onResize = () => scrollSubmitIntoView();
    viewport.addEventListener("resize", onResize);
    return () => viewport.removeEventListener("resize", onResize);
  }, [flow, step]);
  const providerSendDown = error?.code === "email_send_failed" && retryIn > 0;
  const sendBlocked = retryIn > 0 && error?.code !== "code_cooldown";
  const length = methods.codeLength;

  function fail(failure: Pick<AuthFailure, "code" | "retryAfter">) {
    setError({
      code: failure.code,
      retryAt: failure.retryAfter ? Date.now() + failure.retryAfter * 1000 : null,
    });
  }

  function begin(kind: "send" | "verify" | "enter"): boolean {
    if (inFlight.current) return false;
    inFlight.current = true;
    setBusy(kind);
    setError(null);
    return true;
  }

  function end() {
    inFlight.current = false;
    setBusy(null);
  }

  async function send() {
    const issue = describeAccountEmailIssue(email);
    if (issue) {
      fail({ code: issue === "ascii" ? "invalid_email_ascii" : "invalid_email", retryAfter: null });
      return;
    }
    if (!begin("send")) return;
    const address = normalizeAccountEmail(email);
    const result = await requestCode(flow, address, locale);
    end();
    // A cooldown means a code for this address is already on its way.
    if (!result.ok && result.code !== "code_cooldown") {
      fail(result);
      return;
    }
    const wait =
      (result.ok ? result.data.resend_after : result.retryAfter) ?? methods.resendCooldownSeconds;
    const nextResendAt = Date.now() + wait * 1000;
    const known = readPendingCode(flow);
    const expiresAt =
      !result.ok && known?.email === address
        ? known.expiresAt
        : Date.now() + ((result.ok && result.data.expires_in) || methods.codeTtlSeconds) * 1000;
    writePendingCode(flow, { email: address, resendAt: nextResendAt, expiresAt });
    setEmail(address);
    setResendAt(nextResendAt);
    setStep("code");
    if (result.ok) {
      setCode("");
      setExhausted(false);
      setDeliveryAcknowledged(true);
    }
  }

  /** Errors that belong to the code itself: clear it and put the cursor back. */
  function failCode(failure: AuthFailure) {
    fail(failure);
    if (failure.code === "invalid_code" || failure.code === "code_attempts_exceeded") {
      setCode("");
      setExhausted(failure.code === "code_attempts_exceeded");
      codeRef.current?.focus();
    }
  }

  async function verify(value: string) {
    if (value.length < length) {
      fail({ code: "incomplete_code", retryAfter: null });
      codeRef.current?.focus();
      return;
    }
    if (!begin("verify")) return;
    const result = await loginWithCode(email, value);
    if (!result.ok) {
      end();
      failCode(result);
      return;
    }
    if (!hasSession(result.data)) {
      end();
      fail({ code: "server", retryAfter: null });
      return;
    }
    writePendingCode(flow, null);
    try {
      // Stay busy until the next page replaces this one.
      await finishSignIn(result.data);
    } catch {
      end();
      fail({ code: "network", retryAfter: null });
    }
  }

  async function savePassword() {
    if (code.length < length) {
      fail({ code: "incomplete_code", retryAfter: null });
      codeRef.current?.focus();
      return;
    }
    const issue = newPasswordIssue(password);
    setPasswordIssue(issue);
    if (issue) {
      passwordRef.current?.focus();
      return;
    }
    if (!begin("verify")) return;
    const result = await confirmPasswordReset(email, code, password);
    end();
    if (!result.ok) {
      if (result.code === "invalid_password") {
        setPasswordIssue(rejectedPasswordIssue(password));
        passwordRef.current?.focus();
      } else {
        failCode(result);
      }
      return;
    }
    writePendingCode(flow, null);
    // The API ended every session, including one stored in this browser.
    clearAccessToken();
    useAuthStore.setState({ user: null, loading: false });
    setStep("done");
  }

  async function enterApp() {
    if (!begin("enter")) return;
    const result = await loginWithPassword(email, password);
    if (result.ok && hasSession(result.data)) {
      try {
        await finishSignIn(result.data);
        return;
      } catch {
        /* fall through to the password form */
      }
    }
    end();
    onPasswordLogin(email, true);
  }

  function changeEmail() {
    writePendingCode(flow, null);
    setStep("email");
    setCode("");
    setError(null);
    setExhausted(false);
    setDeliveryAcknowledged(false);
  }

  function errorText({ code: kind }: FlowError): string {
    const time = formatWait(retryIn, locale);
    switch (kind) {
      case "invalid_code":
        return t("errors.invalidCode");
      case "incomplete_code":
        return t("errors.incompleteCode", { length });
      case "code_attempts_exceeded":
        return t("errors.attempts");
      case "code_cooldown":
        return retryIn > 0 ? t("errors.cooldown", { time }) : t("errors.cooldownDone");
      case "code_rate_limited":
      case "rate_limited":
        return retryIn > 0 ? t("errors.rateLimited", { time }) : t("errors.rateLimitedNoTime");
      case "code_daily_limit":
        return flow === "login" ? t("errors.dailyLimit") : t("errors.dailyLimitReset");
      case "email_send_failed":
        return t("errors.emailSendFailed");
      case "email_code_unavailable":
        return t("errors.unavailable");
      case "database_unavailable":
      case "server":
        return t("errors.server");
      case "invalid_email":
        return tAuth("invalidEmail");
      case "invalid_email_ascii":
        return tAuth("invalidEmailAscii");
      case "network":
        return tAuth("networkError");
      default:
        return tAuth("errorGeneric");
    }
  }

  const errorLine = error ? (
    <p
      id="auth-flow-error"
      role="alert"
      data-testid="auth-flow-error"
      data-code={error.code}
      className="flex items-start gap-2 rounded-xl bg-destructive/10 px-3 py-2.5 text-sm leading-5 text-destructive"
    >
      <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
      <span>{errorText(error)}</span>
    </p>
  ) : null;

  const unavailable = error?.code === "email_code_unavailable";
  const stuck = unavailable || LIMIT_ERRORS.has(error?.code ?? "");
  // A code may never arrive (the API accepts requests it does not send), so the
  // login code screen always has a way back to the password.
  const otherWay =
    stuck || (flow === "login" && step === "code") ? (
      <>
        <Button
          type="button"
          variant={stuck ? "outline" : "link"}
          className={AUTH_BUTTON_CLASS}
          data-testid="auth-flow-use-password"
          disabled={busy !== null}
          onClick={() => onPasswordLogin(email)}
        >
          {t("usePassword")}
        </Button>
        {flow === "reset" && (unavailable || error?.code === "code_daily_limit") ? (
          <SupportLinks />
        ) : null}
      </>
    ) : null;

  const [Icon, title, subtitle] =
    step === "support"
      ? [LifeBuoy, t("supportTitle"), t("supportSub")]
      : step === "done"
        ? [Check, t("doneTitle"), t("doneSub")]
        : step === "code"
          ? [
              MailCheck,
              flow === "login" ? t("codeTitle") : t("codeResetTitle"),
              null,
            ]
          : flow === "login"
            ? [Mail, t("loginTitle"), t("emailSub")]
            : [KeyRound, t("resetTitle"), t("emailSub")];

  return (
    <div
      className="mx-auto w-full max-w-md space-y-5 px-4 pb-10 pt-3 sm:py-12"
      data-testid={`auth-step-${step}`}
    >
      <div>
        {step === "done" ? (
          <div className="h-11" />
        ) : (
          <button
            type="button"
            data-testid="auth-flow-back"
            onClick={onBack}
            className="-ml-2 flex h-11 cursor-pointer items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
          >
            <ArrowLeft aria-hidden className="size-5" />
            {t("back")}
          </button>
        )}
        <div className="space-y-2 text-center">
          <span
            aria-hidden
            className={cn(
              "mx-auto flex size-14 items-center justify-center rounded-2xl bg-primary/12 text-primary",
              step === "done" && "size-20 rounded-full bg-primary text-primary-foreground animate-in zoom-in-50 duration-500",
            )}
          >
            <Icon className={step === "done" ? "size-10" : "size-7"} />
          </span>
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          {step === "code" ? (
            <div className="space-y-1 text-sm leading-relaxed text-muted-foreground">
              <p className="min-w-0 text-pretty">
                {t.rich("sentTo", {
                  email,
                  b: (chunks) => (
                    <strong
                      className="inline-block max-w-full min-w-0 truncate align-bottom font-semibold text-foreground"
                      title={email}
                    >
                      {chunks}
                    </strong>
                  ),
                })}
              </p>
              <button
                type="button"
                data-testid="auth-flow-change-email"
                onClick={changeEmail}
                disabled={busy !== null}
                className="mx-auto inline-flex min-h-11 cursor-pointer items-center justify-center px-1 font-semibold text-primary underline underline-offset-4"
              >
                {t("changeEmail")}
              </button>
            </div>
          ) : (
            <p className="text-pretty text-sm text-muted-foreground">{subtitle}</p>
          )}
        </div>
      </div>

      <Card>
        <CardContent className="p-4 sm:p-6">
          {step === "support" ? (
            <div className="space-y-3">
              <SupportLinks />
              <Button
                type="button"
                variant="ghost"
                className={AUTH_BUTTON_CLASS}
                onClick={onBack}
              >
                {t("backToLogin")}
              </Button>
            </div>
          ) : step === "done" ? (
            <Button
              type="button"
              className={AUTH_BUTTON_CLASS}
              data-testid="auth-flow-enter"
              disabled={busy !== null}
              onClick={() => void enterApp()}
            >
              <Spinner on={busy === "enter"} />
              {busy === "enter" ? t("entering") : t("enterApp")}
            </Button>
          ) : step === "email" ? (
            <form
              noValidate
              className="space-y-3"
              data-testid="auth-flow-email-form"
              onSubmit={(e) => {
                e.preventDefault();
                if (!sendBlocked) void send();
              }}
            >
              <label htmlFor="auth-flow-email" className="sr-only">
                {tAuth("email")}
              </label>
              <input
                id="auth-flow-email"
                data-testid="auth-flow-email"
                type="email"
                inputMode="email"
                autoComplete="email"
                autoCapitalize="none"
                enterKeyHint="send"
                placeholder={t("emailPlaceholder")}
                value={email}
                readOnly={busy !== null}
                aria-invalid={error?.code.startsWith("invalid_email") ? true : undefined}
                aria-describedby={error ? "auth-flow-error" : undefined}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setError(null);
                }}
                className={AUTH_INPUT_CLASS}
              />
              {errorLine}
              <Button
                type="submit"
                className={AUTH_BUTTON_CLASS}
                data-testid="auth-flow-send"
                disabled={busy !== null || sendBlocked}
              >
                <Spinner on={busy === "send"} />
                {busy === "send"
                  ? t("sending")
                  : providerSendDown
                    ? t("sendAgainIn", { time: formatClock(retryIn) })
                    : t("sendCode")}
              </Button>
              {otherWay}
            </form>
          ) : (
            <form
              noValidate
              className="space-y-3"
              data-testid="auth-flow-code-form"
              aria-busy={busy !== null}
              onSubmit={(e) => {
                e.preventDefault();
                if (flow === "login") void verify(code);
                else void savePassword();
              }}
            >
              {flow === "reset" ? (
                <>
                  {/* Tells password managers which account the new password is for. */}
                  <input
                    type="email"
                    name="username"
                    autoComplete="username"
                    value={email}
                    readOnly
                    hidden
                  />
                  <p aria-hidden className="text-sm font-medium">
                    {t("codeLabel", { length })}
                  </p>
                </>
              ) : null}
              <CodeInput
                ref={codeRef}
                value={code}
                length={length}
                label={t("codeLabel", { length })}
                invalid={error?.code === "invalid_code" || exhausted}
                disabled={exhausted}
                describedBy={error ? "auth-flow-error" : undefined}
                onChange={(next) => {
                  if (busy !== null || next === code) return;
                  setCode(next);
                  setError(null);
                  if (next.length < length) return;
                  if (flow === "login") void verify(next);
                  else if (!password) passwordRef.current?.focus();
                }}
              />
              {flow === "reset" ? (
                <div className="space-y-1.5 pt-1">
                  <label htmlFor="auth-flow-password" className="text-sm font-medium">
                    {t("newPassword")}
                  </label>
                  <div className="relative">
                    <input
                      ref={passwordRef}
                      id="auth-flow-password"
                      data-testid="auth-flow-password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="new-password"
                      autoCapitalize="none"
                      enterKeyHint="done"
                      value={password}
                      readOnly={busy !== null}
                      aria-invalid={passwordIssue ? true : undefined}
                      aria-describedby="auth-flow-password-hint"
                      onFocus={() => scrollSubmitIntoView()}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (passwordIssue) setPasswordIssue(newPasswordIssue(e.target.value));
                      }}
                      className={cn(AUTH_INPUT_CLASS, "pr-12", passwordIssue && "border-destructive/60")}
                    />
                    <button
                      type="button"
                      data-testid="auth-flow-password-toggle"
                      aria-label={showPassword ? t("hidePassword") : t("showPassword")}
                      aria-pressed={showPassword}
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute inset-y-0 right-0 flex w-12 cursor-pointer items-center justify-center text-muted-foreground hover:text-foreground"
                    >
                      {showPassword ? (
                        <EyeOff aria-hidden className="size-5" />
                      ) : (
                        <Eye aria-hidden className="size-5" />
                      )}
                    </button>
                  </div>
                  <p
                    id="auth-flow-password-hint"
                    role={passwordIssue ? "alert" : undefined}
                    className={cn(
                      "text-xs",
                      passwordIssue ? "text-destructive" : "text-muted-foreground",
                    )}
                  >
                    {passwordIssue === "long" ? t("errors.passwordLong") : t("passwordHint")}
                  </p>
                </div>
              ) : null}
              {errorLine}
              {deliveryAcknowledged ? (
                <p
                  role="status"
                  data-testid="auth-flow-code-delivery-hint"
                  className="text-center text-sm leading-relaxed text-foreground/75 dark:text-foreground/80"
                >
                  {t("codeDeliveryHint")}
                </p>
              ) : null}
              {exhausted ? null : (
                <Button
                  type="submit"
                  className={cn(
                    AUTH_BUTTON_CLASS,
                    flow === "reset" && "scroll-mt-28 scroll-mb-8",
                  )}
                  data-testid="auth-flow-submit"
                  disabled={busy !== null}
                >
                  <Spinner on={busy === "verify"} />
                  {flow === "login"
                    ? busy === "verify"
                      ? t("verifying")
                      : tAuth("loginCta")
                    : busy === "verify"
                      ? t("saving")
                      : t("savePassword")}
                </Button>
              )}
              <Button
                type="button"
                variant={exhausted ? "default" : "ghost"}
                className={cn(AUTH_BUTTON_CLASS, "tabular-nums")}
                data-testid="auth-flow-resend"
                disabled={busy !== null || resendIn > 0 || sendBlocked}
                onClick={() => void send()}
              >
                <Spinner on={busy === "send"} />
                {busy === "send"
                  ? t("sending")
                  : resendIn > 0
                    ? t("resendIn", { time: formatClock(resendIn) })
                    : providerSendDown
                      ? t("sendAgainIn", { time: formatClock(retryIn) })
                      : t("resend")}
              </Button>
              {otherWay}
            </form>
          )}
        </CardContent>
      </Card>

      {step === "code" ? (
        <p className="text-center text-xs leading-5 text-muted-foreground">{t("spamHint")}</p>
      ) : null}
      {step === "email" ? footer : null}
    </div>
  );
}

function Spinner({ on }: { on: boolean }) {
  return on ? <Loader2 aria-hidden className="mr-2 size-4 animate-spin" /> : null;
}

function SupportLinks() {
  const t = useTranslations("authCode");
  const address = supportEmailAddress();
  return (
    <div className="space-y-2" data-testid="auth-support">
      {address ? (
        <a
          href={`mailto:${address}`}
          className={cn(buttonVariants(), AUTH_BUTTON_CLASS)}
        >
          {t("supportEmail")}
        </a>
      ) : null}
      <a
        href={FACEBOOK_PROFILE_URL}
        target="_blank"
        rel="noopener noreferrer"
        className={cn(buttonVariants({ variant: address ? "outline" : "default" }), AUTH_BUTTON_CLASS)}
      >
        {t("supportFacebook")}
      </a>
    </div>
  );
}
