"use client";

import { mascotAssetUrl } from "@/lib/mascot/asset-url";
import type { CaroExpression } from "@/lib/mascot/game/caro";
import type { CompanionGender } from "@/lib/mascot/game/companion";
import { isBoyHair, type GameLook } from "@/lib/mascot/game/look";

const SKIN_LINE = "#B37E6A";
const INK = "#3B231B";
const IRIS = "#4A2C22";

/** Outfits that ship `arms_up__` and `arm_chin__` sleeves next to the body art. */
const SLEEVED = new Set([
  "pajamas",
  "hoodie",
  "vay_hoa",
  "ao_len",
  "ao_dai",
  "ao_thu",
  "ao_thun_yem",
  "boy_tee",
  "boy_hoodie",
  "boy_pajamas",
  "pajamas_boy",
  "vay_hoa_boy",
  "ao_len_boy",
  "ao_dai_boy",
]);
const BOY_CUT: Record<string, string> = {
  pajamas: "pajamas_boy",
  vay_hoa: "vay_hoa_boy",
  ao_len: "ao_len_boy",
  ao_dai: "ao_dai_boy",
};

function outfitId(expression: CaroExpression | null, gender: CompanionGender, look: GameLook): string {
  const male = gender === "male";
  // The match's pouty face always folds its arms in pajamas.
  if (expression === "pouty") return male ? "pajamas_boy" : "pajamas";
  const id = look.outfit.replace(/^outfit_/, "");
  const cut = male ? (BOY_CUT[id] ?? id) : id;
  return SLEEVED.has(cut) ? cut : male ? "pajamas_boy" : "pajamas";
}

function hairId(gender: CompanionGender, look: GameLook): string {
  if (gender !== "male") return look.hair;
  return isBoyHair(look.hair) ? look.hair : "hair_boy_short";
}

/** A chibi Bé Da pulling one of the six match faces. `null` is the plain smile of a draw. */
export function CaroFace({
  expression,
  gender,
  look,
  label,
}: {
  expression: CaroExpression | null;
  gender: CompanionGender;
  look: GameLook;
  label: string;
}) {
  const outfit = outfitId(expression, gender, look);
  const happy = gender === "male" ? "happy_nam" : "happy";
  return (
    <svg
      className="beda-caro-face"
      data-testid="beda-caro-face"
      data-expression={expression ?? "calm"}
      data-gender={gender}
      viewBox="34 34 152 164"
      role="img"
      aria-label={label}
    >
      <Layer path="body/body_chibi" />
      <Layer path={`outfits/outfit_${outfit}`} />
      <Layer path={`hair/${hairId(gender, look)}`} />
      {expression === "pouty" ? <PuffedCheeks /> : <Layer path={`faces/${happy}/cheeks`} />}
      <Face expression={expression} happy={happy} />
      <Arms expression={expression} outfit={outfit} />
      <Props expression={expression} />
    </svg>
  );
}

function Layer({ path }: { path: string }) {
  return <image href={mascotAssetUrl(`/mascot/${path}.svg`)} x="0" y="0" width="220" height="250" />;
}

function Mirrored({ path }: { path: string }) {
  return (
    <g transform="translate(220 0) scale(-1 1)">
      <Layer path={path} />
    </g>
  );
}

function Arms({ expression, outfit }: { expression: CaroExpression | null; outfit: string }) {
  switch (expression) {
    case "smug_eyebrow":
    case "yawn_bored":
      return <Layer path={`outfits/arm_chin__${outfit}`} />;
    case "dismiss_sunglasses":
      return <Layer path={`outfits/arm_wave_right__${outfit}`} />;
    case "pouty":
      return <Layer path={`outfits/arms_crossed__${outfit}`} />;
    case "shocked":
      return (
        <>
          <Layer path={`outfits/arm_chin__${outfit}`} />
          <Mirrored path={`outfits/arm_chin__${outfit}`} />
        </>
      );
    case "fiery_rematch":
      return <Layer path={`outfits/arms_up__${outfit}`} />;
    default:
      return null;
  }
}

function Brows({ left, right }: { left: string; right: string }) {
  return (
    <g stroke="#6B3F2E" strokeWidth="2.6" strokeLinecap="round" fill="none">
      <path d={left} />
      <path d={right} />
    </g>
  );
}

function Face({ expression, happy }: { expression: CaroExpression | null; happy: string }) {
  if (!expression) {
    return (
      <>
        <Layer path={`faces/${happy}/brows`} />
        <Layer path={`faces/${happy}/eyes`} />
        <Layer path={`faces/${happy}/mouth`} />
      </>
    );
  }
  if (expression === "smug_eyebrow") {
    return (
      <g data-face="smug">
        <Brows left="M87 101 Q94 99 101 101" right="M119 96 Q127 87 135 94" />
        <HalfEye x={94} />
        <ellipse cx="126" cy="111" rx="6.4" ry="7.4" fill={IRIS} />
        <circle cx="128.4" cy="108" r="2.6" fill="#fff" />
        <path d="M118.6 106 Q126 102 133.6 106" stroke={INK} strokeWidth="2.4" strokeLinecap="round" fill="none" />
        <path d="M102 130 Q113 136 121 125" stroke="#B9506A" strokeWidth="2.6" strokeLinecap="round" fill="none" />
        <path d="M121 125 q2.4 0.4 2.6 3" stroke="#B9506A" strokeWidth="2" strokeLinecap="round" fill="none" />
      </g>
    );
  }
  if (expression === "yawn_bored") {
    return (
      <g data-face="yawn">
        <Brows left="M87 101 Q94 100 101 103" right="M133 101 Q126 100 119 103" />
        <HalfEye x={94} low />
        <HalfEye x={126} low />
        <ellipse cx="110" cy="132" rx="7" ry="9" fill="#8E3A4C" stroke="#B9506A" strokeWidth="1.8" />
        <ellipse cx="110" cy="137" rx="4.6" ry="3" fill="#FF9FB3" />
        <path d="M137 114 q4 6 0 8 q-4 -2 0 -8 Z" fill="#9ED8F5" stroke="#5AAFD8" strokeWidth="1" />
      </g>
    );
  }
  if (expression === "dismiss_sunglasses") {
    return (
      <g data-face="sunglasses">
        <Brows left="M87 97 Q94 94 101 97" right="M119 97 Q126 94 133 97" />
        <g fill="#2B2233" stroke="#17121D" strokeWidth="2">
          <path d="M80 103 H107 Q107 121 94 121 Q81 121 80 103 Z" />
          <path d="M113 103 H140 Q139 121 126 121 Q113 121 113 103 Z" />
        </g>
        <path d="M106 105 Q110 101 114 105" stroke="#17121D" strokeWidth="2.6" fill="none" />
        <path d="M85 107 l7 0 M118 107 l7 0" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" opacity="0.75" />
        <path d="M101 129 Q111 137 120 128" stroke="#B9506A" strokeWidth="2.8" strokeLinecap="round" fill="none" />
      </g>
    );
  }
  if (expression === "pouty") {
    return (
      <g data-face="pouty">
        <Brows left="M87 97 Q95 99 101 104" right="M133 97 Q125 99 119 104" />
        <g stroke={INK} strokeWidth="3" strokeLinecap="round" fill="none">
          <path d="M87 113 Q94 107 101 113" />
          <path d="M119 113 Q126 107 133 113" />
        </g>
        <path
          d="M106 129 q6 -3 6 1.6 q0 2.4 -3 2.4 q3 0 3 2.6 q0 4 -6 1"
          stroke="#B9506A"
          strokeWidth="2.4"
          strokeLinecap="round"
          fill="none"
        />
      </g>
    );
  }
  if (expression === "shocked") {
    return (
      <g data-face="shocked">
        <Brows left="M87 93 Q94 87 101 91" right="M133 93 Q126 87 119 91" />
        {[94, 126].map((x) => (
          <g key={x}>
            <circle cx={x} cy="111" r="9.6" fill="#fff" stroke={INK} strokeWidth="2.2" />
            <circle cx={x} cy="111" r="3" fill={IRIS} />
          </g>
        ))}
        <ellipse cx="110" cy="132" rx="5" ry="6.6" fill="#8E3A4C" stroke="#B9506A" strokeWidth="1.8" />
      </g>
    );
  }
  return (
    <g data-face="fiery">
      <Brows left="M86 96 L102 103" right="M134 96 L118 103" />
      {[94, 126].map((x) => (
        <g key={x}>
          <ellipse cx={x} cy="112" rx="8" ry="9" fill={IRIS} />
          <path
            d={`M${x} 104.5 l2.2 5 l5.3 0.6 l-4 3.6 l1.2 5.2 l-4.7 -2.8 l-4.7 2.8 l1.2 -5.2 l-4 -3.6 l5.3 -0.6 Z`}
            fill="#FFB020"
          />
          <circle cx={x} cy="112" r="1.8" fill="#fff" />
        </g>
      ))}
      <path d="M100 126 Q110 130 120 126 Q117 140 110 140 Q103 140 100 126 Z" fill="#8E3A4C" stroke="#B9506A" strokeWidth="1.8" />
      <path d="M102.5 128 Q110 131 117.5 128 L116.6 131 Q110 133.4 103.4 131 Z" fill="#fff" />
    </g>
  );
}

function HalfEye({ x, low = false }: { x: number; low?: boolean }) {
  const lid = low ? 112 : 110;
  return (
    <g>
      <path d={`M${x - 7} ${lid} Q${x} ${lid + 13} ${x + 7} ${lid} Z`} fill={IRIS} />
      <path d={`M${x - 8.4} ${lid} H${x + 8.4}`} stroke={INK} strokeWidth="2.8" strokeLinecap="round" />
      <circle cx={x + 2.6} cy={lid + 2.6} r="1.5" fill="#fff" />
    </g>
  );
}

function PuffedCheeks() {
  return (
    <g fill="#FF8FAE" opacity="0.72">
      <ellipse cx="80" cy="124" rx="11" ry="8.5" stroke={SKIN_LINE} strokeWidth="1" />
      <ellipse cx="140" cy="124" rx="11" ry="8.5" stroke={SKIN_LINE} strokeWidth="1" />
    </g>
  );
}

function Props({ expression }: { expression: CaroExpression | null }) {
  switch (expression) {
    case "smug_eyebrow":
      return (
        <path d="M160 74 l3 8 l8 3 l-8 3 l-3 8 l-3 -8 l-8 -3 l8 -3 Z" fill="#FFD15C" stroke="#D99A2B" strokeWidth="1.4" />
      );
    case "yawn_bored":
      return (
        <g fill="#7C8FD6" fontFamily="system-ui, sans-serif" fontWeight="800">
          <text x="152" y="86" fontSize="15">
            z
          </text>
          <text x="163" y="68" fontSize="20">
            Z
          </text>
        </g>
      );
    case "dismiss_sunglasses":
      return (
        <g data-prop="fan" transform="translate(153.5 139.5) rotate(18)">
          <path d="M0 0 L-27 -20 A34 34 0 0 1 27 -20 Z" fill="#AEE3D5" stroke={SKIN_LINE} strokeWidth="2" strokeLinejoin="round" />
          <path d="M0 0 L-15 -30 M0 0 L0 -34 M0 0 L15 -30" stroke="#4FA892" strokeWidth="1.6" />
          <path d="M-27 -20 A34 34 0 0 1 27 -20" stroke="#FFB3C9" strokeWidth="4" fill="none" />
          <circle r="4.6" fill="#FFE4DA" stroke={SKIN_LINE} strokeWidth="1.8" />
        </g>
      );
    case "pouty":
      return (
        <path
          data-prop="anger"
          d="M148 66 q5 4 0 9 M162 66 q-5 4 0 9 M150 64 q5 5 10 0 M150 78 q5 -5 10 0"
          stroke="#F0655C"
          strokeWidth="2.8"
          strokeLinecap="round"
          fill="none"
        />
      );
    case "shocked":
      return (
        <g data-prop="sweat" fill="#9ED8F5" stroke="#5AAFD8" strokeWidth="1.4">
          <path d="M154 82 q8 12 0 16 q-8 -4 0 -16 Z" />
          <path d="M66 92 q6 9 0 12 q-6 -3 0 -12 Z" />
          <path d="M164 106 q5 7 0 9 q-5 -2 0 -9 Z" />
        </g>
      );
    case "fiery_rematch":
      return (
        <g data-prop="flames" fill="#FF8A3D" stroke="#E2571E" strokeWidth="1.4" strokeLinejoin="round">
          <path d="M52 96 q-2 -14 9 -22 q-1 9 6 12 q5 10 -4 16 q-9 3 -11 -6 Z" />
          <path d="M157 92 q-4 -12 5 -22 q1 9 8 11 q6 9 -1 16 q-9 4 -12 -5 Z" />
          <path d="M58 94 q0 -6 4 -9 q4 7 1 11 q-4 2 -5 -2 Z" fill="#FFD15C" stroke="none" />
          <path d="M162 90 q0 -6 3 -9 q5 6 2 11 q-4 2 -5 -2 Z" fill="#FFD15C" stroke="none" />
        </g>
      );
    default:
      return null;
  }
}
