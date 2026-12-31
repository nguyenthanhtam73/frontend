"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { fetchStreak, postUseStreakFreeze, streakQueryKey } from "@/lib/api/streak";
import { useClientMounted } from "@/lib/hooks/use-client-mounted";
import { useHasStoredAuthSession } from "@/lib/hooks/use-stored-auth-session";
import { useAuthStore } from "@/lib/stores/auth-store";
import type { StreakDTO } from "@/lib/types/streak";

/** True when streak fetch is allowed (user resolved or tokens in storage). */
export function useStreakQueryEnabled(): boolean {
  const user = useAuthStore((s) => s.user);
  const hasStoredAuthSession = useHasStoredAuthSession();
  return Boolean(user || hasStoredAuthSession);
}

/** Persisted SkinCheck streak (current / longest / freezes). */
export function useStreak() {
  const enabled = useStreakQueryEnabled();

  return useQuery({
    queryKey: streakQueryKey,
    queryFn: fetchStreak,
    enabled,
    staleTime: 30_000,
    retry: 1,
  });
}

/**
 * Streak-driven UI may treat missing data as “never checked in” before the query
 * settles. Until mounted + fetch idle, keep SSR-shaped markup (D0 details shell).
 */
export function useStreakUiReady(): boolean {
  const mounted = useClientMounted();
  const enabled = useStreakQueryEnabled();
  const { isPending, isFetching, fetchStatus } = useStreak();

  if (!mounted) return false;
  if (!enabled) return true;
  return fetchStatus !== "fetching" && !isPending && !isFetching;
}

/** Consume one streak freeze; updates the streak query cache on success. */
export function useUseStreakFreeze() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: postUseStreakFreeze,
    onSuccess: (data: StreakDTO) => {
      queryClient.setQueryData(streakQueryKey, data);
    },
  });
}