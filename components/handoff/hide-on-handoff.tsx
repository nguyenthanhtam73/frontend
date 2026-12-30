"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { isHandoffPath } from "@/lib/handoff/links";

/**
 * Keeps pixels, analytics and site chrome off the handoff page, whose URL can
 * carry a one-time token.
 */
export function HideOnHandoff({ children }: { children: ReactNode }) {
  return isHandoffPath(usePathname()) ? null : children;
}
