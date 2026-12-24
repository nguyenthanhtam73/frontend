import type { ReactNode } from "react";

export type DockIconName = "care" | "wardrobe" | "quests" | "lobby";

const LINE = "#B37E6A";
const STROKE = 2.25;

/** Petal centres of the wardrobe daisy, around (24, 29). */
const PETALS: readonly (readonly [number, number])[] = [
  [24, 23.8],
  [28.95, 27.39],
  [27.06, 33.21],
  [20.94, 33.21],
  [19.05, 27.39],
];

const ART: Record<DockIconName, ReactNode> = {
  care: (
    <>
      <path d="M17.5 4.5H28a7 7 0 0 1 7 6.5v1h-4.5v-1.5H17.500a3 3 0 0 1 0-6Z" fill="#FFC2D6" />
      <path d="M21 10.500h6V15h-6Z" fill="#FFF7F0" />
      <rect x="11" y="20" width="26" height="24.500" rx="8.500" fill="#AEE3D5" />
      <rect x="16.500" y="14.500" width="15" height="6" rx="2.500" fill="#FFC2D6" />
      <path d="M15.500 28v8" stroke="#FFFFFF" />
      <circle cx="25.500" cy="32" r="7.500" fill="#FFF7F0" />
      <path d="M25.500 28.500v7M22 32h7" stroke="#D5688A" strokeWidth={3} />
      <path d="M40.500 14.500l1.700 4 4 1.700-4 1.700-1.700 4-1.700-4-4-1.700 4-1.700Z" fill="#FFE07A" />
      <circle cx="6" cy="17" r="2.700" fill="#FFC2D6" />
    </>
  ),
  wardrobe: (
    <>
      <path
        d="M16.500 5.500Q24 12 31.500 5.500L45 13.500 40 24l-4.500-2 .8 18.500q.1 2-1.900 2.500Q24 46 13.600 43q-2-.5-1.900-2.500L12.500 22 8 24 3 13.500Z"
        fill="#D4C1F6"
      />
      <path d="M16.500 5.500Q17.500 15 24 15t7.500-9.500" />
      {PETALS.map(([cx, cy]) => (
        <circle key={`edge-${cx}-${cy}`} cx={cx} cy={cy} r="4" fill={LINE} strokeWidth={STROKE * 2} />
      ))}
      {PETALS.map(([cx, cy]) => (
        <circle key={`petal-${cx}-${cy}`} cx={cx} cy={cy} r="4" fill="#FFFFFF" stroke="none" />
      ))}
      <circle cx="24" cy="29" r="3.600" fill="#FFD95C" strokeWidth={1.500} />
    </>
  ),
  quests: (
    <>
      <rect x="7" y="8" width="34" height="37.500" rx="6.500" fill="#FFD6B5" />
      <rect x="12" y="13.500" width="24" height="27" rx="3" fill="#FFF7E8" stroke="none" />
      <rect x="16.500" y="3.500" width="15" height="9.500" rx="3.500" fill="#FFC2D6" />
      <path d="M15 20l2.500 2.500 5-5.500M15 29l2.500 2.500 5-5.500" stroke="#3F9C8D" strokeWidth={3} />
      <path d="M26.500 21H32M26.500 30H32M23.500 36.500H32" stroke="#C99C7C" />
      <circle cx="17.500" cy="36.500" r="2.200" fill="#FFFFFF" stroke="#C99C7C" strokeWidth={1.750} />
    </>
  ),
  lobby: (
    <>
      <path d="M3.500 41Q4.500 34.500 24 34.500T44.500 41q.5 4-4.500 4H8q-5 0-4.500-4Z" fill="#EBC095" />
      <path d="M5.500 38.500Q10 34.500 24 34.500t18.500 4q-4 2.500-8.500.5-4 2.500-10 .5-6 2-10-.5-4.500 2-8.500-.5Z" fill="#C5E09A" />
      <path d="M21 26h6l.8 11.500q-3.800 1.500-7.600 0Z" fill="#D0A07E" />
      <path
        d="M24 3c-4.500 0-8 2.500-9 6-4.500.3-7.800 4.500-6.800 9-2.200 4.800 1.3 11 7.800 11 2.200 2 5.500 2 8 .5 2.500 1.500 5.800 1.500 8-.5 6.5 0 10-6.2 7.8-11 1-4.500-2.300-8.7-6.800-9-1-3.500-4.500-6-9-6Z"
        fill="#A8DCA0"
      />
      <path d="M14.500 17q.5-3.500 4-4.500" stroke="#E4F6DA" />
      <g stroke="none">
        <circle cx="18" cy="21.500" r="2.800" fill="#FF9FBE" />
        <circle cx="31" cy="23" r="2.800" fill="#FF9FBE" />
        <circle cx="28.500" cy="11.500" r="2.500" fill="#FFF7F0" />
      </g>
    </>
  ),
};

/** Bottom-dock art. Inline, so it rasterizes with the button at any pixel density or scale. */
export function DockIcon({ name }: { name: DockIconName }) {
  return (
    <svg
      className="beda-ico"
      data-dock-icon={name}
      viewBox="0 0 48 48"
      fill="none"
      stroke={LINE}
      strokeWidth={STROKE}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      focusable="false"
    >
      {ART[name]}
    </svg>
  );
}
