import type { V3ConcernId, V3GoalId, V3SkinTypeId } from "@/lib/onboarding/v3/types";
import { cn } from "@/lib/utils";

const hair = "#6B4423";
const skin = "#F9DCC4";
const cheek = "#F4B4A0";

function RoundFace({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <svg viewBox="0 0 72 72" className={cn("h-[72px] w-[72px]", className)} aria-hidden>
      <circle cx="36" cy="38" r="28" fill={skin} />
      <ellipse cx="36" cy="18" rx="22" ry="14" fill={hair} />
      {children}
    </svg>
  );
}

export function V3GoalIcon({ id, className }: { id: V3GoalId; className?: string }) {
  switch (id) {
    case "glow":
      return (
        <RoundFace className={className}>
          <circle cx="28" cy="34" r="2.5" fill="#4B3B2A" />
          <circle cx="44" cy="34" r="2.5" fill="#4B3B2A" />
          <path d="M28 46 Q36 54 44 46" stroke="#C97B63" strokeWidth="2" fill="none" strokeLinecap="round" />
          <text x="52" y="22" fontSize="10" fill="#EAB308">
            ✦
          </text>
          <text x="18" y="26" fontSize="8" fill="#FACC15">
            ✦
          </text>
        </RoundFace>
      );
    case "clear_acne":
      return (
        <RoundFace className={className}>
          <circle cx="40" cy="40" r="4" fill="#F472B6" />
          <circle cx="50" cy="48" r="10" fill="none" stroke="#0F766E" strokeWidth="2.5" />
          <line x1="43" y1="41" x2="57" y2="55" stroke="#0F766E" strokeWidth="2.5" strokeLinecap="round" />
        </RoundFace>
      );
    case "even_tone":
      return (
        <RoundFace className={className}>
          <circle cx="30" cy="42" r="6" fill={cheek} opacity="0.7" />
          <circle cx="46" cy="38" r="5" fill="#C4B5FD" opacity="0.8" />
          <rect x="48" y="50" width="12" height="8" rx="2" fill="#A78BFA" />
        </RoundFace>
      );
    case "barrier":
      return (
        <RoundFace className={className}>
          <path d="M26 36 Q36 30 46 36" stroke="#4B3B2A" strokeWidth="2" fill="none" />
          <path d="M30 44 Q36 48 42 44" stroke="#C97B63" strokeWidth="1.5" fill="none" />
          <path d="M54 20 Q58 12 62 18" stroke="#22C55E" strokeWidth="2" fill="none" />
          <ellipse cx="60" cy="22" rx="5" ry="8" fill="#86EFAC" transform="rotate(25 60 22)" />
        </RoundFace>
      );
  }
}

export function V3ConcernIcon({ id, className }: { id: V3ConcernId; className?: string }) {
  if (id === "large_pores") {
    return (
      <svg viewBox="0 0 56 56" className={cn("h-14 w-14", className)} aria-hidden>
        <ellipse cx="28" cy="32" rx="18" ry="14" fill={skin} />
        <circle cx="22" cy="30" r="2" fill="#D4A574" opacity="0.6" />
        <circle cx="28" cy="28" r="2.2" fill="#D4A574" opacity="0.6" />
        <circle cx="34" cy="32" r="1.8" fill="#D4A574" opacity="0.6" />
        <circle cx="26" cy="36" r="1.5" fill="#D4A574" opacity="0.5" />
      </svg>
    );
  }
  if (id === "dryness") {
    return (
      <svg viewBox="0 0 56 56" className={cn("h-14 w-14", className)} aria-hidden>
        <path d="M12 38 L44 24" stroke="#E8C4A8" strokeWidth="10" strokeLinecap="round" />
        <path d="M16 34 L38 26" stroke="#FDE68A" strokeWidth="4" strokeLinecap="round" strokeDasharray="3 4" />
      </svg>
    );
  }
  if (id === "oiliness") {
    return (
      <svg viewBox="0 0 56 56" className={cn("h-14 w-14", className)} aria-hidden>
        <ellipse cx="28" cy="32" rx="16" ry="12" fill="#FEF3C7" />
        <path d="M28 14 Q34 28 28 36 Q22 28 28 14" fill="#38BDF8" opacity="0.85" />
      </svg>
    );
  }
  return (
    <RoundFace className={cn("h-14 w-14", className)}>
      {id === "acne" && (
        <>
          <circle cx="30" cy="38" r="3" fill="#F472B6" />
          <circle cx="42" cy="42" r="2.5" fill="#F472B6" />
        </>
      )}
      {id === "hyperpigmentation" && (
        <>
          <circle cx="32" cy="40" r="4" fill="#A16207" opacity="0.55" />
          <circle cx="44" cy="36" r="3" fill="#92400E" opacity="0.45" />
        </>
      )}
      {id === "redness" && (
        <>
          <circle cx="24" cy="40" r="7" fill="#FCA5A5" opacity="0.7" />
          <circle cx="46" cy="40" r="7" fill="#FCA5A5" opacity="0.7" />
        </>
      )}
    </RoundFace>
  );
}

export function V3SkinTypeIcon({ id, className }: { id: Exclude<V3SkinTypeId, "prefer_not">; className?: string }) {
  if (id === "combo") {
    return (
      <RoundFace className={cn("h-[52px] w-[52px]", className)}>
        <ellipse cx="36" cy="30" rx="14" ry="10" fill="#FEF08A" opacity="0.5" />
        <circle cx="30" cy="42" r="5" fill="#FECACA" opacity="0.6" />
      </RoundFace>
    );
  }
  return (
    <RoundFace className={cn("h-[52px] w-[52px]", className)}>
      <circle cx="28" cy="34" r="2" fill="#4B3B2A" />
      <circle cx="44" cy="34" r="2" fill="#4B3B2A" />
      {id === "oily" && <ellipse cx="36" cy="26" rx="12" ry="6" fill="#FDE047" opacity="0.45" />}
      {id === "dry" && (
        <path d="M24 46 L48 46" stroke="#D4A574" strokeWidth="2" strokeDasharray="2 3" />
      )}
      {id === "normal" && <path d="M30 44 Q36 48 42 44" stroke="#C97B63" strokeWidth="1.5" fill="none" />}
      {id === "sensitive" && (
        <>
          <circle cx="24" cy="40" r="5" fill="#FCA5A5" opacity="0.65" />
          <circle cx="48" cy="40" r="5" fill="#FCA5A5" opacity="0.65" />
        </>
      )}
    </RoundFace>
  );
}