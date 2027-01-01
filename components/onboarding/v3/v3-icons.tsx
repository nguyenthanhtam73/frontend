import type { V3ConcernId, V3GoalId } from "@/lib/onboarding/v3/types";
import type { V3SkinTypeId } from "@/lib/onboarding/v3/types";
import { cn } from "@/lib/utils";

const GOAL_FILE: Record<V3GoalId, string> = {
  glow: "sang",
  clear_acne: "giammun",
  even_tone: "deumau",
  barrier: "diu",
};

const CONCERN_FILE: Record<V3ConcernId, string> = {
  acne: "mun",
  hyperpigmentation: "tham",
  large_pores: "lo",
  dryness: "kho",
  redness: "do",
  oiliness: "dau",
};

const SKIN_FILE: Record<Exclude<V3SkinTypeId, "prefer_not">, string> = {
  oily: "t_dau",
  dry: "t_kho",
  combo: "t_honhop",
  normal: "t_thuong",
  sensitive: "t_nhay",
};

export function V3MockupIcon({
  file,
  className,
}: {
  file: string;
  className?: string;
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`/onboarding-v3/icons/${file}.svg`}
      alt=""
      aria-hidden
      className={cn("pointer-events-none select-none", className)}
      draggable={false}
    />
  );
}

export function V3GoalIcon({ id, className }: { id: V3GoalId; className?: string }) {
  return <V3MockupIcon file={GOAL_FILE[id]} className={className} />;
}

export function V3ConcernIcon({ id, className }: { id: V3ConcernId; className?: string }) {
  return <V3MockupIcon file={CONCERN_FILE[id]} className={className} />;
}

export function V3SkinTypeIcon({
  id,
  className,
}: {
  id: Exclude<V3SkinTypeId, "prefer_not">;
  className?: string;
}) {
  return <V3MockupIcon file={SKIN_FILE[id]} className={className} />;
}