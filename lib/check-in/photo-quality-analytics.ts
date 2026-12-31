import { FUNNEL_EVENTS, trackFunnelEvent } from "@/lib/analytics/funnel";
import {
  FIRST_PARTY_FUNNEL_EVENTS,
  sendFunnelEvent,
  type CheckInFunnelContext,
} from "@/lib/analytics/funnel-events";

import type { PhotoQualityReason } from "./photo-quality-reason";
const warnedPhotoKeys = new Set<string>();

/** Returns false when this photo key was already reported. */
export function claimPhotoQualityWarningEmit(photoKey: string): boolean {
  if (!photoKey || warnedPhotoKeys.has(photoKey)) return false;
  warnedPhotoKeys.add(photoKey);
  return true;
}

export type PhotoQualityWarningProps = {
  slot: 0 | 1;
  reason: PhotoQualityReason;
  photo_key: string;
  score?: number;
};

export function buildPhotoQualityWarningProps(
  slot: 0 | 1,
  reason: PhotoQualityReason,
  photoKey: string,
  score?: number,
): PhotoQualityWarningProps {
  return {
    slot,
    reason,
    photo_key: photoKey,
    ...(score !== undefined ? { score } : {}),
  };
}

/** Once per `photoKey`. Replaces separate blur_shown when quality is unified (no double blur). */
export function reportPhotoQualityWarning(
  slot: 0 | 1,
  reason: PhotoQualityReason,
  photoKey: string,
  score: number | undefined,
  context?: CheckInFunnelContext,
): void {
  if (!claimPhotoQualityWarningEmit(photoKey)) return;
  try {
    const props = buildPhotoQualityWarningProps(slot, reason, photoKey, score);
    trackFunnelEvent(FUNNEL_EVENTS.photoQualityWarning, props);
    sendFunnelEvent(FIRST_PARTY_FUNNEL_EVENTS.photoQualityWarning, {
      ...props,
      ...context,
    });
  } catch {
    /* analytics must never throw */
  }
}

/** Test helper */
export function clearPhotoQualityWarningDedupeForTest(): void {
  warnedPhotoKeys.clear();
}