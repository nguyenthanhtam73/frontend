import { Suspense } from "react";

import { OnboardingV3Preview } from "@/components/onboarding/v3/onboarding-v3-preview";

/** Dev-only v3 onboarding frames — production build returns 404 via dev/layout. */
export default function OnboardingV3DevPage() {
  return (
    <Suspense fallback={null}>
      <OnboardingV3Preview />
    </Suspense>
  );
}