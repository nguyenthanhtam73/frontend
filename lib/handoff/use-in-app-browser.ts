"use client";

import { useSyncExternalStore } from "react";

import { readInAppBrowser, type InAppBrowser } from "@/lib/handoff/in-app-browser";

const subscribe = () => () => {};

/** Null during SSR and hydration, so the server HTML stays the same for everyone. */
export function useInAppBrowser(): InAppBrowser | null {
  return useSyncExternalStore(subscribe, readInAppBrowser, () => null);
}
