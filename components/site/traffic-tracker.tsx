"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

import { getFirstTouch } from "@/lib/analytics/first-touch";
import { isSignupCta, trackGuideView, trackSignupCtaClick, trackVisit } from "@/lib/analytics/traffic";

/** Records the first touch, visits, guide views and signup CTA clicks. Renders nothing. */
export function TrafficTracker() {
  const pathname = usePathname();
  const viewedPath = useRef<string | null>(null);

  useEffect(() => {
    getFirstTouch();
    trackVisit();
  }, []);

  useEffect(() => {
    if (viewedPath.current === pathname) return;
    viewedPath.current = pathname;
    trackGuideView(window.location.pathname);
  }, [pathname]);

  // One delegated listener, so CTAs need no handlers of their own.
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      // auxclick also fires for right clicks; only the middle button opens the link.
      if (event.type === "auxclick" && event.button !== 1) return;
      const target = event.target as Element | null;
      const cta = target?.closest?.("a, button");
      if (cta && isSignupCta(cta)) trackSignupCtaClick(window.location.pathname);
    };
    document.addEventListener("click", onClick, true);
    document.addEventListener("auxclick", onClick, true);
    return () => {
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("auxclick", onClick, true);
    };
  }, []);

  return null;
}
