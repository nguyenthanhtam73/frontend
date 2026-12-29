import {
  Bandage,
  CircleDot,
  Droplet,
  Droplets,
  ListChecks,
  Moon,
  Motorbike,
  Pipette,
  Sun,
  ThermometerSun,
  type LucideIcon,
} from "lucide-react";

import type { GuideIconId } from "@/lib/guides/types";

const ICONS: Record<GuideIconId, LucideIcon> = {
  storage: ThermometerSun,
  helmet: Motorbike,
  dropper: Pipette,
  patch: Bandage,
  blot: Droplets,
  oil: Droplet,
  spot: CircleDot,
  night: Moon,
  sun: Sun,
  routine: ListChecks,
};

export function GuideIcon({ icon, className }: { icon: GuideIconId; className?: string }) {
  const Icon = ICONS[icon];
  return <Icon className={className} aria-hidden />;
}
