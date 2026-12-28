import {
  Citrus,
  Dna,
  Droplet,
  Droplets,
  Eraser,
  HeartPulse,
  Moon,
  Sparkles,
  Sun,
  Target,
  type LucideIcon,
} from "lucide-react";

import type { IngredientId } from "@/lib/tools/compatibility/engine";
import { cn } from "@/lib/utils";

const TONE = {
  teal: "bg-teal-100 text-teal-700 dark:bg-teal-400/15 dark:text-teal-200",
  rose: "bg-rose-100 text-rose-700 dark:bg-rose-400/15 dark:text-rose-200",
  amber: "bg-amber-100 text-amber-700 dark:bg-amber-400/15 dark:text-amber-200",
  violet: "bg-violet-100 text-violet-700 dark:bg-violet-400/15 dark:text-violet-200",
  orange: "bg-orange-100 text-orange-700 dark:bg-orange-400/15 dark:text-orange-200",
  yellow: "bg-yellow-100 text-yellow-700 dark:bg-yellow-400/15 dark:text-yellow-200",
  sky: "bg-sky-100 text-sky-700 dark:bg-sky-400/15 dark:text-sky-200",
} as const;

/** Colour follows the benefit group, the shape tells ingredients in a group apart. */
const ICONS: Record<IngredientId, { icon: LucideIcon; tone: keyof typeof TONE }> = {
  bha: { icon: Droplet, tone: "teal" },
  aha: { icon: Sparkles, tone: "amber" },
  retinol: { icon: Moon, tone: "violet" },
  "vitamin-c": { icon: Citrus, tone: "orange" },
  niacinamide: { icon: Droplets, tone: "yellow" },
  bpo: { icon: Target, tone: "rose" },
  azelaic: { icon: Eraser, tone: "orange" },
  b5: { icon: HeartPulse, tone: "sky" },
  peptide: { icon: Dna, tone: "violet" },
  spf: { icon: Sun, tone: "yellow" },
};

export function IngredientIcon({ id, className }: { id: IngredientId; className?: string }) {
  const { icon: Icon, tone } = ICONS[id];
  return (
    <span
      aria-hidden
      className={cn("flex size-9 shrink-0 items-center justify-center rounded-xl", TONE[tone], className)}
    >
      <Icon className="size-[55%]" />
    </span>
  );
}
