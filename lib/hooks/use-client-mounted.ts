"use client";

import { useSyncExternalStore } from "react";

function subscribeMounted(_onStoreChange: () => void) {
  return () => {};
}

/** False during SSR and on the hydration pass so server and client markup match. */
export function useClientMounted(): boolean {
  return useSyncExternalStore(subscribeMounted, () => true, () => false);
}