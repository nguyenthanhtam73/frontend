import type { ReactNode } from "react";

import type { CosmeticKind } from "@/lib/cabinet/usage-guide";

const LINE = "#9a6257";

const ART: Record<CosmeticKind, ReactNode> = {
  /* Squeeze tube standing on its cap, with foam bubbles. */
  cleanser: (
    <>
      <path d="M14 7h20l-2.6 27H16.6Z" fill="#AEE3D5" />
      <path d="M14 7h20l-.4 4H14.4Z" fill="#8FD0C0" />
      <rect x="17.5" y="34" width="13" height="9" rx="2.5" fill="#FFF7F0" />
      <path d="M24 18c3 3.6 4.2 5.6 4.2 7.4a4.2 4.2 0 0 1-8.4 0c0-1.8 1.2-3.8 4.2-7.4Z" fill="#FFFFFF" />
      <circle cx="39.5" cy="31" r="3.6" fill="#FFFFFF" />
      <circle cx="41" cy="22.5" r="2.2" fill="#FFFFFF" />
      <circle cx="8.5" cy="37" r="2.6" fill="#FFFFFF" />
    </>
  ),
  /* Flip-top bottle with two phases. */
  remover: (
    <>
      <rect x="19" y="5" width="10" height="7" rx="2" fill="#F6B8C8" />
      <path d="M20 12h8v3.5l5.5 5.500V40a4 4 0 0 1-4 4h-11a4 4 0 0 1-4-4V21l5.500-5.5Z" fill="#FFF7F0" />
      <path d="M14.500 29q4.700-2.600 9.500 0t9.500 0v11a4 4 0 0 1-4 4h-11a4 4 0 0 1-4-4Z" fill="#CDE5FF" />
      <path d="M24 19.500v7M20.500 23h7" stroke="#E06088" />
    </>
  ),
  /* Wide jar of polishing beads. */
  exfoliant: (
    <>
      <rect x="9" y="12" width="30" height="8.500" rx="3.500" fill="#FFD6B5" />
      <path d="M11 20.500h26V37a6 6 0 0 1-6 6H17a6 6 0 0 1-6-6Z" fill="#FFF1CC" />
      <g fill="#F2A766" stroke="none">
        <circle cx="17" cy="28" r="2.200" />
        <circle cx="25" cy="26" r="1.700" />
        <circle cx="31" cy="30" r="2.400" />
        <circle cx="21" cy="35" r="1.900" />
        <circle cx="29" cy="37" r="1.700" />
      </g>
      <path d="M41 6l1.300 3 3 1.300-3 1.300-1.300 3-1.300-3-3-1.300 3-1.300Z" fill="#FFE07A" />
    </>
  ),
  /* Tall skincare bottle with a petal label. */
  toner: (
    <>
      <rect x="19.500" y="4" width="9" height="9" rx="2.500" fill="#D4C1F6" />
      <path d="M20.500 13h7v3q6 1.800 6 7.500V40a4 4 0 0 1-4 4h-11a4 4 0 0 1-4-4V23.500q0-5.700 6-7.5Z" fill="#FFD9E4" />
      <rect x="17.500" y="26" width="13" height="11" rx="3" fill="#FFF7F0" />
      <path d="M24 28.500c2.200 2 2.200 4.200 0 6-2.200-1.800-2.200-4 0-6Z" fill="#F48FB1" stroke="none" />
    </>
  ),
  /* Dropper bottle. */
  serum: (
    <>
      <rect x="20.500" y="3.500" width="7" height="9" rx="3.500" fill="#F6B8C8" />
      <rect x="17.500" y="12" width="13" height="6" rx="2" fill="#FFF7F0" />
      <path d="M19 18h10v2q6 2 6 8v12a4 4 0 0 1-4 4H17a4 4 0 0 1-4-4V28q0-6 6-8Z" fill="#BFE8DF" />
      <path d="M24 26c3 3.800 4.400 5.800 4.400 7.800a4.400 4.400 0 0 1-8.800 0c0-2 1.400-4 4.400-7.8Z" fill="#FFF7F0" />
      <path d="M40 27c1.600 2 2.300 3.100 2.300 4.200a2.300 2.300 0 0 1-4.600 0c0-1.100.700-2.200 2.300-4.200Z" fill="#BFE8DF" />
    </>
  ),
  /* Amber dropper for actives. */
  treatment: (
    <>
      <rect x="20.500" y="3.500" width="7" height="9" rx="3.500" fill="#8E6A8A" />
      <rect x="17.500" y="12" width="13" height="6" rx="2" fill="#FFF7F0" />
      <rect x="13" y="18" width="22" height="26" rx="6" fill="#F7C27B" />
      <rect x="17" y="25" width="14" height="12" rx="3" fill="#FFF7F0" />
      <path d="M24 27.500v7M20.500 31h7" stroke="#D5688A" />
    </>
  ),
  /* Slim spot-care tube with a dot applicator. */
  spot: (
    <>
      <path d="M18 14h12l-1 30H19Z" fill="#D4C1F6" />
      <path d="M20 14l1.500-6h5l1.500 6Z" fill="#FFF7F0" />
      <rect x="21.500" y="3.500" width="5" height="4.500" rx="2" fill="#F6B8C8" />
      <circle cx="24" cy="28" r="4" fill="#FFF7F0" />
      <circle cx="24" cy="28" r="1.400" fill="#E06088" stroke="none" />
      <circle cx="38" cy="17" r="3" fill="#FFC2D6" />
      <circle cx="9.500" cy="30" r="2" fill="#FFC2D6" />
    </>
  ),
  /* Cream jar. */
  moisturizer: (
    <>
      <rect x="10" y="13" width="28" height="10" rx="4" fill="#F6B8C8" />
      <path d="M8 23h32v13a8 8 0 0 1-8 8H16a8 8 0 0 1-8-8Z" fill="#FFF1E8" />
      <rect x="16" y="28" width="16" height="10" rx="5" fill="#FFD9E4" />
      <path d="M24 35.500c-3-1.800-4-3-4-4.300a2 2 0 0 1 4-.7 2 2 0 0 1 4 .7c0 1.300-1 2.500-4 4.3Z" fill="#E06088" stroke="none" />
      <path d="M15 17q3-2 7-2" stroke="#FFFFFF" />
    </>
  ),
  /* Sunscreen tube with a sun badge. */
  spf: (
    <>
      <path d="M11 9h20l-2.600 27H13.600Z" fill="#FFE08A" />
      <path d="M11 9h20l-.400 4H11.4Z" fill="#F7C95C" />
      <rect x="14.500" y="36" width="13" height="8" rx="2.500" fill="#FFF7F0" />
      <rect x="15" y="19" width="12" height="7" rx="2" fill="#FFF7F0" />
      <circle cx="35" cy="31" r="6.500" fill="#FFB347" />
      <path
        d="M35 20.500v2.500M35 39v2.500M24.500 31H27M43 31h2.500M27.600 23.600l1.800 1.800M40.600 36.600l1.800 1.800M42.400 23.600l-1.800 1.800M29.400 36.600l-1.800 1.8"
        stroke="#E8912F"
      />
    </>
  ),
  /* Sheet mask. */
  mask: (
    <>
      <path d="M9 16q0-10 15-10t15 10v9q0 12-9.500 17.500-5.500 3-11 0Q9 37 9 25Z" fill="#CFF0E6" />
      <ellipse cx="18" cy="22" rx="4" ry="2.800" fill="#FFF7F0" />
      <ellipse cx="30" cy="22" rx="4" ry="2.800" fill="#FFF7F0" />
      <path d="M24 25v5.500" />
      <path d="M19 35q5 3 10 0" />
      <g fill="#FFC2D6" stroke="none">
        <circle cx="15" cy="30" r="2.400" />
        <circle cx="33" cy="30" r="2.400" />
      </g>
    </>
  ),
  /* Plain pump bottle. */
  other: (
    <>
      <path d="M20 6h11v4H27v6h-6v-6h-1Z" fill="#AEE3D5" />
      <rect x="18" y="14" width="12" height="6" rx="2" fill="#FFF7F0" />
      <rect x="13" y="20" width="22" height="24" rx="8" fill="#FFD9E4" />
      <rect x="17.500" y="27" width="13" height="10" rx="4" fill="#FFF7F0" />
      <path d="M21 32h6" stroke="#E06088" />
    </>
  ),
};

/** Hand-drawn bottle, jar or tube for one kind of product. Decorative. */
export function CosmeticIcon({ kind, className }: { kind: CosmeticKind; className?: string }) {
  return (
    <svg
      className={className}
      data-cosmetic-icon={kind}
      viewBox="0 0 48 48"
      fill="none"
      stroke={LINE}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      focusable="false"
    >
      {ART[kind]}
    </svg>
  );
}
