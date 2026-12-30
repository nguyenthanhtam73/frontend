"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useTranslations, useFormatter } from "next-intl";
import {
  AlertCircle,
  Eye,
  RefreshCw,
} from "lucide-react";

import { ProductSuggestionsCard } from "@/components/coach/product-suggestions-card";
import {
  CoachWelcomeCta,
  CoachWelcomePrimaryCtaBlock,
  CoachWelcomeStickyBar,
} from "@/components/onboarding/coach-welcome-cta";
import { ActivationPushCta } from "@/components/activation/activation-push-cta";
import { HandoffPrompt } from "@/components/handoff/handoff-prompt";
import { FirstCheckInPrompt } from "@/components/onboarding/first-check-in-prompt";
import {
  CoachWelcomeCelebrationHeader,
} from "@/components/onboarding/coach-welcome-payoff";
import {
  CoachWelcomeSection,
} from "@/components/onboarding/coach-welcome-section";
import { CoachWelcomeSkinReadback } from "@/components/onboarding/coach-welcome-skin-readback";
import { OnboardingDeleteSection } from "@/components/onboarding/onboarding-delete-section";
import {
  StarterRoutineCards,
  starterHasFoldableGuidance,
} from "@/components/onboarding/starter-routine-cards";
import {
  StarterRoutineSafetySection,
  StarterRoutineSupportExtras,
} from "@/components/onboarding/starter-routine-extras";
import { StarterRoutineFeedback } from "@/components/onboarding/starter-routine-feedback";
import { StarterRoutineGenerationNotice } from "@/components/onboarding/starter-routine-generation-notice";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Link, useRouter } from "@/i18n/navigation";
import { useToast } from "@/hooks/use-toast";
import { fetchSkinProfile } from "@/lib/api/profile";
import { getAccessToken } from "@/lib/auth-token";
import { buildAuthHrefWithNext } from "@/lib/auth/return-path";
import {
  clearCoachWelcomeSession,
  readCoachWelcomeSession,
  isGuestCoachSession,
} from "@/lib/onboarding/coach-welcome-session";
import {
  claimGuestCoachWelcomeIfNeeded,
  GUEST_CLAIM_RETURN_PATH,
  isClaimableGuestCoachSession,
  retryAttachGuestClaimPhotos,
  sessionLooksLikeGuestTrial,
} from "@/lib/onboarding/claim-guest-coach-welcome";
import { buildCoachWelcomeFromProfile } from "@/lib/onboarding/coach-welcome-from-profile";
import { isUserUploadUrl, preferFreshProfilePhotoUrls } from "@/lib/media/upload-url";
import { normalizeReviewPhotoUrls } from "@/lib/onboarding/photo-session-urls";
import { isOnboardingComplete } from "@/lib/onboarding/snapshot";
import { loadGuestReviewFromSession } from "@/lib/onboarding/review-data";
import { useAuthStore } from "@/lib/stores/auth-store";
import { fetchCoachWelcomeAnalysisPending } from "@/lib/onboarding/coach-welcome-analysis-pending";
import { useStarterRoutineLive } from "@/lib/onboarding/use-starter-routine-live";
import {
  hasNeverCheckedIn,
  isFirstCheckInLaterToday,
} from "@/lib/activation/first-check-in";
import { FUNNEL_EVENTS, trackFunnelEvent } from "@/lib/analytics/funnel";
import { useStreak } from "@/lib/hooks/use-streak";
import { streakDateKey } from "@/lib/streak/history";
import { consumeJustCompletedOnboarding } from "@/lib/stores/onboarding-store";
import {
  COACH_WELCOME_SESSION_EVENT,
  GUEST_COACH_PROFILE_ID,
  type CoachWelcomePayload,
  type StarterRoutineDTO,
} from "@/lib/types/starter-routine";
import { cn } from "@/lib/utils";

type LoadedCoachWelcome = {
  profileId: string | null;
  starter: StarterRoutineDTO;
  pending: boolean;
  completedAt: string | null;
  isGuest: boolean;
  coachingNotes?: string;
  photoUrls?: string[];
  analysisPhase?: string | null;
  analysisSeverity?: string | null;
  analysisRegions?: string[];
  analysisConcerns?: string[];
};

/** Sync hydrate from sessionStorage — avoids skeleton flash when navigating from review. */
function loadedFromCoachSession(
  session: CoachWelcomePayload,
  token: string | null,
): LoadedCoachWelcome {
  const isGuest = isGuestCoachSession(session, Boolean(token));
  const sessionNotes =
    session.coachingNotes?.trim() ||
    session.reviewSummary?.skin_analysis?.coaching_notes?.trim() ||
    session.starterRoutine.skin_readback?.trim() ||
    "";
  return {
    profileId: session.profileId ?? null,
    starter: session.starterRoutine,
    pending: session.starterRoutinePending === true,
    completedAt: session.reviewSummary?.completed_at ?? null,
    isGuest,
    coachingNotes: sessionNotes || undefined,
    photoUrls: preferFreshProfilePhotoUrls(
      normalizeReviewPhotoUrls(session.reviewSummary?.photo_urls ?? []),
      undefined,
    ),
    analysisPhase: session.reviewSummary?.skin_analysis?.phase ?? null,
    analysisSeverity: session.reviewSummary?.skin_analysis?.severity_level ?? null,
    analysisRegions: session.reviewSummary?.skin_analysis?.primary_regions,
    analysisConcerns: session.reviewSummary?.skin_analysis?.main_concerns?.length
      ? session.reviewSummary.skin_analysis.main_concerns
      : undefined,
  };
}

function CoachWelcomeLoaded({
  profileId: initialProfileId,
  starter: initialStarter,
  pending: initialPending,
  completedAt,
  isGuest,
  coachingNotes,
  photoUrls: initialPhotoUrls,
  analysisPhase: initialPhase,
  analysisSeverity: initialSeverity,
  analysisRegions: initialRegions,
  analysisConcerns: initialConcerns,
  onAccountClaimed,
}: LoadedCoachWelcome & { onAccountClaimed?: () => void }) {
  const t = useTranslations("coachWelcome");
  const tAuth = useTranslations("auth");
  const tReview = useTranslations("onboarding.review");
  const formatter = useFormatter();
  const toast = useToast();
  const router = useRouter();
  const userId = useAuthStore((s) => s.user?.id);
  const streakQuery = useStreak();
  const [profileId, setProfileId] = useState(initialProfileId);
  const [livePhotoUrls, setLivePhotoUrls] = useState<string[] | null>(null);
  const [idbPhotoUrls, setIdbPhotoUrls] = useState<string[]>([]);
  const [retryAiLoading, setRetryAiLoading] = useState(false);
  const [saveLoading, setSaveLoading] = useState(false);
  const [retryPhotosLoading, setRetryPhotosLoading] = useState(false);
  const [photosAttachFailed, setPhotosAttachFailed] = useState(
    () => readCoachWelcomeSession()?.photosAttachFailed === true,
  );
  const [analysisPending, setAnalysisPending] = useState(false);
  const {
    starter,
    isGeneratingRoutine,
    showFallbackBanner,
    routineJustUpdated,
    retryAiGeneration,
  } = useStarterRoutineLive({
    initialStarter,
    initialPending,
    isGuest,
  });
  const session = readCoachWelcomeSession();
  const showRetryAi =
    isGuest &&
    (showFallbackBanner || session?.usedDefaultRoutine === true) &&
    !isGeneratingRoutine;
  const pendingAccountClaim =
    isGuest &&
    Boolean(getAccessToken()) &&
    isClaimableGuestCoachSession(session);
  const signedIn = Boolean(getAccessToken());
  const analysis = session?.reviewSummary?.skin_analysis;
  const [laterToday, setLaterToday] = useState(false);
  const hideSecondaryLinks =
    signedIn &&
    !isGuest &&
    !pendingAccountClaim &&
    !laterToday &&
    hasNeverCheckedIn(streakQuery.data);

  useEffect(() => {
    setLaterToday(
      Boolean(userId) && isFirstCheckInLaterToday(userId ?? "", streakDateKey()),
    );
  }, [userId]);

  useEffect(() => {
    if (isGuest || !signedIn) {
      setAnalysisPending(false);
      return;
    }
    let cancelled = false;
    void fetchCoachWelcomeAnalysisPending().then((value) => {
      if (!cancelled) setAnalysisPending(value);
    });
    return () => {
      cancelled = true;
    };
  }, [isGuest, signedIn]);

  useEffect(() => {
    router.prefetch("/check-in");
  }, [router]);

  useEffect(() => {
    setProfileId(initialProfileId);
  }, [initialProfileId]);

  useEffect(() => {
    trackFunnelEvent(FUNNEL_EVENTS.routineShown, {
      guest: isGuest,
      pending: initialPending,
    });
  }, [isGuest, initialPending]);

  useEffect(() => {
    // Catch attach-fail patches that may have landed before this listener mounted.
    setPhotosAttachFailed(
      readCoachWelcomeSession()?.photosAttachFailed === true,
    );
  }, []);

  useEffect(() => {
    const onSessionPatch = (event: Event) => {
      const patch = (event as CustomEvent<Partial<CoachWelcomePayload>>).detail;
      if (patch?.profileId) setProfileId(patch.profileId);
      if (patch?.photosAttachFailed === true) setPhotosAttachFailed(true);
      if (patch?.photosAttachFailed === false) setPhotosAttachFailed(false);
      const nextPhotos = patch?.reviewSummary?.photo_urls;
      if (nextPhotos?.length) {
        setPhotosAttachFailed(false);
        setLivePhotoUrls(normalizeReviewPhotoUrls(nextPhotos));
        setIdbPhotoUrls((prev) => {
          for (const u of prev) {
            if (u.startsWith("blob:")) {
              try {
                URL.revokeObjectURL(u);
              } catch {
                /* ignore */
              }
            }
          }
          return [];
        });
      }
    };
    window.addEventListener(COACH_WELCOME_SESSION_EVENT, onSessionPatch);
    return () =>
      window.removeEventListener(COACH_WELCOME_SESSION_EVENT, onSessionPatch);
  }, []);

  const completedLabel = (() => {
    if (!completedAt) return "";
    const d = new Date(completedAt);
    if (Number.isNaN(d.getTime())) return "";
    return formatter.dateTime(d, { dateStyle: "long", timeStyle: "short" });
  })();

  const skinReadback =
    coachingNotes?.trim() || starter.skin_readback?.trim() || "";

  const canFeedback =
    !isGuest && profileId && profileId !== GUEST_COACH_PROFILE_ID;

  const guestVariant = showFallbackBanner ? "fallback" : "ready";

  const photoUrls = useMemo(() => {
    if (livePhotoUrls?.length) return livePhotoUrls;
    if (initialPhotoUrls?.length) return initialPhotoUrls;
    return preferFreshProfilePhotoUrls(
      normalizeReviewPhotoUrls(session?.reviewSummary?.photo_urls ?? []),
      undefined,
    );
  }, [
    livePhotoUrls,
    initialPhotoUrls,
    session?.reviewSummary?.photo_urls,
  ]);

  useEffect(() => {
    const shouldLoadIdb =
      Boolean(session?.guestPhotosIdb) ||
      (isGuest &&
        session?.reviewSummary?.photos_skipped !== true &&
        photoUrls.length === 0);
    if (!shouldLoadIdb || photoUrls.length > 0) return;
    if (session?.reviewSummary?.photos_skipped === true) return;
    let cancelled = false;
    let created: string[] = [];
    void (async () => {
      const { loadGuestClaimPhotos, revokeGuestPhotoPreviews } = await import(
        "@/lib/onboarding/guest-photo-idb"
      );
      const items = await loadGuestClaimPhotos();
      if (cancelled) {
        revokeGuestPhotoPreviews(items);
        return;
      }
      created = items.map((p) => p.preview);
      setIdbPhotoUrls(created);
    })();
    return () => {
      cancelled = true;
      for (const u of created) {
        if (u.startsWith("blob:")) {
          try {
            URL.revokeObjectURL(u);
          } catch {
            /* ignore */
          }
        }
      }
    };
  }, [
    isGuest,
    session?.guestPhotosIdb,
    session?.reviewSummary?.photos_skipped,
    photoUrls.length,
  ]);

  const displayPhotoUrls = photoUrls.length ? photoUrls : idbPhotoUrls;

  const phaseHint =
    initialPhase || analysis?.phase || null;
  const severityHint =
    initialSeverity || analysis?.severity_level || undefined;
  const regionsHint =
    initialRegions?.length
      ? initialRegions
      : analysis?.primary_regions;
  const concernsHint =
    initialConcerns?.length
      ? initialConcerns
      : analysis?.main_concerns?.length
        ? analysis.main_concerns
        : analysis?.concern_types;

  const handleSaveToAccount = () => {
    const token = getAccessToken();
    if (!token || saveLoading) return;
    setSaveLoading(true);
    void claimGuestCoachWelcomeIfNeeded(token, {
      onPhotosAttachFailed: () => {
        setPhotosAttachFailed(true);
        toast.warning(tAuth("claimGuestPhotosFailed"));
      },
    })
      .then((claim) => {
        if (!claim) {
          toast.error(tAuth("claimGuestFailed"));
          return;
        }
        onAccountClaimed?.();
      })
      .catch(() => {
        toast.error(tAuth("claimGuestFailed"));
      })
      .finally(() => setSaveLoading(false));
  };

  const handleRetryPhotos = () => {
    const token = getAccessToken();
    if (!token || retryPhotosLoading) return;
    setRetryPhotosLoading(true);
    void retryAttachGuestClaimPhotos(token)
      .then((urls) => {
        if (!urls?.length) {
          toast.warning(t("retryPhotosFailed"));
          return;
        }
        toast.success(t("retryPhotosSuccess"));
      })
      .catch(() => {
        toast.warning(t("retryPhotosFailed"));
      })
      .finally(() => setRetryPhotosLoading(false));
  };

  const showRetryPhotos =
    !isGuest && photosAttachFailed && !isGeneratingRoutine;

  return (
    <>
      <div className="mx-auto w-full max-w-2xl space-y-4 pb-28 sm:space-y-5 sm:pb-6">
        <CoachWelcomeSection>
          <CoachWelcomeCelebrationHeader isGuest={isGuest} />
        </CoachWelcomeSection>

        {signedIn && !isGuest && !pendingAccountClaim ? (
          <>
            <HandoffPrompt returnPath="/check-in" />
            <ActivationPushCta surface="coach_welcome" />
          </>
        ) : null}

        <FirstCheckInPrompt
          signedIn={signedIn}
          isGuest={isGuest}
          pendingAccountClaim={pendingAccountClaim}
          onLaterToday={() => setLaterToday(true)}
        />

        <CoachWelcomeSection>
          <StarterRoutineGenerationNotice
            isGeneratingRoutine={isGeneratingRoutine}
            showFallbackBanner={showFallbackBanner}
            showRetryAi={showRetryAi}
            analysisPending={analysisPending}
            isGuest={isGuest}
            retryLoading={retryAiLoading}
            onRetryAi={() => {
              setRetryAiLoading(true);
              void retryAiGeneration().finally(() => setRetryAiLoading(false));
            }}
          />
          {showRetryPhotos ? (
            <div
              className="mt-3 space-y-2 rounded-lg border border-amber-200/80 bg-amber-50/80 px-3 py-3 text-sm leading-relaxed text-amber-950/80 dark:border-amber-500/30 dark:bg-amber-950/40 dark:text-amber-100/90"
              role="status"
              data-testid="coach-welcome-retry-photos"
            >
              <p>{t("retryPhotosNotice")}</p>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="gap-1.5 border-amber-300/80 bg-background/80"
                disabled={retryPhotosLoading}
                onClick={handleRetryPhotos}
              >
                <RefreshCw
                  className={`size-3.5 ${retryPhotosLoading ? "animate-spin" : ""}`}
                  aria-hidden
                />
                {retryPhotosLoading
                  ? t("retryPhotosLoading")
                  : t("retryPhotosCta")}
              </Button>
            </div>
          ) : null}
        </CoachWelcomeSection>

        <CoachWelcomeSection id="coach-welcome-routine">
          <div
            className={cn(
              "space-y-0",
              "transition-all duration-500 motion-safe:animate-in motion-safe:fade-in",
              routineJustUpdated &&
                "rounded-xl bg-emerald-500/[0.06] p-2 shadow-md ring-2 ring-emerald-400/45 motion-safe:duration-500 sm:p-3",
            )}
          >
            <StarterRoutineCards
              starter={starter}
              noStepsLabel={t("noSteps")}
              featured
              compactTips={false}
              emphasize
              sectionTitle={t("routineSectionTitle")}
              sectionSubtitle={t("routineSectionSub")}
              carePhaseHint={phaseHint}
              concerns={concernsHint}
              severity={severityHint}
              regions={regionsHint}
              skinType={session?.reviewSummary?.skin_type}
            />
          </div>
        </CoachWelcomeSection>

        <CoachWelcomeSection>
          <CoachWelcomePrimaryCtaBlock
            isGuest={isGuest}
            signedIn={signedIn}
            pendingAccountClaim={pendingAccountClaim}
            saveLoading={saveLoading}
            onSaveToAccount={handleSaveToAccount}
          />
        </CoachWelcomeSection>

        {skinReadback ? (
          <CoachWelcomeSection>
            <CoachWelcomeSkinReadback
              text={skinReadback}
              photos={displayPhotoUrls.length ? displayPhotoUrls : undefined}
              phaseHint={phaseHint}
            />
          </CoachWelcomeSection>
        ) : null}

        <StarterRoutineSupportExtras
          starter={starter}
          skinReadback={skinReadback}
        />

        {/* Suggestions wall only when steps can't carry folded tips — avoids duplicate commerce. */}
        {!starterHasFoldableGuidance(starter) &&
        starter.product_suggestions &&
        starter.product_suggestions.length > 0 ? (
          <CoachWelcomeSection>
            <ProductSuggestionsCard
              suggestions={starter.product_suggestions}
              source="starter_routine"
              contextId={profileId ?? undefined}
              maxVisible={99}
              emphasize
            />
          </CoachWelcomeSection>
        ) : null}

        <StarterRoutineSafetySection starter={starter} />

        {canFeedback ? (
          <CoachWelcomeSection>
            <StarterRoutineFeedback profileId={profileId} compact />
          </CoachWelcomeSection>
        ) : null}

        <CoachWelcomeSection>
          <CoachWelcomeCta
            isGuest={isGuest}
            signedIn={signedIn}
            pendingAccountClaim={pendingAccountClaim}
            saveLoading={saveLoading}
            onSaveToAccount={handleSaveToAccount}
            guestVariant={guestVariant}
            hideSecondaryLinks={hideSecondaryLinks}
          />
        </CoachWelcomeSection>

        <CoachWelcomeSection className="mt-4 border-t border-border/40 pt-6">
          {completedLabel ? (
            <CoachWelcomeCelebrationHeader
              metaOnly
              completedLabel={tReview("completedOn", { date: completedLabel })}
              className="mb-2"
            />
          ) : null}
          <p className="mb-1 inline-flex w-full items-center gap-2 text-[10px] leading-relaxed text-muted-foreground/70 sm:w-auto">
            <Eye className="size-3 shrink-0" aria-hidden />
            {tReview("readOnlyHint")}
          </p>
          <OnboardingDeleteSection
            isGuest={isGuest}
            variant="subtle"
          />
        </CoachWelcomeSection>
      </div>

      <CoachWelcomeStickyBar
        isGuest={isGuest}
        signedIn={signedIn}
        pendingAccountClaim={pendingAccountClaim}
        saveLoading={saveLoading}
        onSaveToAccount={handleSaveToAccount}
      />
    </>
  );
}

export function CoachWelcomeClient() {
  const t = useTranslations("coachWelcome");
  // Sync-read session on first client render so review → coach-welcome skips skeleton.
  // Completed account + leftover guest trial → skip paint (load clears + fetches profile).
  // Incomplete + guest trial (e.g. claim failed) → keep paint so trial isn't wiped.
  const [loaded, setLoaded] = useState<LoadedCoachWelcome | null>(() => {
    if (typeof window === "undefined") return null;
    const session = readCoachWelcomeSession();
    if (!session?.starterRoutine) return null;
    const token = getAccessToken();
    if (
      token &&
      sessionLooksLikeGuestTrial(session) &&
      useAuthStore.getState().user?.onboarding_completed === true
    ) {
      return null;
    }
    return loadedFromCoachSession(session, token);
  });
  const [loading, setLoading] = useState(() => {
    if (typeof window === "undefined") return true;
    const session = readCoachWelcomeSession();
    if (!session?.starterRoutine) return true;
    if (
      getAccessToken() &&
      sessionLooksLikeGuestTrial(session) &&
      useAuthStore.getState().user?.onboarding_completed === true
    ) {
      return true;
    }
    return false;
  });
  const [view, setView] = useState<"ok" | "anon" | "empty" | "error">("ok");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    consumeJustCompletedOnboarding();
  }, []);

  /** Enrich notes/photos from profile without blanking the already-painted session UI. */
  const enrichFromProfile = useCallback(async (base: LoadedCoachWelcome) => {
    const token = getAccessToken();
    if (!token || base.isGuest) return;

    const hasRichNotes = Boolean(base.coachingNotes?.trim());
    const storedPhotos = base.photoUrls ?? [];
    // Signed `/uploads` links in session expire. Re-read GET /profile/skin.
    const mustRefreshPhotos =
      storedPhotos.length === 0 || storedPhotos.some((url) => isUserUploadUrl(url));
    if (hasRichNotes && !mustRefreshPhotos) return;

    try {
      const prof = await fetchSkinProfile();
      if (!prof || !isOnboardingComplete(prof)) return;
      const fromProf = buildCoachWelcomeFromProfile(prof);
      if (!fromProf) return;
      setLoaded((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          profileId: fromProf.profileId || prev.profileId,
          pending: prev.pending || fromProf.pending,
          completedAt: prev.completedAt || fromProf.completedAt,
          coachingNotes: hasRichNotes
            ? prev.coachingNotes
            : fromProf.coachingNotes || prev.coachingNotes,
          photoUrls: preferFreshProfilePhotoUrls(prev.photoUrls, fromProf.photoUrls),
          analysisPhase: prev.analysisPhase ?? fromProf.analysisPhase,
          analysisSeverity:
            prev.analysisSeverity ?? fromProf.analysisHints.severity,
          analysisRegions:
            prev.analysisRegions ?? fromProf.analysisHints.regions,
          analysisConcerns:
            prev.analysisConcerns ?? fromProf.analysisHints.concerns,
        };
      });
    } catch {
      /* keep session paint */
    }
  }, []);

  const load = useCallback(async () => {
    setErrorMsg(null);
    setView("ok");

    const session = readCoachWelcomeSession();
    const token = getAccessToken();

    // Fast path: paint session immediately (review → coach-welcome), enrich later.
    // Completed accounts: wipe leftover guest trials (wrong routine/CTAs).
    // Incomplete + still-claimable trial: keep session for "Save to account" CTA.
    if (session?.starterRoutine) {
      if (token && sessionLooksLikeGuestTrial(session)) {
        const alreadyCompleted =
          useAuthStore.getState().user?.onboarding_completed === true;
        if (alreadyCompleted) {
          clearCoachWelcomeSession();
        } else {
          // Keep trial for "Save to account" — do not auto-claim here (avoids
          // racing a second CompleteOnboarding with the CTA button).
          const fromSession = loadedFromCoachSession(session, token);
          setLoaded(fromSession);
          setLoading(false);
          return;
        }
      } else {
        const fromSession = loadedFromCoachSession(session, token);
        setLoaded(fromSession);
        setLoading(false);
        void enrichFromProfile(fromSession);
        return;
      }
    }

    setLoading(true);
    setLoaded(null);

    if (!token) {
      const guestReview = loadGuestReviewFromSession();
      if (guestReview?.starter) {
        const guestSession = readCoachWelcomeSession();
        const analysis = guestSession?.reviewSummary?.skin_analysis;
        setLoaded({
          profileId: guestReview.profileId,
          starter: guestReview.starter,
          pending: guestReview.starterRoutinePending === true,
          completedAt: guestReview.completedAt,
          isGuest: true,
          coachingNotes: guestReview.coachingNotes,
          photoUrls: guestReview.photoUrls,
          analysisPhase: analysis?.phase ?? null,
          analysisSeverity: analysis?.severity_level ?? null,
          analysisRegions: analysis?.primary_regions,
          analysisConcerns: analysis?.main_concerns?.length
            ? analysis.main_concerns
            : guestReview.concerns,
        });
        setLoading(false);
        return;
      }

      setView("anon");
      setLoading(false);
      return;
    }

    try {
      const prof = await fetchSkinProfile();
      if (prof && isOnboardingComplete(prof)) {
        const fromProf = buildCoachWelcomeFromProfile(prof);
        if (fromProf) {
          setLoaded({
            profileId: fromProf.profileId,
            starter: fromProf.starter,
            pending: fromProf.pending,
            completedAt: fromProf.completedAt,
            isGuest: false,
            coachingNotes: fromProf.coachingNotes,
            photoUrls: fromProf.photoUrls,
            analysisPhase: fromProf.analysisPhase,
            analysisSeverity: fromProf.analysisHints.severity,
            analysisRegions: fromProf.analysisHints.regions,
            analysisConcerns: fromProf.analysisHints.concerns,
          });
          return;
        }
      }
      setView("empty");
    } catch (err) {
      if (err instanceof Error && err.message === "auth") {
        setView("anon");
        return;
      }
      setView("error");
      setErrorMsg(t("errorFetch"));
    } finally {
      setLoading(false);
    }
  }, [enrichFromProfile, t]);

  useEffect(() => {
    void load();
  }, [load]);

  // Cold load often has token before /me hydrates user. When completed flag
  // arrives, wipe leftover guest trial and reload the real profile.
  const onboardingCompleted = useAuthStore((s) => s.user?.onboarding_completed);
  useEffect(() => {
    if (onboardingCompleted !== true) return;
    if (!sessionLooksLikeGuestTrial(readCoachWelcomeSession())) return;
    clearCoachWelcomeSession();
    void load();
  }, [onboardingCompleted, load]);

  if (loading) {
    return (
      <div className="mx-auto w-full max-w-2xl space-y-6" role="status" aria-live="polite">
        <Skeleton className="h-8 w-48 rounded-lg" />
        <Skeleton className="h-4 w-full max-w-md rounded-md" />
        <Skeleton className="h-28 w-full rounded-xl" />
        <div className="grid gap-4 sm:grid-cols-2">
          <Skeleton className="h-48 w-full rounded-xl" />
          <Skeleton className="h-48 w-full rounded-xl" />
        </div>
        <p className="sr-only">{t("loading")}</p>
      </div>
    );
  }

  if (view === "error") {
    return (
      <div className="mx-auto max-w-lg space-y-4 text-center">
        <div className="inline-flex items-center gap-2 text-sm font-medium text-destructive" role="alert">
          <AlertCircle className="size-4 shrink-0" aria-hidden />
          {errorMsg ?? t("errorFetch")}
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className={cn(buttonVariants({ variant: "outline" }), "gap-2")}
        >
          <RefreshCw className="size-4" aria-hidden />
          {t("retry")}
        </button>
      </div>
    );
  }

  if (view === "anon") {
    return (
      <div className="mx-auto max-w-lg space-y-4 text-center">
        <p className="text-muted-foreground">{t("needSignIn")}</p>
        <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
          <Link
            href={buildAuthHrefWithNext("/register", GUEST_CLAIM_RETURN_PATH)}
            className={cn(buttonVariants({ variant: "default", size: "lg" }), "w-full sm:w-auto")}
            onClick={() =>
              trackFunnelEvent(FUNNEL_EVENTS.signupCtaClick, { surface: "anon" })
            }
          >
            {t("ctaGuestRegisterToCheckIn")}
          </Link>
          <Link
            href={buildAuthHrefWithNext("/login", GUEST_CLAIM_RETURN_PATH)}
            className={cn(buttonVariants({ variant: "outline", size: "lg" }), "w-full sm:w-auto")}
          >
            {t("signInCta")}
          </Link>
          <Link href="/onboarding" className={cn(buttonVariants({ variant: "ghost", size: "lg" }), "w-full sm:w-auto")}>
            {t("backOnboarding")}
          </Link>
        </div>
      </div>
    );
  }

  if (!loaded || view === "empty") {
    const signedIn = Boolean(getAccessToken());
    return (
      <div className="mx-auto max-w-lg space-y-4 text-center">
        <p className="text-muted-foreground">{t("empty")}</p>
        <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
          {signedIn ? (
            <Link
              href="/check-in"
              className={cn(buttonVariants({ variant: "default", size: "lg" }), "w-full sm:w-auto")}
              data-testid="coach-welcome-empty-check-in"
            >
              {t("firstCheckIn.cta")}
            </Link>
          ) : null}
          <Link
            href="/onboarding"
            className={cn(
              buttonVariants({
                variant: signedIn ? "outline" : "default",
                size: "lg",
              }),
              "w-full sm:w-auto",
            )}
          >
            {t("backOnboarding")}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <CoachWelcomeLoaded
      key={`${loaded.profileId ?? "none"}-${loaded.isGuest ? "guest" : "user"}`}
      {...loaded}
      onAccountClaimed={() => {
        const session = readCoachWelcomeSession();
        const token = getAccessToken();
        if (!session?.starterRoutine) {
          void load();
          return;
        }
        setLoaded(loadedFromCoachSession(session, token));
      }}
    />
  );
}
