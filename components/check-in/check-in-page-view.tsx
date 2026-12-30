"use client";

import { useEffect, useRef } from "react";

import {
  FIRST_PARTY_FUNNEL_EVENTS,
  sendFunnelEvent,
} from "@/lib/analytics/funnel-events";
import { buildCheckInPageViewPayload } from "@/lib/check-in/check-in-page-view-analytics";
import { useClientMounted } from "@/lib/hooks/use-client-mounted";
import { useHasStoredAuthSession } from "@/lib/hooks/use-stored-auth-session";
import { useStreak, useStreakUiReady } from "@/lib/hooks/use-streak";
import { usePrivacyStore } from "@/lib/stores/privacy-store";
import { useAuthStore } from "@/lib/stores/auth-store";
import { usePrivacyHydrated } from "@/lib/use-privacy-hydrated";

/** Fires `checkin_page_view` once when /check-in is ready to describe the visitor. */
export function CheckInPageView() {
  const sent = useRef(false);
  const user = useAuthStore((s) => s.user);
  const authResolved = useClientMounted();
  const hasStoredAuthSession = useHasStoredAuthSession();
  const signedIn = Boolean(user || hasStoredAuthSession);
  const privacyHydrated = usePrivacyHydrated();
  const skipFaceCapture = usePrivacyStore((s) => s.skipFaceCapture);
  const streakQuery = useStreak();
  const streakReady = useStreakUiReady();

  useEffect(() => {
    if (sent.current) return;
    const payload = buildCheckInPageViewPayload({
      privacyHydrated,
      authResolved,
      signedIn,
      streakReady,
      streak: streakQuery.data,
      skipFaceCapture: privacyHydrated && skipFaceCapture,
    });
    if (!payload) return;
    sent.current = true;
    sendFunnelEvent(FIRST_PARTY_FUNNEL_EVENTS.checkInPageView, payload);
  }, [
    authResolved,
    privacyHydrated,
    signedIn,
    skipFaceCapture,
    streakQuery.data,
    streakReady,
  ]);

  return null;
}