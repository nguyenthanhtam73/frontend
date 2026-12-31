"use client";

import { useTranslations } from "next-intl";
import { useCallback, useEffect, useTransition } from "react";

import { useToast } from "@/hooks/use-toast";
import { useRouter } from "@/i18n/navigation";
import { setAuthTokens } from "@/lib/auth-token";
import type { AuthSession } from "@/lib/auth/email-codes";
import { BE_DA_PATH, directAuthReturnPath } from "@/lib/auth/return-path";
import {
  claimLocalGuestCheckInIfNeeded,
  isGuestCheckInClaimFailure,
  isGuestCheckInPhotosMissing,
} from "@/lib/check-in/claim-guest-check-in";
import {
  claimGuestCoachWelcomeIfNeeded,
  GUEST_CLAIM_RETURN_PATH,
  isClaimableGuestCoachSession,
} from "@/lib/onboarding/claim-guest-coach-welcome";
import { readClaimableGuestSession } from "@/lib/onboarding/coach-welcome-session";
import {
  postRegisterDestination,
  resolveAuthReturnDestination,
} from "@/lib/onboarding/post-auth-destination";
import { buildPricingCheckoutHref, type CheckoutIntent } from "@/lib/premium/checkout-intent";
import { useAuthStore } from "@/lib/stores/auth-store";

/**
 * Everything after the API says yes, shared by every way of signing in: store
 * the session, claim guest work, and go where `?next=` or checkout points.
 */
export function useFinishSignIn({
  checkoutIntent,
  returnPath,
}: {
  checkoutIntent: CheckoutIntent | null;
  returnPath: string | null;
}) {
  const t = useTranslations("auth");
  const router = useRouter();
  const toast = useToast();
  const [, startTransition] = useTransition();

  useEffect(() => {
    router.prefetch(checkoutIntent ? "/pricing" : returnPath || "/onboarding");
    if (!checkoutIntent) router.prefetch(returnPath || "/check-in");
  }, [router, checkoutIntent, returnPath]);

  return useCallback(
    async (session: AuthSession & { tokens: { access_token: string } }) => {
      const token = session.tokens.access_token;
      const user = session.user;
      setAuthTokens(token, session.tokens.refresh_token);
      if (user) {
        useAuthStore.setState({ user, loading: false });
      } else {
        void useAuthStore.getState().refresh();
      }
      let claimed = false;
      const alreadyDone = user?.onboarding_completed === true;
      const hadClaimableGuest =
        !alreadyDone && isClaimableGuestCoachSession(readClaimableGuestSession());
      try {
        const claim = await claimGuestCoachWelcomeIfNeeded(token, {
          alreadyCompleted: alreadyDone,
          onPhotosAttachFailed: () => toast.warning(t("claimGuestPhotosFailed")),
        });
        claimed = Boolean(claim);
      } catch {
        claimed = false;
      }
      let checkInClaimFailed = false;
      try {
        const checkInClaim = await claimLocalGuestCheckInIfNeeded(token);
        if (isGuestCheckInClaimFailure(checkInClaim)) {
          checkInClaimFailed = true;
          toast.error(
            isGuestCheckInPhotosMissing(checkInClaim.reason)
              ? t("claimGuestCheckInPhotosMissing")
              : t("claimGuestCheckInFailed"),
          );
        }
      } catch {
        checkInClaimFailed = true;
        toast.error(t("claimGuestCheckInFailed"));
      }
      if (hadClaimableGuest && !claimed) {
        toast.error(t("claimGuestFailed"));
      }
      const direct = directAuthReturnPath(returnPath);
      const nextPath = checkoutIntent
        ? buildPricingCheckoutHref(checkoutIntent)
        : checkInClaimFailed
          ? // Same destination as register: /check-in holds the retry card.
            postRegisterDestination({
              claimed,
              hadClaimableGuest,
              claimedCheckIn: false,
              user,
              returnPath,
            })
          : direct
            ? direct
            : claimed || hadClaimableGuest
              ? GUEST_CLAIM_RETURN_PATH
              : resolveAuthReturnDestination(user, returnPath);
      // Login answers without `features`; /be-da reads them from GET /me.
      if (nextPath === BE_DA_PATH) await useAuthStore.getState().refresh();
      startTransition(() => {
        router.push(nextPath);
      });
    },
    [checkoutIntent, returnPath, router, t, toast],
  );
}
