"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocale } from "next-intl";

import { fetchMascot, mascotQueryKey } from "@/lib/api/mascot";
import { useMascotFeature } from "@/lib/hooks/use-mascot-feature";
import { dismissIntroInvite, introInviteDismissed } from "@/lib/mascot/intro";
import { useAuthStore } from "@/lib/stores/auth-store";

const BeDaIntroInvite = dynamic(
  () => import("@/components/mascot/intro/be-da-intro-invite").then((mod) => mod.BeDaIntroInvite),
  { ssr: false },
);

/**
 * After onboarding, invite a Bé Da account to the intro. It never navigates on its own.
 * `introSeen === false` means this server knows the page and it is still due.
 * A missing field (older API) shows nothing.
 */
export function BeDaIntroNudge() {
  const locale = useLocale();
  const { enabled, pending } = useMascotFeature();
  const userId = useAuthStore((s) => s.user?.id ?? "");
  const completed = useAuthStore((s) => s.user?.onboarding_completed === true);
  const query = useQuery({
    queryKey: mascotQueryKey,
    queryFn: fetchMascot,
    enabled: !pending && enabled && completed,
    staleTime: 30_000,
    retry: 0,
  });
  // Starts hidden so the server markup and the first client paint agree.
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    setDismissed(introInviteDismissed(userId));
  }, [userId]);

  if (!enabled || !completed || dismissed || query.data?.introSeen !== false) return null;

  return (
    <BeDaIntroInvite
      locale={locale}
      gender={query.data.gender === "male" ? "male" : "female"}
      marks={query.data.skinMarks}
      onDismiss={() => {
        dismissIntroInvite(userId);
        setDismissed(true);
      }}
    />
  );
}
