"use client";

import { useSyncExternalStore } from "react";

import { AUTH_CHANGED_EVENT, getAccessToken, getRefreshToken } from "@/lib/auth-token";

function subscribeStoredAuth(onStoreChange: () => void) {
  if (typeof window === "undefined") return () => {};
  const notify = () => onStoreChange();
  window.addEventListener(AUTH_CHANGED_EVENT, notify);
  window.addEventListener("storage", notify);
  return () => {
    window.removeEventListener(AUTH_CHANGED_EVENT, notify);
    window.removeEventListener("storage", notify);
  };
}

function readStoredAuthSession(): boolean {
  return Boolean(getAccessToken() || getRefreshToken());
}

/** False during SSR and on the hydration pass so markup matches the server. */
function readStoredAuthSessionServer(): boolean {
  return false;
}

/** Tokens in localStorage imply a signed-in session before GET /me resolves. */
export function useHasStoredAuthSession(): boolean {
  return useSyncExternalStore(
    subscribeStoredAuth,
    readStoredAuthSession,
    readStoredAuthSessionServer,
  );
}