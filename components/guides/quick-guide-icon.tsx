import { Bandage, Droplets, Motorbike, Pipette, ThermometerSun, type LucideIcon } from "lucide-react";

import type { QuickGuideIcon as IconId } from "@/lib/guides/types";

const ICONS: Record<IconId, LucideIcon> = {
  storage: ThermometerSun,
  helmet: Motorbike,
  dropper: Pipette,
  patch: Bandage,
  blot: Droplets,
};

export function QuickGuideIcon({ icon, className }: { icon: IconId; className?: string }) {
  const Icon = ICONS[icon];
  return <Icon className={className} aria-hidden />;
}
