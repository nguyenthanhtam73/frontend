"use client";

import dynamic from "next/dynamic";

import { usePathname } from "@/i18n/navigation";
import { hasNeverCheckedIn } from "@/lib/activation/first-check-in";
import { useMascotFeature } from "@/lib/hooks/use-mascot-feature";
import { useStreak } from "@/lib/hooks/use-streak";
import { hidesFloatingBeDa } from "@/lib/mascot/diary-chip";

const BeDaDiaryChip = dynamic(
  () => import("@/components/mascot/be-da-diary-chip").then((mod) => mod.BeDaDiaryChip),
  { ssr: false },
);

/**
 * Floating Bé Da for the signed-in app shell. Feature-gated: the mascot chunk
 * stays unloaded unless GET /me says `features.mascot`. A later 404 from
 * /me/mascot hides the loaded UI.
 */
export function BeDaFloatingSlot() {
  const { enabled, pending } = useMascotFeature();
  const hiddenHere = hidesFloatingBeDa(usePathname());
  if (pending || !enabled || hiddenHere) return null;
  return <AfterFirstCheckIn />;
}

/** She joins once the account has a skin check-in. */
function AfterFirstCheckIn() {
  const streak = useStreak();
  if (!streak.data || hasNeverCheckedIn(streak.data)) return null;
  return <BeDaDiaryChip />;
}
