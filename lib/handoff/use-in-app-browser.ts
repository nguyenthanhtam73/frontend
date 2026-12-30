"use client";

import { useSyncExternalStore } from "react";

import { readInAppBrowser, type InAppBrowser } from "@/lib/handoff/in-app-browser";

/** UA is only known on the client; schedule one update after mount (noop subscribe stalls forever). */
const subscribe = (onStoreChange: () => void) => {
  if (typeof window === "undefined") return () => {};
  const id = window.setTimeout(onStoreChange, 0);
  return () => window.clearTimeout(id);
};

/** Null during SSR and hydration, so the server HTML stays the same for everyone. */
export function useInAppBrowser(): InAppBrowser | null {
  return useSyncExternalStore(subscribe, readInAppBrowser, () => null);
}
