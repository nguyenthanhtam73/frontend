"use client";

import { useSyncExternalStore } from "react";

import { isHandoffPromptRolloutEnabled } from "@/lib/handoff/rollout";

const subscribe = () => () => {};

export function useHandoffPromptRollout(): boolean {
  return useSyncExternalStore(subscribe, isHandoffPromptRolloutEnabled, () => false);
}
