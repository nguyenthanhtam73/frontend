/**
 * Activation + conversion funnel events.
 *
 * Stack: Meta Pixel + TikTok Pixel (both prod only) + `window.dataLayer` +
 * `window.__dadiaryFunnel`. `track()` / `trackFunnelEvent()` no-op on SSR.
 * Pixels no-op in local/dev (`shouldLoadMetaPixel` / `shouldLoadTikTokPixel`).
 *
 * TikTok: every funnel name is `ttq.track(name)`. Where TikTok has a standard
 * event, `TIKTOK_STANDARD_BY_CUSTOM` fires that too. `ttq.page()` is the
 * PageView equivalent (see `components/site/tiktok-pixel.tsx`).
 * Direct standards that are not funnel names: CompleteRegistration + SubmitForm
 * on register (`trackRegisterConversion`), InitiateCheckout (SePay),
 * CompletePayment (Meta Purchase), SubmitForm (beta Lead).
 *
 * Naming: snake_case custom events, prefixed by surface.
 *
 * | Brief / ads name   | Event we fire                                      |
 * |--------------------|----------------------------------------------------|
 * | guest_photo        | onboarding_photo_added / onboarding_photos_submitted |
 * | routine_shown      | onboarding_routine_shown                           |
 * | signup_success     | onboarding_register_success                        |
 * | first_checkin      | activation_first_checkin                           |
 * | guest_checkin_save | guest_checkin_save { skip_mode, has_photos, result } |
 * | guest_checkin_claim| guest_checkin_claim { ok: true, reason: "ok" } — POST succeeded |
 * | guest_checkin_claim_fail | guest_checkin_claim_fail { reason } — POST was sent and failed |
 * | checkin_form_view  | checkin_form_view { never_checked_in, skip_mode, signed_in } |
 * | checkin_photo_staged | checkin_photo_staged { slot, count }             |
 * | checkin_photo_blur_shown | checkin_photo_blur_shown { slot, score }   |
 * | checkin_photo_blur_choice | checkin_photo_blur_choice { slot, score, choice, via } |
 * | checkin_skip_selected | checkin_skip_selected { source }                |
 * | checkin_submit_attempt | checkin_submit_attempt { skip_mode, signed_in, photo_count } |
 * | checkin_submit_fail | checkin_submit_fail { reason }                    |
 * | d1_checkin         | activation_d1_checkin (+ d1 reminder shown)        |
 * | push_opt_in        | activation_push_opt_in                             |
 * | push_dismissed     | activation_push_dismissed                          |
 * | paywall_view       | paywall_view                                       |
 * | checkout_confirm   | checkout_confirm                                   |
 * | paid               | paid (+ Meta Purchase / TikTok CompletePayment)    |
 * | android_beta_view  | android_beta_banner_view                           |
 * | android_beta_click | android_beta_banner_click { target }               |
 * | android_beta_dismiss | android_beta_banner_dismiss                      |
 */

import { persistPaywallView } from "@/lib/api/paywall-view";
import { trackMetaCustomEvent, trackMetaEvent, trackMetaPurchaseOnce } from "@/lib/meta-pixel";
import { trackTikTokEvent } from "@/lib/tiktok-pixel";

export const FUNNEL_EVENTS = {
  photoAdded: "onboarding_photo_added",
  photosSubmitted: "onboarding_photos_submitted",
  routineShown: "onboarding_routine_shown",
  routineAccepted: "onboarding_routine_accepted",
  signupCtaClick: "onboarding_signup_cta_click",
  registerSuccess: "onboarding_register_success",
  firstCheckInCtaClick: "activation_first_checkin_cta_click",
  firstCheckIn: "activation_first_checkin",
  guestCheckInSave: "guest_checkin_save",
  guestCheckInClaim: "guest_checkin_claim",
  guestCheckInClaimFail: "guest_checkin_claim_fail",
  checkInFormView: "checkin_form_view",
  checkInPhotoStaged: "checkin_photo_staged",
  checkInPhotoBlurShown: "checkin_photo_blur_shown",
  checkInPhotoBlurChoice: "checkin_photo_blur_choice",
  photoQualityWarning: "photo_quality_warning",
  checkInSkipSelected: "checkin_skip_selected",
  checkInSubmitAttempt: "checkin_submit_attempt",
  checkInSubmitFail: "checkin_submit_fail",
  d1CheckIn: "activation_d1_checkin",
  d1ReminderShown: "activation_d1_reminder_shown",
  pushOptIn: "activation_push_opt_in",
  pushDismissed: "activation_push_dismissed",
  paywallView: "paywall_view",
  checkoutConfirm: "checkout_confirm",
  paid: "paid",
  androidBetaView: "android_beta_banner_view",
  androidBetaClick: "android_beta_banner_click",
  androidBetaDismiss: "android_beta_banner_dismiss",
} as const;

export type FunnelEventName = (typeof FUNNEL_EVENTS)[keyof typeof FUNNEL_EVENTS];

export type FunnelEventPayload = {
  name: FunnelEventName;
  params?: Record<string, unknown>;
  ts: number;
};

export type CheckInFunnelKind = "first" | "d1";

export type PaywallSurface = "upsell_banner" | "pricing" | "upgrade";

declare global {
  interface Window {
    __dadiaryFunnel?: FunnelEventPayload[];
    dataLayer?: Record<string, unknown>[];
  }
}

const STANDARD_BY_CUSTOM: Partial<
  Record<FunnelEventName, { event: string; extra?: Record<string, unknown> }>
> = {
  [FUNNEL_EVENTS.photosSubmitted]: {
    event: "ViewContent",
    extra: { content_name: "onboarding_photos", content_category: "onboarding" },
  },
  [FUNNEL_EVENTS.routineShown]: {
    event: "ViewContent",
    extra: { content_name: "starter_routine", content_category: "onboarding" },
  },
  [FUNNEL_EVENTS.signupCtaClick]: {
    event: "Lead",
    extra: { content_name: "save_routine", content_category: "onboarding" },
  },
  [FUNNEL_EVENTS.paywallView]: {
    event: "ViewContent",
    extra: { content_name: "paywall", content_category: "pricing" },
  },
  // registerSuccess is custom-only — register page already fires CompleteRegistration.
  // checkoutConfirm is custom-only — SePay start already fires InitiateCheckout.
  // paid is custom-only — trackPaidOnce also fires Meta Purchase once.
  // guestCheckInSave / guestCheckInClaim / guestCheckInClaimFail / firstCheckIn are custom-only (no standard map).
  // checkInFormView / photoStaged / blur shown+choice / skipSelected /
  // submitAttempt / submitFail are custom-only — same as guest check-in events
  // (no Meta standard map).
};

/**
 * TikTok standard events fired in addition to `ttq.track(funnelName)`.
 * Check-in steps stay custom (`checkin_*`, `activation_first_checkin`) because
 * TikTok has no matching standard. SubmitForm is the exception: it is TikTok's
 * form-submit standard, so `checkin_submit_attempt` fires both.
 * `once: false` fires on every call; omitted means once per tab (same idea as Meta).
 */
export const TIKTOK_STANDARD_BY_CUSTOM: Partial<
  Record<
    FunnelEventName,
    { event: string; extra?: Record<string, unknown>; once?: boolean }
  >
> = {
  [FUNNEL_EVENTS.photosSubmitted]: {
    event: "ViewContent",
    extra: { content_name: "onboarding_photos", content_category: "onboarding" },
  },
  [FUNNEL_EVENTS.routineShown]: {
    event: "ViewContent",
    extra: { content_name: "starter_routine", content_category: "onboarding" },
  },
  // TikTok has no Lead standard. ClickButton is the CTA equivalent of Meta Lead.
  [FUNNEL_EVENTS.signupCtaClick]: {
    event: "ClickButton",
    extra: { content_name: "save_routine", content_category: "onboarding" },
  },
  [FUNNEL_EVENTS.paywallView]: {
    event: "ViewContent",
    extra: { content_name: "paywall", content_category: "pricing" },
  },
  [FUNNEL_EVENTS.checkInSubmitAttempt]: {
    event: "SubmitForm",
    extra: { content_name: "checkin", content_category: "checkin" },
    once: false,
  },
  // firstCheckIn / d1 / form view / photo / blur shown+choice / skip / submit fail / guest claim:
  // custom name only (ttq.track of the funnel event).
  // registerSuccess: custom only — register page fires CompleteRegistration.
  // checkoutConfirm: custom only — SePay start fires InitiateCheckout.
  // paid: custom only — trackPaidOnce fires TikTok CompletePayment.
};

function recordLocal(name: FunnelEventName, params?: Record<string, unknown>): void {
  if (typeof window === "undefined") return;
  const entry: FunnelEventPayload = { name, params, ts: Date.now() };
  window.__dadiaryFunnel = window.__dadiaryFunnel ?? [];
  window.__dadiaryFunnel.push(entry);
  try {
    window.dataLayer = window.dataLayer ?? [];
    window.dataLayer.push({ event: name, ...params });
  } catch {
    /* ignore */
  }
}

const STANDARD_ONCE_PREFIX = "dadiary_funnel_std_";
const CUSTOM_ONCE_PREFIX = "dadiary_funnel_once_";

function trackStandardOnce(
  event: string,
  params?: Record<string, unknown>,
): void {
  const key = `${STANDARD_ONCE_PREFIX}${event}:${String(params?.content_name ?? "")}`;
  try {
    if (sessionStorage.getItem(key) === "1") return;
    sessionStorage.setItem(key, "1");
  } catch {
    /* still fire — better a duplicate than a miss if storage is blocked */
  }
  trackMetaEvent(event, params);
}

const TIKTOK_STANDARD_ONCE_PREFIX = "dadiary_tiktok_std_";

function trackTikTokStandardOnce(
  event: string,
  params?: Record<string, unknown>,
): void {
  const key = `${TIKTOK_STANDARD_ONCE_PREFIX}${event}:${String(params?.content_name ?? "")}`;
  try {
    if (sessionStorage.getItem(key) === "1") return;
    sessionStorage.setItem(key, "1");
  } catch {
    /* still fire — better a duplicate than a miss if storage is blocked */
  }
  trackTikTokEvent(event, params);
}

/** Fire a funnel event (local queue + Meta + TikTok custom, plus mapped standards). */
export function trackFunnelEvent(
  name: FunnelEventName,
  params?: Record<string, unknown>,
): void {
  if (typeof window === "undefined") return;
  recordLocal(name, params);
  trackMetaCustomEvent(name, params);
  trackTikTokEvent(name, params);
  if (params?.intent === "login") return;
  const mapped = STANDARD_BY_CUSTOM[name];
  if (mapped) {
    trackStandardOnce(mapped.event, { ...mapped.extra, ...params });
  }
  const tiktokMapped = TIKTOK_STANDARD_BY_CUSTOM[name];
  if (tiktokMapped) {
    const tiktokParams = { ...tiktokMapped.extra, ...params };
    if (tiktokMapped.once === false) {
      trackTikTokEvent(tiktokMapped.event, tiktokParams);
    } else {
      trackTikTokStandardOnce(tiktokMapped.event, tiktokParams);
    }
  }
}

/**
 * Thin typed alias. Safe on SSR (no-op). Pixel stays off in local/dev.
 */
export const track = trackFunnelEvent;

export function isFunnelEventName(value: string): value is FunnelEventName {
  return (Object.values(FUNNEL_EVENTS) as string[]).includes(value);
}

/** Session key for once-per-tab custom events. */
export function funnelOnceKey(name: FunnelEventName, scope = ""): string {
  const suffix = scope.trim() ? `:${scope.trim()}` : "";
  return `${CUSTOM_ONCE_PREFIX}${name}${suffix}`;
}

type OnceStore = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
};

/** Returns true the first time this key is seen; false on later calls. */
export function claimOnceFlag(store: OnceStore | null, key: string): boolean {
  if (!store) return true;
  try {
    if (store.getItem(key) === "1") return false;
    store.setItem(key, "1");
    return true;
  } catch {
    return true;
  }
}

function defaultSessionStore(): OnceStore | null {
  if (typeof sessionStorage === "undefined") return null;
  return sessionStorage;
}

/** Same as `track()`, but only the first time `name`+`scope` fires in this tab. */
export function trackFunnelEventOnce(
  name: FunnelEventName,
  params?: Record<string, unknown>,
  scope = "",
  store: OnceStore | null = defaultSessionStore(),
): boolean {
  if (!claimOnceFlag(store, funnelOnceKey(name, scope))) return false;
  trackFunnelEvent(name, params);
  return true;
}

function defaultLocalStore(): OnceStore | null {
  if (typeof localStorage === "undefined") return null;
  return localStorage;
}

/** Once per user across tabs — uses localStorage keyed by `userId`. */
export function trackFunnelEventOncePerUser(
  name: FunnelEventName,
  userId: string,
  params?: Record<string, unknown>,
): boolean {
  const id = userId.trim();
  if (!id) return trackFunnelEventOnce(name, params, "anon", defaultLocalStore());
  return trackFunnelEventOnce(name, params, id, defaultLocalStore());
}

/**
 * Meta / dataLayer first. Persist to the backend only when this tab has not
 * already recorded the same surface+scope (same once-flag as the pixel).
 */
export function reportPaywallView(
  input: {
    surface: PaywallSurface;
    feature?: string | null;
    recommendedPlan?: string | null;
  },
  scope = "",
): boolean {
  if (typeof window === "undefined") return false;
  const params = paywallViewParams(input);
  const first = trackFunnelEventOnce(FUNNEL_EVENTS.paywallView, params, scope);
  if (first) {
    void persistPaywallView({
      surface: input.surface,
      feature: typeof params.feature === "string" ? params.feature : undefined,
      recommendedPlan: input.recommendedPlan ?? undefined,
    });
  }
  return first;
}

/**
 * Which completion events to fire after a successful check-in.
 * `first` = never checked in before. `d1` = day-1 return (reminder kind d1).
 * A first check-in on the calendar day after signup emits both.
 */
export function resolveCheckInFunnelKinds(input: {
  neverCheckedIn: boolean;
  reminderKind: "d0" | "d1" | "keep" | null;
}): CheckInFunnelKind[] {
  const kinds: CheckInFunnelKind[] = [];
  if (input.neverCheckedIn) kinds.push("first");
  if (input.reminderKind === "d1") kinds.push("d1");
  return kinds;
}

export function funnelEventForCheckInKind(
  kind: CheckInFunnelKind,
): FunnelEventName {
  return kind === "first" ? FUNNEL_EVENTS.firstCheckIn : FUNNEL_EVENTS.d1CheckIn;
}

export function paywallViewParams(input: {
  surface: PaywallSurface;
  feature?: string | null;
  recommendedPlan?: string | null;
}): Record<string, unknown> {
  const feature = (input.feature ?? "generic").trim() || "generic";
  const params: Record<string, unknown> = {
    surface: input.surface,
    feature,
  };
  if (input.recommendedPlan) params.recommended_plan = input.recommendedPlan;
  return params;
}

const REGISTER_PIXEL_PREFIX = "dadiary_register_pixel_";
const REGISTER_PIXEL_SESSION_KEY = `${REGISTER_PIXEL_PREFIX}session`;
const REGISTER_PIXEL_EVENT_ID_KEY = `${REGISTER_PIXEL_PREFIX}event_id`;

type BrowserStore = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
};

function browserStores(): BrowserStore[] {
  const stores: BrowserStore[] = [];
  try {
    if (typeof localStorage !== "undefined" && localStorage) stores.push(localStorage);
  } catch {
    /* private mode */
  }
  try {
    if (
      typeof sessionStorage !== "undefined" &&
      sessionStorage &&
      !stores.includes(sessionStorage)
    ) {
      stores.push(sessionStorage);
    }
  } catch {
    /* private mode */
  }
  return stores;
}

function storeHas(store: BrowserStore, key: string): boolean {
  try {
    return store.getItem(key) === "1";
  } catch {
    return false;
  }
}

/** First caller wins. The flag is written to both localStorage and sessionStorage. */
function claimBrowserOnce(key: string): boolean {
  const stores = browserStores();
  if (stores.some((store) => storeHas(store, key))) return false;
  for (const store of stores) {
    try {
      store.setItem(key, "1");
    } catch {
      /* one store is enough; a stable event id still dedupes if both fail */
    }
  }
  return true;
}

function readStoredRegisterEventId(): string | null {
  for (const store of browserStores()) {
    try {
      const value = store.getItem(REGISTER_PIXEL_EVENT_ID_KEY)?.trim();
      if (value && /^register_s_[A-Za-z0-9]+$/.test(value)) return value;
    } catch {
      /* try the other store */
    }
  }
  return null;
}

function rememberRegisterEventId(eventId: string): void {
  for (const store of browserStores()) {
    try {
      store.setItem(REGISTER_PIXEL_EVENT_ID_KEY, eventId);
    } catch {
      /* ignore */
    }
  }
}

/** `register_<userId>`. Null when the id is missing or contains an email. */
function registerEventIdForUser(userId: string | null | undefined): string | null {
  const raw = (userId ?? "").trim();
  if (!raw || raw.includes("@")) return null;
  const safe = raw.replace(/[^A-Za-z0-9_-]/g, "");
  if (!safe) return null;
  return `register_${safe}`;
}

function anonymousRegisterEventId(): string {
  const existing = readStoredRegisterEventId();
  if (existing) return existing;
  const created = `register_s_${Math.random().toString(36).slice(2, 12)}`;
  rememberRegisterEventId(created);
  return created;
}

/**
 * TikTok CompleteRegistration + SubmitForm, and Meta CompleteRegistration,
 * once per user after register success.
 *
 * The shared id is `register_<userId>` (no email): TikTok `event_id` and Meta
 * `eventID`. A later copy from a pixel replay, another page, or a session
 * refresh dedupes. The storage flag stops this helper from calling twice.
 */
export function trackRegisterConversion(userId?: string | null): boolean {
  if (typeof window === "undefined") return false;
  const fromUser = registerEventIdForUser(userId);
  const eventId = fromUser ?? anonymousRegisterEventId();
  const onceKey = fromUser
    ? `${REGISTER_PIXEL_PREFIX}${fromUser.slice("register_".length)}`
    : REGISTER_PIXEL_SESSION_KEY;
  if (!claimBrowserOnce(onceKey)) return false;
  trackMetaEvent("CompleteRegistration", { status: true }, eventId);
  trackTikTokEvent(
    "CompleteRegistration",
    { status: true, content_name: "register" },
    { event_id: eventId },
  );
  trackTikTokEvent("SubmitForm", { content_name: "register" }, { event_id: eventId });
  return true;
}

/** Custom `paid` + Meta Purchase, both once-per-invoice (Purchase helper dedupes). */
export function trackPaidOnce(opts?: { planConfirmed?: boolean }): void {
  trackFunnelEventOnce(
    FUNNEL_EVENTS.paid,
    { plan_confirmed: !!opts?.planConfirmed },
    "session",
  );
  trackMetaPurchaseOnce(opts);
}
