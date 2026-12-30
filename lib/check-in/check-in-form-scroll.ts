/** Scroll intent: bump to cancel a pending feedback-area scroll. */
export function createScrollGeneration(): {
  bump: () => number;
  isCurrent: (token: number) => boolean;
} {
  let token = 0;
  return {
    bump: () => {
      token += 1;
      return token;
    },
    isCurrent: (t) => t === token,
  };
}

export function scrollYBelowHeader(
  scrollY: number,
  elementTop: number,
  headerBottom: number,
  pad = 8,
): number {
  return Math.max(0, scrollY + elementTop - headerBottom - pad);
}

/** Place the submit-error banner just under fixed/sticky top chrome. */
export function scrollSubmitErrorBannerIntoView(errorEl: HTMLElement | null): void {
  if (!errorEl || typeof window === "undefined") return;
  let headerBottom = 0;
  for (const node of document.querySelectorAll("body *")) {
    const style = getComputedStyle(node);
    if (style.position !== "fixed" && style.position !== "sticky") continue;
    const rect = node.getBoundingClientRect();
    if (rect.height < 8) continue;
    if (rect.top <= 4 && rect.bottom > headerBottom) headerBottom = rect.bottom;
  }
  const rect = errorEl.getBoundingClientRect();
  const top = scrollYBelowHeader(window.scrollY, rect.top, headerBottom);
  window.scrollTo({ top, left: 0, behavior: "instant" });
}

export function scheduleSubmitErrorBannerScroll(
  getErrorEl: () => HTMLElement | null,
): void {
  const run = () => scrollSubmitErrorBannerIntoView(getErrorEl());
  requestAnimationFrame(() => requestAnimationFrame(run));
  window.setTimeout(run, 150);
}

/** After a failed signed-in submit: cancel feedback scroll and show the error banner. */
export function onSignedInSubmitFailed(actions: {
  cancelPendingFeedbackScroll: () => void;
  scrollSubmitErrorBanner: () => void;
}): void {
  actions.cancelPendingFeedbackScroll();
  actions.scrollSubmitErrorBanner();
}